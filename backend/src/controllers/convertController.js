import fs from 'fs';
import path from 'path';
import { launchBrowser, createPage, gotoPage } from '../libs/puppeteerUtils.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { createFilename, saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, saveSelectors, getSavedSelectors, saveHeaderFooter, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, applyBlockedSelectors } from '../libs/pdfUtils.js';

const ERROR_CATALOG = {
  INVALID_INPUT: { status: 400, code: 'INVALID_INPUT', retryable: false },
  INVALID_URL: { status: 400, code: 'INVALID_URL', retryable: false },
  PREVIEW_EXPIRED: { status: 410, code: 'PREVIEW_EXPIRED', retryable: false },
  CONVERSION_TIMEOUT: { status: 504, code: 'CONVERSION_TIMEOUT', retryable: true, retryAfterMs: 2000 },
  CONVERSION_FAILED: { status: 500, code: 'CONVERSION_FAILED', retryable: false },
};

// ========== error response của API ==========
const toApiErrorPayload = (type, message, fallbackError = 'Conversion failed') => {
  const spec = ERROR_CATALOG[type] ?? ERROR_CATALOG.CONVERSION_FAILED;
  return {
    status: spec.status,
    body: {
      error: fallbackError,
      code: spec.code,
      message,
      retryable: spec.retryable,
      ...(spec.retryAfterMs ? { retryAfterMs: spec.retryAfterMs } : {}),
    },
  };
};

// ========== Phân loại lỗi ==========
const classifyConvertError = (error, fallbackMessage = 'Unexpected conversion error') => {
  const message = error?.message || fallbackMessage;
  const lower = String(message).toLowerCase();

  // Check for browser/page disconnection
  if (
    lower.includes('preview expired')
    || lower.includes('target closed')
    || lower.includes('session closed')
    || lower.includes('connection closed')
    || lower.includes('browser has disconnected')
    || lower.includes('browser disconnected')
    || lower.includes('protocol error')
    || lower.includes('target.detached')
  ) {
    return toApiErrorPayload('PREVIEW_EXPIRED', 'Preview expired, please reload preview');
  }

  if (lower.includes('timeout') || lower.includes('timed out')) {
    return toApiErrorPayload('CONVERSION_TIMEOUT', message);
  }

  return toApiErrorPayload('CONVERSION_FAILED', message);
};

// ========== Phân loại lỗi URL ==========
const validateHttpUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, message: 'URL is required' };
  }

  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { ok: false, message: 'URL must start with http:// or https://' };
    }
    if (rawUrl.length > 2048) {
      return { ok: false, message: 'URL is too long' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, message: 'Invalid URL format' };
  }
};

// ========== chuẩn bị HTML để hiển thị preview trong iframe ==========
const capturePageHtml = async (page, url, { log = console.log } = {}) => {
  log(`[capture] ${url}`);
  await gotoPage(page, url, { log });

  // Ensure relative CSS/JS/image URLs still work when preview HTML is served from backend origin.
  await page.evaluate((baseUrl) => {
    document.querySelectorAll('base').forEach((el) => el.remove());
    const base = document.createElement('base');
    base.href = baseUrl;
    document.head.insertBefore(base, document.head.firstChild);
  }, url).catch(() => {});

  // Inline @font-face sources to avoid cross-origin font blocking inside iframe srcDoc preview.
  await page.evaluate(async () => {
    const toDataUrl = (blob) => new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });

    const fontRules = [];
    for (const sheet of document.styleSheets) {
      try {
        for (const rule of sheet.cssRules) {
          if (rule instanceof CSSFontFaceRule) fontRules.push(rule.cssText);
        }
      } catch {}
    }

    if (!fontRules.length) return;

    const inlined = [];
    for (const rule of fontRules) {
      let css = rule;
      const matches = [...rule.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)];
      for (const [full, rawUrl] of matches) {
        if (!rawUrl || rawUrl.startsWith('data:') || rawUrl.startsWith('blob:')) continue;
        try {
          const abs = new URL(rawUrl, document.baseURI).href;
          const resp = await fetch(abs);
          if (!resp.ok) continue;
          const blob = await resp.blob();
          const dataUrl = await toDataUrl(blob);
          css = css.replace(full, `url('${dataUrl}')`);
        } catch {}
      }
      inlined.push(css);
    }

    if (!inlined.length) return;
    let style = document.getElementById('__preview_inlined_fonts__');
    if (!style) {
      style = document.createElement('style');
      style.id = '__preview_inlined_fonts__';
      document.head.appendChild(style);
    }
    style.textContent = inlined.join('\n');
  }).catch(() => {});

  await page.evaluate(() => document.fonts?.ready || Promise.resolve()).catch(() => {});

  return page.content();
};

