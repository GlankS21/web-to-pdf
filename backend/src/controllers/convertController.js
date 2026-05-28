import { PDFDocument, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath, StandardFonts, rgb } from 'pdf-lib';
import { launchBrowser, createPage, capturePageHtml, withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { createFilename, saveHistory } from '../libs/fileutils.js';
import { uploadObject } from '../libs/storage.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, resolveBlockedSelectors, saveSelectors, saveHeaderFooter, getSavedSelectors, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, prepareLivePageForPdf, mutateLivePageForPdf } from '../libs/pdfUtils.js';
import { toApiErrorPayload, classifyConvertError, validateHttpUrl } from '../libs/convertUtils.js';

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

const sanitizePreviewHtml = (html) => html
  .replace(/<meta[^>]*http-equiv=["']Content-Security-Policy["'][^>]*>/gi, '')
  .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
  .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
  .replace(/<(object|embed|applet|frame|frameset)\b[^>]*>/gi, '')
  .replace(/<meta[^>]*http-equiv=["']refresh["'][^>]*>/gi, '')
  .replace(/\son\w+\s*=\s*(["'][^"']*["']|[^\s>]+)/gi, '')
  .replace(/\s(href|src|xlink:href|formaction|action|poster|background)\s*=\s*["']\s*javascript:[^"']*["']/gi, '');

const alignPreviewDocumentForPdf = async (page, printableWidth) => {
  await page.evaluate((printableWidth) => {
    const doc = document;
    const head = doc.head || (() => {
      const h = doc.createElement('head');
      doc.documentElement.insertBefore(h, doc.documentElement.firstChild);
      return h;
    })();

    let vpMeta = doc.querySelector('meta[name="viewport"]');
    if (!vpMeta) {
      vpMeta = doc.createElement('meta');
      vpMeta.setAttribute('name', 'viewport');
      head.insertBefore(vpMeta, head.firstChild);
    }
    vpMeta.setAttribute('content', `width=${printableWidth}, initial-scale=1`);

    if (!doc.getElementById('__preview_fit_guard')) {
      const style = doc.createElement('style');
      style.id = '__preview_fit_guard';
      style.textContent = [
        'html, body { max-width: 100% !important; overflow-x: hidden !important; background: #ffffff !important; }',
        'img, video, canvas, svg, iframe, table, pre { max-width: 100% !important; }',
      ].join('\n');
      head.appendChild(style);
    }

    if (doc.documentElement) doc.documentElement.style.backgroundColor = '#ffffff';
    if (doc.body) doc.body.style.backgroundColor = '#ffffff';
  }, printableWidth).catch(() => {});
};

const getDocumentHeightPx = async (page) => {
  const totalHeightPx = await page.evaluate(() => {
    const doc = document;
    const root = doc.documentElement;
    const body = doc.body;
    const h = Math.max(
      root?.scrollHeight || 0,
      root?.offsetHeight || 0,
      root?.clientHeight || 0,
      body?.scrollHeight || 0,
      body?.offsetHeight || 0,
      body?.clientHeight || 0,
    );
    return Number.isFinite(h) ? h : 0;
  }).catch(() => 0);

  return Math.max(1, Math.ceil(totalHeightPx));
};

const domQuietWindow = (page, quietMs, timeoutMs) =>
  Promise.race([
    page.evaluate(({ quietMs, timeoutMs, pollMs }) => new Promise(resolve => {
      let lastMutationTime = Date.now();
      const obs = new MutationObserver(() => { lastMutationTime = Date.now(); });
      obs.observe(document.documentElement || document.body, {
        subtree: true, childList: true, attributes: true, characterData: true,
      });
      const deadline = Date.now() + timeoutMs;
      const check = () => {
        if (Date.now() - lastMutationTime >= quietMs || Date.now() >= deadline) {
          obs.disconnect(); resolve(); return;
        }
        setTimeout(check, pollMs);
      };
      setTimeout(check, pollMs);
    }), { quietMs, timeoutMs, pollMs: 80 }),
    new Promise(r => setTimeout(r, timeoutMs + 500)),
  ]).catch(() => {});

const scrollFullPage = (page, delayPerStep) =>
  page.evaluate(async (delayPerStep) => {
    const delay = ms => new Promise(r => setTimeout(r, ms));
    const getH = () => Math.max(
      document.documentElement?.scrollHeight || 0,
      document.body?.scrollHeight || 0,
    );
    const step = Math.max(200, Math.floor((window.innerHeight || 900) * 0.6));
    let prev = -1;
    while (true) {
      const totalH = getH();
      if (totalH === prev) break;
      prev = totalH;
      for (let y = 0; y <= totalH; y += step) {
        window.scrollTo(0, y);
        window.dispatchEvent(new Event('scroll'));
        await delay(delayPerStep);
      }
    }
    window.scrollTo(0, 0);
    window.dispatchEvent(new Event('scroll'));
    try { window.t_lazyload_update?.(); } catch {}
    try { window.dispatchEvent(new Event('resize')); } catch {}
  }, delayPerStep).catch(() => {});

const waitForAllResources = (page) =>
  Promise.race([
    page.evaluate(async () => {
      try { await (document.fonts?.ready ?? Promise.resolve()); } catch {}
      await Promise.all(Array.from(document.images || []).map(img => {
        if (img.complete && img.naturalWidth > 0) return Promise.resolve();
        if (typeof img.decode === 'function') return img.decode().catch(() => {});
        return new Promise(r => { img.onload = img.onerror = r; });
      }));
      await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    }),
    new Promise(r => setTimeout(r, 12000)),
  ]).catch(() => {});

const waitNetworkIdle = (page, idleTime = 1200, timeout = 9000) =>
  Promise.race([
    page.waitForNetworkIdle({ idleTime, timeout }),
    new Promise(r => setTimeout(r, timeout)),
  ]).catch(() => {});

const scrollHeightStable = (page) =>
  page.evaluate(() => new Promise(resolve => {
    let prev = Math.max(
      document.documentElement?.scrollHeight || 0,
      document.body?.scrollHeight || 0,
    );
    let stable = 0;
    const iv = setInterval(() => {
      const cur = Math.max(
        document.documentElement?.scrollHeight || 0,
        document.body?.scrollHeight || 0,
      );
      if (cur === prev) {
        stable += 150;
        if (stable >= 900) { clearInterval(iv); resolve(); }
      } else {
        prev = cur; stable = 0;
      }
    }, 150);
    setTimeout(() => { clearInterval(iv); resolve(); }, 8000);
  })).catch(() => {});

const MM_TO_PT = 2.83465;
const PAPER_W_PT = { A4: 595.28, A3: 841.89, Letter: 612, Legal: 612 };
const PAPER_H_PT = { A4: 841.89, A3: 1190.55, Letter: 792, Legal: 1008 };

const resolvePaperGeometry = (options = {}) => {
  const fmt = options.format || 'A4';
  const landscape = options.landscape === true;
  const baseW = PAPER_W_PT[fmt] ?? PAPER_W_PT.A4;
  const baseH = PAPER_H_PT[fmt] ?? PAPER_H_PT.A4;
  const pageW = landscape ? baseH : baseW;
  const pageH = landscape ? baseW : baseH;
  const parseMm = (val, fallback) => {
    const n = parseFloat(String(val ?? fallback));
    return (Number.isFinite(n) ? n : parseFloat(String(fallback))) * MM_TO_PT;
  };
  const mTop    = parseMm(options.marginTop,    '20mm');
  const mRight  = parseMm(options.marginRight,  '10mm');
  const mBottom = parseMm(options.marginBottom, '20mm');
  const mLeft   = parseMm(options.marginLeft,   '10mm');
  return { pageW, pageH, mTop, mRight, mBottom, mLeft };
};

const slicePdfIntoPages = async (longPdfBytes, options = {}, headerFooter = null) => {
  const { pageW, pageH, mTop, mRight, mBottom, mLeft } = resolvePaperGeometry(options);
  const srcDoc = await PDFDocument.load(longPdfBytes);
  const srcPage = srcDoc.getPages()[0];
  const { width: srcW, height: srcH } = srcPage.getSize();
  const contentW = pageW - mLeft - mRight;
  const contentH = pageH - mTop - mBottom;
  if (contentW <= 0 || contentH <= 0) return longPdfBytes;
  const scale = contentW / srcW;
  const scaledTotalH = srcH * scale;
  const pageCount = Math.ceil(scaledTotalH / contentH);
  const outDoc = await PDFDocument.create();
  const embeddedPage = await outDoc.embedPage(srcPage);

  const font = await outDoc.embedFont(StandardFonts.Helvetica);
  const fontSize = 8;
  const hfColor = rgb(0.27, 0.27, 0.27);
  const hf = (headerFooter && typeof headerFooter === 'object') ? headerFooter : {};

  let logoImage = null;
  let logoDrawW = 0;
  const logoDrawH = 20;
  if (hf.logoBase64) {
    try {
      const imgBytes = Buffer.from(hf.logoBase64, 'base64');
      const mime = (hf.logoMime || '').toLowerCase();
      logoImage = mime.includes('png') ? await outDoc.embedPng(imgBytes) : await outDoc.embedJpg(imgBytes);
      logoDrawW = logoImage.width * (logoDrawH / logoImage.height);
    } catch {}
  }

  const hasHeader = !!(logoImage || hf.headerText);
  const hasFooter = !!(hf.footerText);
  const showPageNum = !!(hasFooter || options.displayHeaderFooter);

  for (let i = 0; i < pageCount; i++) {
    const page = outDoc.addPage([pageW, pageH]);
    const yPos = mBottom - scaledTotalH + (i + 1) * contentH;
    page.pushOperators(
      pushGraphicsState(),
      moveTo(mLeft, mBottom),
      lineTo(mLeft + contentW, mBottom),
      lineTo(mLeft + contentW, mBottom + contentH),
      lineTo(mLeft, mBottom + contentH),
      closePath(),
      clip(),
      endPath(),
    );
    page.drawPage(embeddedPage, {
      x: mLeft,
      y: yPos,
      width: contentW,
      height: scaledTotalH,
    });
    page.pushOperators(popGraphicsState());

    if (hasHeader) {
      const lineY = pageH - mTop;
      page.drawLine({ start: { x: mLeft, y: lineY }, end: { x: mLeft + contentW, y: lineY }, thickness: 0.5, color: rgb(0.87, 0.87, 0.87) });
      const itemY = pageH - mTop + (mTop - logoDrawH) / 2;
      let curX = mLeft;
      if (logoImage) {
        page.drawImage(logoImage, { x: curX, y: itemY, width: logoDrawW, height: logoDrawH });
        curX += logoDrawW + 6;
      }
      if (hf.headerText) {
        const textY = pageH - mTop + (mTop - fontSize) / 2;
        page.drawText(String(hf.headerText), { x: curX, y: textY, size: fontSize, font, color: hfColor });
      }
    }

    if (hasFooter || showPageNum) {
      const textY = mBottom / 2 - fontSize / 2;
      const lineY = mBottom;
      page.drawLine({ start: { x: mLeft, y: lineY }, end: { x: mLeft + contentW, y: lineY }, thickness: 0.5, color: rgb(0.87, 0.87, 0.87) });
      if (hf.footerText) {
        page.drawText(String(hf.footerText), { x: mLeft, y: textY, size: fontSize, font, color: hfColor });
      }
      if (showPageNum) {
        const numText = `Page ${i + 1} of ${pageCount}`;
        const numW = font.widthOfTextAtSize(numText, fontSize);
        page.drawText(numText, { x: pageW - mRight - numW, y: textY, size: fontSize, font, color: hfColor });
      }
    }
  }
  return outDoc.save();
};

const stablePdfRender = async (page, viewportWidth, options = {}, headerFooter = null) => {
  const vpW = Math.max(1, Math.round(Number(viewportWidth) || 1600));

  await page.emulateMediaType('screen').catch(() => {});
  await page.addStyleTag({
    content: [
      '*, *::before, *::after {',
      '  animation: none !important;',
      '  animation-duration: 0s !important;',
      '  animation-delay: 0s !important;',
      '  transition: none !important;',
      '  transition-duration: 0s !important;',
      '  transition-delay: 0s !important;',
      '}',
      'html, body {',
      '  -webkit-print-color-adjust: exact !important;',
      '  print-color-adjust: exact !important;',
      '  overflow-x: hidden !important;',
      '}',
      '@page { margin: 0 !important; }',
      '*[style*="position: fixed"], *[style*="position:fixed"]',
      '{ position: static !important; }',
    ].join('\n'),
  }).catch(() => {});

  await scrollFullPage(page, 120);

  await waitNetworkIdle(page, 1200, 10000);

  await scrollFullPage(page, 80);

  await waitForAllResources(page);

  await scrollHeightStable(page);

  await domQuietWindow(page, 1200, 8000);

  await page.evaluate(() => {
    const NOISE_SELS = [
      '[id*="cookie"]', '[class*="cookie-"]', '[class*="-cookie"]',
      '[id*="consent"]', '[class*="consent"]',
      '[id*="gdpr"]', '[class*="gdpr"]',
      '[id*="popup"]', '[class*="popup"]',
      '[id*="modal"]', '[class*="modal"]',
      '[id*="overlay"]', '[class*="overlay"]',
      '[id*="banner"]', '[class*="banner"]',
      '[id*="chat"]', '[class*="chat"]',
      '[id*="widget"]', '[class*="widget"]',
      '[id*="notification"]', '[class*="notification"]',
      'iframe[src*="doubleclick"]',
      'iframe[src*="googlesyndication"]',
      'iframe[src*="facebook.com/plugins"]',
      'iframe[src*="twitter.com/widgets"]',
      'iframe[src*="jivosite"]',
      'iframe[src*="jivo"]',
    ];
    NOISE_SELS.forEach(sel => {
      try {
        document.querySelectorAll(sel).forEach(el => {
          if (el instanceof HTMLElement && el !== document.body && el !== document.documentElement)
            el.style.setProperty('display', 'none', 'important');
        });
      } catch {}
    });

    document.querySelectorAll('*').forEach(el => {
      if (!(el instanceof HTMLElement)) return;
      const pos = window.getComputedStyle(el).position;
      if (pos === 'fixed' || pos === 'sticky') {
        el.style.setProperty('position', 'static', 'important');
        el.style.setProperty('top', 'auto', 'important');
        el.style.setProperty('bottom', 'auto', 'important');
        el.style.setProperty('left', 'auto', 'important');
        el.style.setProperty('right', 'auto', 'important');
        el.style.setProperty('z-index', 'auto', 'important');
      }
    });
  }).catch(() => {});

  await domQuietWindow(page, 600, 4000);

  await page.evaluate(() =>
    new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))
  ).catch(() => {});
  await new Promise(r => setTimeout(r, 350));

  const safeHeightPx = await getDocumentHeightPx(page);

  const longPdfBytes = await page.pdf({
    printBackground: true,
    preferCSSPageSize: false,
    width: `${vpW}px`,
    height: `${safeHeightPx}px`,
    margin: { top: '0in', right: '0in', bottom: '0in', left: '0in' },
    pageRanges: '1',
  });
  return slicePdfIntoPages(longPdfBytes, options, headerFooter);
};

const ensureSessionId = (req, res) => {
  let sid = req.cookies?.sessionId;
  if (!sid) {
    sid = Math.random().toString(36).slice(2) + Date.now().toString(36);
    res.cookie('sessionId', sid, { httpOnly: true, sameSite: 'lax', maxAge: 7 * 24 * 60 * 60 * 1000 });
  }
  return sid;
};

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
    log('[browser] launching...');
    browser = await launchBrowser();
    const page = await createPage(browser, { viewport: { width: vpW, height: MOBILE_H } });
    const html = await capturePageHtml(page, validatedUrl.value, { log });
    const previewId = setPreview(html);
    setPageCache(previewId, null, null, validatedUrl.value, vpW);
    await browser.close().catch(() => {});
    browser = null;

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
  const cleanHtml = sanitizePreviewHtml(html);
  
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(cleanHtml);
};

export const getSuggestedHeaderFooter = (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param is required' });
  const validatedUrl = validateHttpUrl(url);
  if (!validatedUrl.ok) {
    const badUrl = toApiErrorPayload('INVALID_URL', validatedUrl.message, 'Invalid request');
    return res.status(badUrl.status).json(badUrl.body);
  }
  res.json({ config: getSavedHeaderFooter(req.cookies?.sessionId, validatedUrl.value), pattern: toUrlPattern(validatedUrl.value) });
};

export const getSuggestedSelectors = (req, res) => {
  const { url } = req.query;
  if (!url) return res.status(400).json({ error: 'url query param is required' });
  const validatedUrl = validateHttpUrl(url);
  if (!validatedUrl.ok) {
    const badUrl = toApiErrorPayload('INVALID_URL', validatedUrl.message, 'Invalid request');
    return res.status(badUrl.status).json(badUrl.body);
  }
  const sid = req.cookies?.sessionId;
  if (!sid) return res.json({ selectors: [], pattern: null });
  res.json({ selectors: getSavedSelectors(sid, validatedUrl.value), pattern: toUrlPattern(validatedUrl.value) });
};

export const convertPreview = async (req, res) => {
  const { previewId, options = {}, blockedSelectors, headerFooter } = req.body;

  if (!previewId) {
    const invalid = toApiErrorPayload('INVALID_INPUT', 'previewId is required', 'Invalid request');
    return res.status(invalid.status).json(invalid.body);
  }

  const cached = getPageCache(previewId);
  if (!cached) {
    const expired = toApiErrorPayload('PREVIEW_EXPIRED', 'Preview expired, please reload preview', 'Conversion failed');
    return res.status(expired.status).json(expired.body);
  }

  const sourceUrl = cached.url;
  const cachedVpW = Number.isFinite(Number(cached.vpW)) ? Math.round(Number(cached.vpW)) : null;
  if (!sourceUrl) {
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
    const hasClientHeaderFooter = !!(
      headerFooter
      && typeof headerFooter === 'object'
      && (
        (typeof headerFooter.headerText === 'string' && headerFooter.headerText.trim())
        || (typeof headerFooter.footerText === 'string' && headerFooter.footerText.trim())
        || (typeof headerFooter.logoBase64 === 'string' && headerFooter.logoBase64.trim())
      )
    );

    const resolvedViewportWidth = Number.isFinite(Number(options.viewportWidth)) && Number(options.viewportWidth) > 0
      ? Math.round(Number(options.viewportWidth))
      : (cachedVpW ?? 1600);
    const renderOptions = { ...options, viewportWidth: resolvedViewportWidth, viewportHeight: MOBILE_H };
    const usePreviewHtml = options.usePreviewHtml !== false;
    const cachedPreviewHtml = usePreviewHtml ? getPreviewHtml(previewId) : null;

    await removePageCache(previewId).catch(() => {});
    const pdfBuffer = await withBrowser(async (_browser, page) => {
      if (cachedPreviewHtml) {
        await page.emulateMediaType('screen');
        await page.setContent(sanitizePreviewHtml(cachedPreviewHtml), { waitUntil: 'load' });
        await alignPreviewDocumentForPdf(page, resolvedViewportWidth);
      } else {
        await gotoPage(page, sourceUrl);
      }
      await prepareLivePageForPdf(page, {
        options: renderOptions,
        blockedSelectors: effectiveBlockedSelectors,
        skipAutoScroll: false,
        staticPreviewMode: false,
      });
      await mutateLivePageForPdf(page, sourceUrl);
      return stablePdfRender(page, resolvedViewportWidth, renderOptions, headerFooter);
    }, {
      viewport: { width: resolvedViewportWidth, height: MOBILE_H },
    });

    if (sessionId && sourceUrl && effectiveBlockedSelectors.length > 0) {
      saveSelectors(sessionId, sourceUrl, effectiveBlockedSelectors);
    }
    if (sessionId && sourceUrl && hasClientHeaderFooter) {
      saveHeaderFooter(sessionId, sourceUrl, headerFooter);
    }

    if (req.user?._id) {
      try {
        const fileKey = `${req.user._id}/${Date.now()}-${filename}`;
        await uploadObject(fileKey, pdfBuffer, 'application/pdf');
        await saveHistory(req.user._id, 'url-to-pdf', filename, fileKey, sourceUrl);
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