import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { MOBILE_UA, MOBILE_VP, disableAnimationsOnNewDocument } from '../libs/pdfUtils.js';
import { getPageCache, saveSelectors } from '../libs/convertmemory.js';

const MIME = { png: 'image/png', jpeg: 'image/jpeg', webp: 'image/webp' };

const ensureSessionId = (req, res) => {
  let sid = req.cookies?.sessionId;
  if (!sid) {
    sid = crypto.randomUUID();
    res.cookie('sessionId', sid, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 30,
      path: '/',
    });
  }
  return sid;
};

export const urlToImage = async (req, res) => {
  const { url, html, previewId, options = {}, blockedSelectors = [] } = req.body;
  if (!url && !html) return res.status(400).json({ message: 'url or html is required' });
  const sessionId = url ? ensureSessionId(req, res) : null;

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
      if (blockedSelectors.length > 0) {
        try {
          await page.evaluate((selectors) => {
            selectors.forEach((sel) => {
              try {
                document.querySelectorAll(sel).forEach((el) => {
                  el.style.setProperty('display', 'none', 'important');
                });
              } catch {
                // ignore invalid selectors
              }
            });
          }, blockedSelectors);
        } catch (e) {
          console.warn('[urlToImage] failed to apply blocked selectors:', e?.message || e);
        }
        await new Promise((r) => setTimeout(r, 300));
      }
      return page.screenshot({
        type: format,
        fullPage,
        ...(format !== 'png' ? { quality } : {}),
      });
    };

    // Fast path: capture from cached preview page (already loaded), avoid navigating again.
    const cached = previewId ? getPageCache(previewId) : null;
    const imageBuffer = cached?.page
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

    if (sessionId && url && blockedSelectors.length > 0) {
      saveSelectors(sessionId, url, blockedSelectors);
    }

    res.setHeader('Content-Type', MIME[format]);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(imageBuffer);
  } catch (error) {
    console.error('[urlToImage] error:', error.message);
    res.status(500).json({ message: 'Screenshot failed' });
  }
};