const waitMs = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const resolveBlockedSelectors = (sessionId, url, blockedSelectors) => {
  const normalize = (sels) => [...new Set(
    (Array.isArray(sels) ? sels : [])
      .filter((s) => typeof s === 'string')
      .map((s) => s.trim())
      .filter(Boolean)
  )];
  const fromRequest = normalize(blockedSelectors);
  if (fromRequest.length > 0) return fromRequest;
  if (!sessionId || !url) return [];
  return normalize(getSavedSelectors(sessionId, url));
};

// ========== scroll toàn trang để trigger lazy-loaded content ==========
const autoScroll = async (page) => {
  await Promise.race([
    page.evaluate(async () => {
      await new Promise((resolve) => {
        let total = 0;
        const step = Math.floor((window.innerHeight || 600) * 0.8) || 300;
        const timer = setInterval(() => {
          window.scrollBy(0, step);
          total += step;
          if (total >= document.body.scrollHeight) {
            clearInterval(timer);
            window.scrollTo(0, 0);
            resolve();
          }
        }, 120);
        setTimeout(() => { clearInterval(timer); window.scrollTo(0, 0); resolve(); }, 14_000);
      });
    }),
    waitMs(15_000),
  ]).catch(() => {});
};

// ========== đợi ảnh pending sau scroll ==========
const waitForImages = async (page) => {
  await Promise.race([
    page.evaluate(() => {
      const pending = Array.from(document.images).filter(img => !img.complete);
      if (!pending.length) return;
      return Promise.all(pending.map(img => new Promise(r => { img.onload = img.onerror = r; })));
    }),
    waitMs(8_000),
  ]).catch(() => {});
};

