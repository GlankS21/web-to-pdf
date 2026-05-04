import fs from 'fs';
import path from 'path';
import { launchBrowser, createPage, capturePageHtml, MAX_CONCURRENT_BROWSERS } from '../libs/puppeteerUtils.js';
import { createFilename, saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, evictPageCacheIfNeeded, resolveBlockedSelectors, saveSelectors, getSavedSelectors, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, prepareLivePageForPdf, mutateLivePageForPdf, renderPdfFromLivePage } from '../libs/pdfUtils.js';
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
    await evictPageCacheIfNeeded(MAX_CONCURRENT_BROWSERS);
    log('[browser] launching...');
    browser = await launchBrowser();
    const page = await createPage(browser, { viewport: { width: vpW, height: MOBILE_H } });
    const html = await capturePageHtml(page, validatedUrl.value, { log });
    const previewId = setPreview(html);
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

// ========== Lấy HTML preview ==========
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

// ========== Gợi ý selectors và header/footer ==========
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

// ========== Chuyển đổi preview sang PDF ==========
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
    await mutateLivePageForPdf(livePage, sourceUrl);
    const pdfBuffer = await renderPdfFromLivePage(livePage, { options: renderOptions, hfConfig });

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