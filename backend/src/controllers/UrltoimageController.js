import fs from 'fs';
import path from 'path';
import { withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { MOBILE_UA, MOBILE_VP, disableAnimationsOnNewDocument } from '../libs/pdfUtils.js';
import { getPageCache, getPreviewHtml } from '../libs/convertmemory.js';

const MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

const sanitizeSnapshotHtml = (raw = '') =>
  raw
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*["'][^"']*["']/gi, '');

const hideDynamicOverlays = async (page) => {
  await page.evaluate(() => {
    const hide = (el) => {
      if (!el || !el.style) return;
      el.style.setProperty('display', 'none', 'important');
      el.style.setProperty('visibility', 'hidden', 'important');
      el.style.setProperty('opacity', '0', 'important');
      el.setAttribute('aria-hidden', 'true');
    };

    const adLike = /(ad|ads|banner|popup|modal|promo|subscribe|cookie|consent|chat|intercom|widget)/i;

    document.querySelectorAll('dialog,[role="dialog"],[aria-modal="true"]').forEach(hide);

    document.querySelectorAll('iframe').forEach((el) => {
      const token = [el.id || '', el.className || '', el.getAttribute('title') || '', el.getAttribute('src') || ''].join(' ');
      if (adLike.test(token)) hide(el);
    });

    document.querySelectorAll('*').forEach((el) => {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return;
      if (s.position !== 'fixed' && s.position !== 'sticky') return;

      const rect = el.getBoundingClientRect();
      const coversLargeArea = rect.width >= window.innerWidth * 0.45 && rect.height >= window.innerHeight * 0.2;
      const highZ = (parseInt(s.zIndex, 10) || 0) >= 1000;
      const token = [el.tagName.toLowerCase(), el.id || '', typeof el.className === 'string' ? el.className : '', el.getAttribute('aria-label') || ''].join(' ');

      if (coversLargeArea || highZ || adLike.test(token)) hide(el);
    });
  });

  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
};

export const urlToImage = async (req, res) => {
  const { url, html, previewId, options = {}, blockedSelectors = [] } = req.body;
  if (!url && !html) return res.status(400).json({ message: 'url or html is required' });

  const format   = options.format   || 'png';
  const mobile   = options.mobile ?? false;
  const width    = mobile ? MOBILE_VP : (options.width  || 1600);
  const height   = mobile ? 844       : (options.height || 900);
  const fullPage = options.fullPage ?? true;
  const quality  = options.quality  || 90;

  try {
    const hostname = html ? 'html-export' : new URL(url).hostname.replace(/^www\./, '').split('.')[0];
    const filename = options.filename || `${hostname}-${Date.now()}.${format}`;

    const screenshotFromPage = async (page) => {
      await hideDynamicOverlays(page);

      if (blockedSelectors.length > 0) {
        await page.evaluate((selectors) => {
          selectors.forEach((sel) => {
            document.querySelectorAll(sel).forEach((el) =>
              el.style.setProperty('display', 'none', 'important'));
          });
        }, blockedSelectors);
        await new Promise((r) => setTimeout(r, 300));
      }
      return page.screenshot({
        type: format,
        fullPage,
        ...(format !== 'png' ? { quality } : {}),
      });
    };

    const previewSnapshot = !html && previewId ? getPreviewHtml(previewId) : null;
    const htmlSnapshot = html || previewSnapshot;

    // Prefer static HTML snapshot for deterministic screenshot (avoids late popups/ads from live JS).
    const cached = previewId ? getPageCache(previewId) : null;
    const imageBuffer = htmlSnapshot
      ? await (async () => {
          const safeHtml = sanitizeSnapshotHtml(htmlSnapshot);
          return withBrowser(async (_browser, page) => {
            await page.setViewport({ width, height });
            await page.emulateMediaType('screen');
            await page.setContent(safeHtml, { waitUntil: 'domcontentloaded', timeout: 60_000 });
            return screenshotFromPage(page);
          }, { viewport: { width, height } });
        })()
      : cached?.page
      ? await (async () => {
          const page = cached.page;
          await page.setViewport({ width, height });
          await page.emulateMediaType('screen');
          return screenshotFromPage(page);
        })()
      : await withBrowser(async (_browser, page) => {
      if (mobile) await page.setUserAgent(MOBILE_UA);

      if (html) {
        await page.emulateMediaType('screen');
        await page.setContent(html, { waitUntil: 'networkidle2', timeout: 60_000 });
      } else {
        await disableAnimationsOnNewDocument(page);
        await page.setExtraHTTPHeaders({
          'Accept-Language': 'en-US,en;q=0.9',
          Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        });
        await gotoPage(page, url);
      }

      return screenshotFromPage(page);
    }, { viewport: { width, height } });

    if (req.user?._id) {
      const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.${format}`);
      await fs.promises.writeFile(filePath, imageBuffer);
      await saveHistory(req.user._id, 'url-to-image', filename, filePath, url);
    }

    res.setHeader('Content-Type', MIME[format]);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(imageBuffer);
  } catch (error) {
    console.error('[urlToImage] error:', error.message);
    res.status(500).json({ message: 'Screenshot failed' });
  }
};