// ========== dọn các UI hidden/overlay trước khi render PDF ==========
const cleanupInactiveUi = async (page) => {
  await Promise.race([
    page.evaluate(async () => {
      const raf = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
      const hiddenRootSelectors = [
        '[hidden]',
        // aria-hidden="true" intentionally excluded: Swiper/carousel sets this on
        // non-active slides for accessibility, NOT because they're visually hidden.
        // Truly hidden elements are caught by markPruneCandidates via display:none check.
        '[data-state="closed"]',
        '[data-open="false"]',
        // data-expanded="false" intentionally excluded: it's set on the CONTAINER
        // (header+body combined), not just the collapsed body. Hiding the container
        // removes visible headers too. The collapsed body is caught by collapse-detection
        // (rect.height===0) in markPruneCandidates.
        '.hide',
        '.hidden',
        '.r_hidden',
        '.t-popup',
        '.burger',
        '.burger-content',
      ];
      const overlaySelectors = [
        '[aria-modal="true"]',
        '[role="dialog"]',
        '[class*="popup"]',
        '[class*="modal"]',
        '[class*="overlay"]',
        '[class*="drawer"]',
        '[class*="cookie"]',
        '[class*="consent"]',
        '[class*="banner"]',
      ];

      const hide = (node, reason) => {
        if (!(node instanceof HTMLElement)) return;
        node.style.setProperty('display', 'none', 'important');
        node.style.setProperty('visibility', 'hidden', 'important');
        node.style.setProperty('opacity', '0', 'important');
        node.style.setProperty('pointer-events', 'none', 'important');
        node.setAttribute('data-pdf-cleanup', reason);
      };

      const hideControlledTargets = (node) => {
        const refs = [];
        ['aria-controls', 'data-target', 'data-bs-target'].forEach((attr) => {
          const raw = node.getAttribute(attr);
          if (raw) refs.push(...raw.split(/\s+/).map((token) => token.trim()).filter(Boolean));
        });
        const href = node.getAttribute('href');
        if (href?.startsWith('#') && href.length > 1) refs.push(href);

        refs.forEach((ref) => {
          const selector = /^[#.[].*/.test(ref) ? ref : `#${CSS.escape(ref.replace(/^#/, ''))}`;
          try {
            document.querySelectorAll(selector).forEach((target) => hide(target, 'controlled-target'));
          } catch {}
        });
        // nextElementSibling hiding removed: too aggressive.
        // e.g. a disabled prev-button inside <header> would hide the slider <div> after it.
      };

      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('orientationchange'));
      try { window.t_lazyload_update?.(); } catch {}
      try { window.t396__onResize?.(); } catch {}
      try { window.t396_doResize?.(); } catch {}
      await raf();
      await raf();

      [...hiddenRootSelectors, ...overlaySelectors].forEach((selector) => {
        try {
          document.querySelectorAll(selector).forEach((node) => hide(node, 'inactive-ui'));
        } catch {}
      });

      // Only call hideControlledTargets for elements that explicitly reference
      // a controlled panel via aria-controls / data-target / href
      document.querySelectorAll('[aria-controls], [data-target], [data-bs-target]').forEach((node) => {
        if (node instanceof HTMLElement && node.getAttribute('aria-expanded') === 'false') {
          hideControlledTargets(node);
        }
      });

      await raf();
    }),
    waitMs(5_000),
  ]).catch(() => {});
};

const resolveViewport = (options = {}) => {
  const w = Number.isFinite(Number(options.viewportWidth)) && Number(options.viewportWidth) > 0
    ? Math.round(Number(options.viewportWidth))
    : 1600;
  return { width: w, height: 1200, deviceScaleFactor: 1, isMobile: false, hasTouch: false, isLandscape: false };
};

const buildPdfOptions = (options, hfConfig) => {
  const safeHeaderFooter = hfConfig ?? {};
  return {
    format: options.format || 'A4',
    landscape: options.landscape ?? false,
    margin: {
      top: options.marginTop || '20mm',
      right: options.marginRight || '10mm',
      bottom: options.marginBottom || '20mm',
      left: options.marginLeft || '10mm',
    },
    displayHeaderFooter: !!options.displayHeaderFooter,
    headerTemplate: buildHeaderTemplate(safeHeaderFooter),
    footerTemplate: buildFooterTemplate(safeHeaderFooter),
    printBackground: true,
  };
};

const prepareLivePageForPdf = async (page, { options = {}, blockedSelectors = [] } = {}) => {
  await page.setViewport(resolveViewport(options));
  await page.emulateMediaType('screen');
  await autoScroll(page);
  await waitForImages(page);
  await cleanupInactiveUi(page);
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' }).catch(() => {});
  if (blockedSelectors.length > 0) await applyBlockedSelectors(page, blockedSelectors);
  await waitMs(200);
};

