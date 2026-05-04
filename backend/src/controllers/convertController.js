import fs from 'fs';
import path from 'path';
import { PDFDocument } from 'pdf-lib';
import { launchBrowser, createPage, capturePageHtml, withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { createFilename, saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, resolveBlockedSelectors, saveSelectors, saveHeaderFooter, getSavedSelectors, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, prepareLivePageForPdf, mutateLivePageForPdf } from '../libs/pdfUtils.js';
import { toApiErrorPayload, classifyConvertError, validateHttpUrl } from '../libs/convertUtils.js';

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

const MM_TO_PT = 72 / 25.4;
const PT_PAGE_SIZES = {
  A4: { width: 595.28, height: 841.89 },
  A3: { width: 841.89, height: 1190.55 },
  Letter: { width: 612, height: 792 },
  Legal: { width: 612, height: 1008 },
};

const parseMm = (value, fallbackMm) => {
  const n = parseFloat(String(value ?? ''));
  return Number.isFinite(n) ? n : fallbackMm;
};

const resolveSnapshotPageMetrics = (options = {}) => {
  const base = PT_PAGE_SIZES[options.format] ?? PT_PAGE_SIZES.A4;
  const landscape = !!options.landscape;
  const pageWidth = landscape ? base.height : base.width;
  const pageHeight = landscape ? base.width : base.height;

  const marginTop = parseMm(options.marginTop, 20) * MM_TO_PT;
  const marginRight = parseMm(options.marginRight, 10) * MM_TO_PT;
  const marginBottom = parseMm(options.marginBottom, 20) * MM_TO_PT;
  const marginLeft = parseMm(options.marginLeft, 10) * MM_TO_PT;

  const contentWidth = Math.max(1, pageWidth - marginLeft - marginRight);
  const contentHeight = Math.max(1, pageHeight - marginTop - marginBottom);

  return { pageWidth, pageHeight, marginTop, marginBottom, marginLeft, contentWidth, contentHeight };
};

const renderSnapshotPdfFromPage = async (page, options = {}, viewportWidth) => {
  const doc = await PDFDocument.create();
  const metrics = resolveSnapshotPageMetrics(options);
  const targetWidthPx = Math.max(1, Math.round(Number(viewportWidth) || 1600));
  const sliceHeightPx = Math.max(1, Math.floor((metrics.contentHeight * targetWidthPx) / metrics.contentWidth));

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

  const safeTotalHeightPx = Math.max(1, Math.ceil(totalHeightPx));

  for (let y = 0; y < safeTotalHeightPx; y += sliceHeightPx) {
    const clipHeightPx = Math.min(sliceHeightPx, safeTotalHeightPx - y);
    const slicePng = await page.screenshot({
      type: 'png',
      captureBeyondViewport: true,
      clip: {
        x: 0,
        y,
        width: targetWidthPx,
        height: clipHeightPx,
      },
    });

    const embedded = await doc.embedPng(slicePng);
    const drawWidth = metrics.contentWidth;
    const drawHeight = (clipHeightPx / targetWidthPx) * drawWidth;

    const pdfPage = doc.addPage([metrics.pageWidth, metrics.pageHeight]);
    pdfPage.drawImage(embedded, {
      x: metrics.marginLeft,
      y: metrics.pageHeight - metrics.marginTop - drawHeight,
      width: drawWidth,
      height: drawHeight,
    });
  }

  return Buffer.from(await doc.save());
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
    log('[browser] launching...');
    browser = await launchBrowser();
    const page = await createPage(browser, { viewport: { width: vpW, height: MOBILE_H } });
    const html = await capturePageHtml(page, validatedUrl.value, { log });
    const previewId = setPreview(html);
    // Preview is only for selector picking. Keep metadata, not a live browser/page.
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

// ========== Lấy HTML preview ==========
export const getPreview = (req, res) => {
  const html = getPreviewHtml(req.params.id);
  if (!html) return res.status(404).send('Preview not found or expired');
  const cleanHtml = sanitizePreviewHtml(html);
  
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.send(cleanHtml);
};

// ========== Gợi ý selectors và header/footer ==========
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

// ========== Chuyển đổi preview sang PDF ==========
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

    // Preview is only for selecting elements to hide.
    // By default, render from cached preview HTML to keep output visually aligned
    // with the on-screen preview. Fallback to live navigation when preview HTML
    // is missing/expired or explicitly disabled by options.usePreviewHtml = false.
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
        skipAutoScroll: !!cachedPreviewHtml,
        staticPreviewMode: !!cachedPreviewHtml,
      });
      await mutateLivePageForPdf(page, sourceUrl);
      return renderSnapshotPdfFromPage(page, renderOptions, resolvedViewportWidth);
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