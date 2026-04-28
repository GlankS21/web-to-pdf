import fs from 'fs';
import path from 'path';
import { launchBrowser, createPage, withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { createFilename, saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, saveSelectors, getSavedSelectors, saveHeaderFooter, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, MM_TO_PX, PAPER_W, PAPER_H, disableAnimationsOnNewDocument, injectPdfPreset, removeBlankPages, applyBlockedSelectors } from '../libs/pdfUtils.js';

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

  if (lower.includes('preview expired')) {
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

// ========== chuẩn bị HTML sạch để convert ==========
const capturePageHtml = async (page, url, { log = console.log, vpWidth } = {}) => {
  await page.emulateMediaType('screen');
  await gotoPage(page, url, { log, fast: true });

  log('[capture] warming lazy assets...');
  await page.evaluate(async () => {
    const pick = (el, names) => {
      for (const n of names) {
        const v = el.getAttribute(n);
        if (v && v.trim()) return v.trim();
      }
      return '';
    };

    // Fix lazy loading 
    document.querySelectorAll('img').forEach((img) => {
      try { img.setAttribute('loading', 'eager'); } catch {}
      const dataSrc = pick(img, ['data-src', 'data-lazy-src', 'data-original', 'data-url', 'data-img']);
      const dataSrcset = pick(img, ['data-srcset', 'data-lazy-srcset']);
      if ((!img.getAttribute('src') || img.getAttribute('src') === 'about:blank') && dataSrc) img.setAttribute('src', dataSrc);
      if ((!img.getAttribute('srcset') || img.getAttribute('srcset') === 'about:blank') && dataSrcset) img.setAttribute('srcset', dataSrcset);
    });

    // Scroll toàn trang để trigger lazy load 
    const maxY = Math.max(
      document.body?.scrollHeight || 0,
      document.documentElement?.scrollHeight || 0,
      window.innerHeight
    );
    const step = Math.max(300, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y <= maxY; y += step) {
      window.scrollTo(0, y);
      await new Promise(r => setTimeout(r, 25));
    }
    window.scrollTo(0, 0);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  await Promise.race([
    page.evaluate(() => Promise.all(
      [...document.querySelectorAll('img')].map(img =>
        img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r; }) // Đợi ảnh load xong
      ).filter(Boolean)
    )),
    new Promise(r => setTimeout(r, 6_000)),
  ]);

  // Đợi font load
  await Promise.race([
    page.evaluate(() => document.fonts?.ready ?? Promise.resolve()),
    new Promise(r => setTimeout(r, 4_000)),
  ]).catch(() => {});

  log('[capture] absolutifying URLs...');
  await page.evaluate(baseUrl => {
    const abs = u => {
      if (!u || u.startsWith('data:') || u.startsWith('blob:') || u.startsWith('#')) return u;
      try { return new URL(u, baseUrl).href; } catch { return u; }
    };
    const replaceUrls = text => text.replace(/url\(['"]?([^'")]+)['"]?\)/g, (_m, u) => `url('${abs(u)}')`);
    document.querySelectorAll('base').forEach(b => b.remove());
    const base = document.createElement('base');
    base.href = baseUrl;
    document.head.insertBefore(base, document.head.firstChild);
    document.querySelectorAll('link[href]').forEach(l => { if (l.href) l.href = abs(l.href); });
    document.querySelectorAll('img[src]').forEach(img => { img.src = abs(img.src); });
    document.querySelectorAll('img[srcset], source[srcset]').forEach(el => {
      el.srcset = el.srcset.split(',').map(p => {
        const [u, ...rest] = p.trim().split(/\s+/);
        return [abs(u), ...rest].join(' ');
      }).join(', ');
    });
    document.querySelectorAll('source[src]').forEach(s => { s.src = abs(s.src); });
    document.querySelectorAll('[style*="background"]').forEach(el => {
      el.setAttribute('style', replaceUrls(el.getAttribute('style') ?? ''));
    });
    document.querySelectorAll('style').forEach(s => { s.textContent = replaceUrls(s.textContent); });
  }, url);

  await page.evaluate((w) => {
    let vp = document.querySelector('meta[name="viewport"]');
    if (!vp) { vp = document.createElement('meta'); vp.setAttribute('name', 'viewport'); document.head.insertBefore(vp, document.head.firstChild); }
    vp.setAttribute('content', `width=${w}, initial-scale=1`);
  }, vpWidth);

  log('[capture] settling stylesheets/fonts...');
  await Promise.race([
    page.evaluate(async () => {
      const isSheetReady = () =>
        [...document.querySelectorAll('link[rel="stylesheet"]')].every((ln) => {
          try { return !!ln.sheet; } catch { return true; }
        });

      const start = Date.now();
      while (!isSheetReady() && Date.now() - start < 1800) {
        await new Promise(r => setTimeout(r, 80));
      }

      try {
        if (document.fonts?.ready) await document.fonts.ready;
      } catch {}

      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }),
    new Promise(r => setTimeout(r, 2200)),
  ]).catch(() => {});

  log('[capture] inlining fonts...');
  await page.evaluate(async baseUrl => {
    const abs = u => {
      if (!u || u.startsWith('data:') || u.startsWith('blob:')) return u;
      try { return new URL(u, baseUrl).href; } catch { return u; }
    };
    const fontRules = [];
    for (const sheet of document.styleSheets) {
      try { for (const rule of sheet.cssRules) if (rule instanceof CSSFontFaceRule) fontRules.push(rule.cssText); } catch {}
    }
    for (const link of document.querySelectorAll('link[rel="stylesheet"][href]')) {
      const href = link.href;
      if (!href || href.startsWith('data:')) continue;
      let read = false;
      for (const sheet of document.styleSheets) { try { if (sheet.href === href && sheet.cssRules) { read = true; break; } } catch {} }
      if (read) continue;
      try { const css = await fetch(abs(href)).then(r => r.ok ? r.text() : ''); fontRules.push(...(css.match(/@font-face\s*\{[^}]+\}/gi) || [])); } catch {}
    }
    if (!fontRules.length) return;
    const inlined = [];
    await Promise.all(fontRules.map(async rule => {
      let css = rule;
      const matches = [...rule.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)];
      await Promise.all(matches.map(async ([full, rawUrl]) => {
        if (rawUrl.startsWith('data:')) return;
        try {
          const resp = await fetch(abs(rawUrl));
          if (!resp.ok) return;
          const blob = await resp.blob();
          const dataUrl = await new Promise(resolve => { const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.readAsDataURL(blob); });
          css = css.replace(full, `url('${dataUrl}')`);
        } catch {}
      }));
      inlined.push(css);
    }));
    if (inlined.length) {
      const style = document.createElement('style');
      style.id = 'INLINED_FONTS';
      style.textContent = inlined.join('\n');
      document.head.appendChild(style);
    }
  }, url);

  return page.content();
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
    const html = await capturePageHtml(page, validatedUrl.value, { log, vpWidth: vpW });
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

export const urlToPdf = async (req, res) => {
  const { url, options = {}, blockedSelectors = [], headerFooter } = req.body;
  const validatedUrl = validateHttpUrl(url);
  if (!validatedUrl.ok) {
    const badUrl = toApiErrorPayload('INVALID_URL', validatedUrl.message, 'Invalid request');
    return res.status(badUrl.status).json(badUrl.body);
  }

  const sessionId = ensureSessionId(req, res);
  const filename = options.filename || createFilename(validatedUrl.value);
  const savedHf = getSavedHeaderFooter(sessionId, validatedUrl.value);
  const hfConfig = headerFooter ?? savedHf;
  if (hfConfig) saveHeaderFooter(sessionId, validatedUrl.value, hfConfig);

  console.log(`[urlToPdf] ${validatedUrl.value}`);

  try {
    const pdfBuffer = await withBrowser(async (_browser, page) => {
      // Giảm dấu hiệu headless cơ bản để hạn chế site trả layout khác khi detect automation.
      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
        window.navigator.chrome = { runtime: {}, app: {} };
        Object.defineProperty(navigator, 'plugins', { get: () => [{ name: 'Chrome PDF Plugin' }] });
      });
      await disableAnimationsOnNewDocument(page);
      await page.setExtraHTTPHeaders({
        'Accept-Language': 'en-US,en;q=0.9',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
      });

      // Viewport được ép theo printable width để text wrap gần với preview hơn.
      const format = options.format || 'A4';
      const landscape = options.landscape || false;
      const paperW = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
      const viewportW = Math.round(
        paperW
        - parseFloat(options.marginLeft || '10mm') * MM_TO_PX
        - parseFloat(options.marginRight || '10mm') * MM_TO_PX,
      );

      await page.setViewport({ width: viewportW, height: MOBILE_H });
      await page.emulateMediaType('screen');
      await gotoPage(page, validatedUrl.value);

      // Re-apply các phần người dùng đã chọn ẩn trước khi in PDF.
      await applyBlockedSelectors(page, blockedSelectors);

      // Dọn sticky/fixed chrome, dialog, menu nổi... để đầu ra sạch hơn.
      await injectPdfPreset(page);

      // Đây là điểm tạo PDF cuối cùng bằng page.pdf để giữ text vector và hỗ trợ header/footer native.
      const raw = await page.pdf({
        format, landscape,
        margin: {
          top: options.marginTop || '20mm',
          right: options.marginRight || '10mm',
          bottom: options.marginBottom || '20mm',
          left: options.marginLeft || '10mm',
        },
        displayHeaderFooter: !!options.displayHeaderFooter,
        headerTemplate: buildHeaderTemplate(hfConfig),
        footerTemplate: buildFooterTemplate(hfConfig),
        printBackground: true,
      });
      return options.pageBreak ? removeBlankPages(raw) : raw;
    });

    // Lưu selector để những lần sau có thể gợi ý lại cho frontend.
    if (sessionId) saveSelectors(sessionId, validatedUrl.value, blockedSelectors);

    if (req.user?._id) {
      const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.pdf`);
      await fs.promises.writeFile(filePath, pdfBuffer);
      await saveHistory(req.user._id, 'url-to-pdf', filename, filePath, validatedUrl.value);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('[urlToPdf] error:', error.message);
    const mapped = classifyConvertError(error, 'Conversion failed');
    res.status(mapped.status).json(mapped.body);
  }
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

  // Lấy trang sống — đã load đầy đủ CSS/ảnh/font từ lúc preview
  const { page: livePage, url: sourceUrl, vpW: cachedVpW } = cached;
  const sessionId = ensureSessionId(req, res);
  const filename  = options.filename || createFilename(sourceUrl || 'document');

  const format    = options.format    || 'A4';
  const landscape = options.landscape || false;
  const mTop      = options.marginTop    || '20mm';
  const mBottom   = options.marginBottom || '20mm';
  const mLeft     = options.marginLeft   || '10mm';
  const mRight    = options.marginRight  || '10mm';
  const paperW    = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
  const printableW = Math.round(paperW - parseFloat(mLeft) * MM_TO_PX - parseFloat(mRight) * MM_TO_PX);

  console.log(`[convertPreview] format=${format} landscape=${landscape} printableW=${printableW} cachedVpW=${cachedVpW}`);

  const t0 = Date.now();
  try {
    if (printableW !== cachedVpW) {
      await livePage.setViewport({ width: printableW, height: MOBILE_H });
      await livePage.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    }

    await livePage.evaluate(() => window.scrollTo(0, 0));

    await injectPdfPreset(livePage);

    await livePage.addStyleTag({
      content: `
        html, body { background: #ffffff !important; background-image: none !important; }
        *, *::before, *::after {
          transition: none !important;
          animation: none !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }
      `,
    });

    if (blockedSelectors.length > 0) {
      await applyBlockedSelectors(livePage, blockedSelectors);
    }

    await livePage.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    try {
      await livePage.evaluate(() =>
        Promise.race([document.fonts?.ready ?? Promise.resolve(), new Promise(r => setTimeout(r, 800))])
      );
    } catch {}
    await livePage.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));

    console.log(`[convertPreview] ready in ${Date.now() - t0}ms`);

    const hfConfig = headerFooter ?? getSavedHeaderFooter(sessionId, sourceUrl);
    const raw = await livePage.pdf({
      format, landscape,
      margin: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
      displayHeaderFooter: !!options.displayHeaderFooter,
      headerTemplate: buildHeaderTemplate(hfConfig),
      footerTemplate: buildFooterTemplate(hfConfig),
      printBackground: true,
      scale: 1,
      preferCSSPageSize: false,
    });

    console.log(`[convertPreview] done in ${Date.now() - t0}ms`);

    const pdfBuffer = options.pageBreak ? await removeBlankPages(raw) : raw;

    await removePageCache(previewId);
    if (sessionId && sourceUrl) saveSelectors(sessionId, sourceUrl, blockedSelectors);

    if (req.user?._id) {
      const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.pdf`);
      await fs.promises.writeFile(filePath, pdfBuffer);
      await saveHistory(req.user._id, 'url-to-pdf', filename, filePath, sourceUrl);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    await removePageCache(previewId).catch(() => {});
    console.error('[convertPreview] error:', error.message);
    const mapped = classifyConvertError(error, 'Conversion failed');
    res.status(mapped.status).json(mapped.body);
  }
};