const extractStableHtml = async (page, sourceUrl) => {
  const fallbackBase = sourceUrl || page.url() || 'about:blank';
  return page.evaluate((baseUrl) => {
    const markPruneCandidates = () => {
      const SKIP_TAGS = new Set(['style', 'link', 'meta', 'base', 'title', 'head', 'script', 'noscript', 'template']);

      document.querySelectorAll('*').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (SKIP_TAGS.has(node.tagName.toLowerCase())) return;
        // Skip children of already-pruned or already-cleaned elements
        if (node.closest('[data-pdf-prune]') || node.closest('[data-pdf-cleanup]')) return;

        const style = window.getComputedStyle(node);

        // display:none hoặc hidden attr
        if (style.display === 'none' || node.hidden) {
          node.setAttribute('data-pdf-prune', 'hidden');
          return;
        }
        if (style.visibility === 'hidden' || style.opacity === '0') {
          node.style.setProperty('visibility', 'hidden', 'important');
          node.style.setProperty('opacity', '0', 'important');
          node.style.setProperty('pointer-events', 'none', 'important');
          return;
        }

        const rect = node.getBoundingClientRect();
        if (
          rect.height === 0
          && node.scrollHeight > 0
          && node.childElementCount > 0
          && !style.display.startsWith('inline')
          && style.position !== 'absolute'
          && style.position !== 'fixed'
        ) {
          node.setAttribute('data-pdf-prune', 'collapsed');
          return;
        }

        // Overlay/fixed elements lớn (cookie banner, modal, v.v.)
        const pos = style.position;
        const zIndex = Number.parseInt(style.zIndex || '', 10);
        const looksOverlay = (pos === 'fixed' || pos === 'sticky')
          && Number.isFinite(zIndex)
          && zIndex >= 50
          && rect.height > 40
          && rect.width > Math.min(window.innerWidth * 0.8, 500);

        if (looksOverlay) {
          const cls = `${node.className || ''}`.toLowerCase();
          if (/(cookie|consent|popup|modal|overlay|banner|drawer|menu)/.test(cls)) {
            node.setAttribute('data-pdf-prune', 'overlay');
          }
        }
      });
    };

    markPruneCandidates();

    const htmlClone = document.documentElement.cloneNode(true);
    const cloneDoc = document.implementation.createHTMLDocument('pdf-clean');
    cloneDoc.replaceChild(htmlClone, cloneDoc.documentElement);

    cloneDoc.querySelectorAll('script, noscript, template, iframe').forEach((node) => node.remove());
    cloneDoc.querySelectorAll('[data-pdf-cleanup], [data-pdf-blocked]').forEach((node) => node.remove());
    cloneDoc.querySelectorAll('dialog:not([open])').forEach((node) => node.remove());

    // Strip href from all links to prevent clickable PDF annotations pointing to external sites
    cloneDoc.querySelectorAll('a[href]').forEach((a) => a.removeAttribute('href'));

    const collapseNode = (node) => {
      node.style.setProperty('visibility', 'hidden', 'important');
      node.style.setProperty('height', '0', 'important');
      node.style.setProperty('min-height', '0', 'important');
      node.style.setProperty('max-height', '0', 'important');
      node.style.setProperty('overflow', 'hidden', 'important');
      node.style.setProperty('padding-top', '0', 'important');
      node.style.setProperty('padding-bottom', '0', 'important');
      node.style.setProperty('margin-top', '0', 'important');
      node.style.setProperty('margin-bottom', '0', 'important');
    };
    cloneDoc.querySelectorAll(
      '[data-pdf-prune], [hidden], [data-state="closed"], [data-open="false"]'
    ).forEach((node) => {
      if (!(node instanceof HTMLElement)) return;
      collapseNode(node);
      node.removeAttribute('hidden');
    });

    cloneDoc.querySelectorAll('*').forEach((el) => {
      [...el.attributes].forEach((attr) => {
        if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
      });
    });

    cloneDoc.querySelectorAll('base').forEach((node) => node.remove());

    // Ensure <head> exists (some pages may not have one)
    if (!cloneDoc.head) {
      const head = cloneDoc.createElement('head');
      cloneDoc.documentElement.insertBefore(head, cloneDoc.documentElement.firstChild);
    }

    const base = cloneDoc.createElement('base');
    base.href = baseUrl;
    cloneDoc.head.insertBefore(base, cloneDoc.head.firstChild);

    const layoutFixStyle = cloneDoc.createElement('style');
    layoutFixStyle.id = '__pdf_clean_layout_fix__';
    layoutFixStyle.textContent = `
      [data-pdf-cleanup],
      [data-pdf-blocked] { display: none !important; }
      [data-pdf-prune],
      [hidden],
      [data-state="closed"],
      [data-open="false"] {
        visibility: hidden !important;
        height: 0 !important;
        min-height: 0 !important;
        max-height: 0 !important;
        overflow: hidden !important;
        padding-top: 0 !important;
        padding-bottom: 0 !important;
        margin-top: 0 !important;
        margin-bottom: 0 !important;
      }
      .t-popup, .burger, .burger-content { display: none !important; }
      .swiper-wrapper, .slider-wrapper {
        transform: none !important;
        transition: none !important;
        flex-wrap: wrap !important;
        height: auto !important;
        will-change: auto !important;
      }
      .swiper-slide, .slide {
        flex-shrink: 0;
        margin-bottom: 12px !important;
      }
      .swiper, .swiper-container, .slider {
        overflow: visible !important;
        height: auto !important;
      }
      [style*="position: fixed"],
      [style*="position:fixed"],
      [style*="position: sticky"],
      [style*="position:sticky"] {
        position: static !important;
        inset: auto !important;
      }
      html, body {
        overflow: visible !important;
        background: white !important;
        margin: 0 !important;
        padding: 0 !important;
      }
    `;
    cloneDoc.head.appendChild(layoutFixStyle);

    return `<!doctype html>\n${cloneDoc.documentElement.outerHTML}`;
  }, fallbackBase);
};

const renderPdfFromCleanHtml = async (browser, cleanHtml, { options = {}, hfConfig } = {}) => {
  // Check browser is connected before creating new page
  if (!browser?.isConnected?.()) {
    throw new Error('Browser not connected when creating page for PDF rendering');
  }

  const cleanPage = await createPage(browser, { viewport: resolveViewport(options) });
  try {
    await cleanPage.setContent(cleanHtml, { waitUntil: 'load', timeout: 60_000 });
    await cleanPage.emulateMediaType('screen');
    await waitForImages(cleanPage);
    await cleanPage.evaluate(() => document.fonts?.ready || Promise.resolve()).catch(() => {});
    await waitMs(120);

    const pdfOptions = buildPdfOptions(options, hfConfig);
    const buf = await cleanPage.pdf(pdfOptions);
    return buf;
  } finally {
    await cleanPage.close().catch(() => {});
  }
};

// ========== Log tiến trình cho iframe ==========
const setupSSE = (res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders();
  const send = (type, payload = {}) => {
    res.write(`data: ${JSON.stringify({ type, ...payload })}\n\n`);
    if (res.flush) res.flush();
  };
  const log = (msg) => { console.log(msg); send('log', { message: msg }); };
  return { send, log };
};

// ========== Lưu session ID cho cache ==========
const ensureSessionId = (req, res) => {
  let sid = req.cookies?.sessionId;
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    res.cookie('sessionId', sid, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
  return sid;
};

// ========== Preview website ==========
export const previewWebsite = async (req, res) => {
  const { url, viewportWidth } = req.body;
  const validatedUrl = validateHttpUrl(url);
  if (!validatedUrl.ok) {
    const badUrl = toApiErrorPayload('INVALID_URL', validatedUrl.message, 'Invalid request');
    return res.status(badUrl.status).json(badUrl.body);
  }
  if (!viewportWidth || !Number.isFinite(+viewportWidth)) return res.status(400).json({ error: 'viewportWidth is required' });

  ensureSessionId(req, res);
  const { send, log } = setupSSE(res);
  const vpW = Math.round(+viewportWidth);
  let browser;
  try {
    log(`[preview] ${validatedUrl.value}`);
    browser = await launchBrowser();
    const page = await createPage(browser, { viewport: { width: vpW, height: MOBILE_H } });

    // Capture HTML đã ổn định tương đối để frontend hiển thị trong iframe preview.
    const html = await capturePageHtml(page, validatedUrl.value, { log });
    const previewId = setPreview(html);

    // Giữ page gốc tạm thời để flow convert từ preview có thể fallback dùng lại context này.
    setPageCache(previewId, browser, page, validatedUrl.value, vpW);

    log(`[preview] cached -> ${previewId}`);
    send('done', { previewId });
    res.end();
  } 
  catch (error) {
    console.error('[preview] error:', error.message);
    if (browser) browser.close().catch(() => {});
    const mapped = classifyConvertError(error, 'Failed to load preview');
    send('error', mapped.body);
    res.end();
  }
};

export const getPreview = (req, res) => {
  const html = getPreviewHtml(req.params.id);
  if (!html) return res.status(404).send('Preview not found or expired');
  const cleanHtml = html
    .replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, '');
  
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(cleanHtml);
};

export const getSuggestedHeaderFooter = (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param is required' });
  res.json({ config: getSavedHeaderFooter(req.cookies?.sessionId, url), pattern: toUrlPattern(url) });
};

export const getSuggestedSelectors = (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param is required' });
  const sid = req.cookies?.sessionId;
  if (!sid) return res.json({ selectors: [], pattern: null });
  res.json({ selectors: getSavedSelectors(sid, url), pattern: toUrlPattern(url) });
};

export const convertPreview = async (req, res) => {
  const { previewId, options = {}, blockedSelectors = [], headerFooter } = req.body;

  if (!previewId) {
    const invalid = toApiErrorPayload('INVALID_INPUT', 'previewId is required', 'Invalid request');
    return res.status(invalid.status).json(invalid.body);
  }

  const cached = getPageCache(previewId);
  if (!cached) {
    const expired = toApiErrorPayload('PREVIEW_EXPIRED', 'Preview expired, please reload preview', 'Conversion failed');
    return res.status(expired.status).json(expired.body);
  }

  const { browser, page: livePage, url: sourceUrl, vpW: cachedVpW } = cached;
  if (!livePage || livePage.isClosed?.() || !browser?.isConnected?.()) {
    await removePageCache(previewId).catch(() => {});
    const expired = toApiErrorPayload('PREVIEW_EXPIRED', 'Preview expired, please reload preview', 'Conversion failed');
    return res.status(expired.status).json(expired.body);
  }

  const sessionId = ensureSessionId(req, res);
  const effectiveBlockedSelectors = resolveBlockedSelectors(sessionId, sourceUrl, blockedSelectors);
  const rawName = typeof options.filename === 'string' ? options.filename.trim() : '';
  let filename = rawName;
  if (!filename && sourceUrl) { try { filename = createFilename(sourceUrl); } catch {} }
  if (!filename) filename = `document-${Date.now()}.pdf`;

  try {
    const hfConfig = headerFooter ?? (sourceUrl ? getSavedHeaderFooter(sessionId, sourceUrl) : null);
    const renderOptions = { ...options, viewportWidth: cachedVpW };

    await prepareLivePageForPdf(livePage, { options: renderOptions, blockedSelectors: effectiveBlockedSelectors });
    const cleanHtml = await extractStableHtml(livePage, sourceUrl);
    const pdfBuffer = await renderPdfFromCleanHtml(browser, cleanHtml, { options: renderOptions, hfConfig });

    await removePageCache(previewId);
    if (sessionId && sourceUrl && effectiveBlockedSelectors.length > 0) {
      saveSelectors(sessionId, sourceUrl, effectiveBlockedSelectors);
    }

    if (req.user?._id) {
      try {
        const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.pdf`);
        await fs.promises.writeFile(filePath, pdfBuffer);
        await saveHistory(req.user._id, 'url-to-pdf', filename, filePath, sourceUrl);
      } catch (historyError) {
        console.error('[convertPreview] history save failed:', historyError?.message);
      }
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    await removePageCache(previewId).catch(() => {});
    console.error('[convertPreview] error:', error?.message, '\n', error?.stack);
    const mapped = classifyConvertError(error, 'Conversion failed');
    res.status(mapped.status).json(mapped.body);
  }
};