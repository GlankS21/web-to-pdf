import fs from 'fs';
import path from 'path';
import { PDFDocument, pushGraphicsState, popGraphicsState, moveTo, lineTo, closePath, clip, endPath } from 'pdf-lib';
import { launchBrowser, createPage, withBrowser, gotoPage } from '../libs/puppeteerUtils.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { createFilename, saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { toUrlPattern, setPreview, getPreviewHtml, setPageCache, getPageCache, removePageCache, saveSelectors, getSavedSelectors, saveHeaderFooter, getSavedHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_H, MM_TO_PX, PAPER_W, PAPER_H, BASE_PDF_CSS, disableAnimationsOnNewDocument, injectPageBreak, injectPdfPreset, removeBlankPages, applyBlockedSelectors, waitForImages } from '../libs/pdfUtils.js';

const MM_TO_PT = 2.8346;
const PAPER_PT = {
  A4: { w: 595.28, h: 841.89 },
  A3: { w: 841.89, h: 1190.55 },
  Letter: { w: 612, h: 792 },
  Legal: { w: 612, h: 1008 },
};

const renderScreenshotPdf = async (pngBuffer, { format, landscape, mTop, mRight, mBottom, mLeft }) => {
  const paper = PAPER_PT[format] ?? PAPER_PT.A4;
  const pageW = landscape ? paper.h : paper.w;
  const pageH = landscape ? paper.w : paper.h;
  const marginTopPt = parseFloat(mTop) * MM_TO_PT;
  const marginRightPt = parseFloat(mRight) * MM_TO_PT;
  const marginBottomPt = parseFloat(mBottom) * MM_TO_PT;
  const marginLeftPt = parseFloat(mLeft) * MM_TO_PT;
  const availW = pageW - marginLeftPt - marginRightPt;
  const availH = pageH - marginTopPt - marginBottomPt;

  const doc = await PDFDocument.create();
  const img = await doc.embedPng(pngBuffer);
  const scaledH = img.height * (availW / img.width);
  const pageCount = Math.max(1, Math.ceil(scaledH / availH));
  const baseY = pageH - marginTopPt - scaledH;

  for (let i = 0; i < pageCount; i++) {
    const p = doc.addPage([pageW, pageH]);
    // Clip to the printable area so the image never bleeds into margins of adjacent pages
    p.pushOperators(
      pushGraphicsState(),
      moveTo(marginLeftPt, marginBottomPt),
      lineTo(marginLeftPt + availW, marginBottomPt),
      lineTo(marginLeftPt + availW, marginBottomPt + availH),
      lineTo(marginLeftPt, marginBottomPt + availH),
      closePath(),
      clip(),
      endPath(),
    );
    p.drawImage(img, {
      x: marginLeftPt,
      y: baseY + i * availH,
      width: availW,
      height: scaledH,
    });
    p.pushOperators(popGraphicsState());
  }

  return Buffer.from(await doc.save());
};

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

    // Un-lazy common image patterns before scrolling
    document.querySelectorAll('img').forEach((img) => {
      try { img.setAttribute('loading', 'eager'); } catch {}
      const dataSrc = pick(img, ['data-src', 'data-lazy-src', 'data-original', 'data-url', 'data-img']);
      const dataSrcset = pick(img, ['data-srcset', 'data-lazy-srcset']);
      if ((!img.getAttribute('src') || img.getAttribute('src') === 'about:blank') && dataSrc) img.setAttribute('src', dataSrc);
      if ((!img.getAttribute('srcset') || img.getAttribute('srcset') === 'about:blank') && dataSrcset) img.setAttribute('srcset', dataSrcset);
    });

    // Trigger intersection observers / viewport-dependent lazy loading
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
    // Return to top so preview starts from first screen
    window.scrollTo(0, 0);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  });

  await Promise.race([
    page.evaluate(() => Promise.all(
      [...document.querySelectorAll('img')].map(img =>
        img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r; })
      ).filter(Boolean)
    )),
    new Promise(r => setTimeout(r, 6_000)),
  ]);

  // Wait for web fonts to finish loading before inlining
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
  if (!url) return res.status(400).json({ error: 'URL is required' });
  if (!viewportWidth || !Number.isFinite(+viewportWidth)) return res.status(400).json({ error: 'viewportWidth is required' });

  ensureSessionId(req, res);
  const { send, log } = setupSSE(res);

  const vpW = Math.round(+viewportWidth);
  let browser;
  try {
    log(`[preview] ${url}`);
    browser = await launchBrowser();
    const page = await createPage(browser, { viewport: { width: vpW, height: MOBILE_H } });

    const html = await capturePageHtml(page, url, { log, vpWidth: vpW });
    const previewId = setPreview(html);

    setPageCache(previewId, browser, page, url, vpW);

    log(`[preview] cached -> ${previewId}`);
    send('done', { previewId });
    res.end();
  } catch (error) {
    console.error('[preview] error:', error.message);
    if (browser) browser.close().catch(() => {});
    send('error', { message: error.message });
    res.end();
  }
};

export const getPreview = (req, res) => {
  const html = getPreviewHtml(req.params.id);
  if (!html) return res.status(404).send('Preview not found or expired');
  
  // Remove all scripts to prevent interference with block mode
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
  if (!url) return res.status(400).json({ error: 'URL is required' });

  const sessionId = ensureSessionId(req, res);
  const filename = options.filename || createFilename(url);
  const savedHf = getSavedHeaderFooter(sessionId, url);
  const hfConfig = headerFooter ?? savedHf;
  if (hfConfig) saveHeaderFooter(sessionId, url, hfConfig);

  console.log(`[urlToPdf] ${url}`);

  try {
    const pdfBuffer = await withBrowser(async (_browser, page) => {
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

      const format = options.format || 'A4';
      const landscape = options.landscape || false;
      const paperW = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
      const viewportW = Math.max(paperW, 1200);

      await page.setViewport({ width: viewportW, height: 900 });
      await page.emulateMediaType('screen');
      await gotoPage(page, url);
      await applyBlockedSelectors(page, blockedSelectors);
      await injectPdfPreset(page);
      if (options.pageBreak) await injectPageBreak(page);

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
      });
      return options.pageBreak ? removeBlankPages(raw) : raw;
    });

    if (sessionId) saveSelectors(sessionId, url, blockedSelectors);

    if (req.user?._id) {
      const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.pdf`);
      await fs.promises.writeFile(filePath, pdfBuffer);
      await saveHistory(req.user._id, 'url-to-pdf', filename, filePath, url);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('[urlToPdf] error:', error.message);
    res.status(500).json({ error: 'Conversion failed', message: error.message });
  }
};

export const convertPreview = async (req, res) => {
  const { previewId, previewHtml, options = {}, blockedSelectors = [], headerFooter } = req.body;
  if (!previewId) return res.status(400).json({ error: 'previewId is required' });

  const cached = getPageCache(previewId);
  if (!cached) return res.status(410).json({ error: 'Preview expired, please reload preview' });

  const { page, url: sourceUrl, vpW: originalVpW } = cached;
  const sessionId = ensureSessionId(req, res);
  const filename  = options.filename || createFilename(sourceUrl || 'document');

  const format    = options.format    || 'A4';
  const landscape = options.landscape || false;
  const mTop      = options.marginTop    || '20mm';
  const mBottom   = options.marginBottom || '20mm';
  const mLeft     = options.marginLeft   || '10mm';
  const mRight    = options.marginRight  || '10mm';
  
  // Recalculate printable width based on current options (user might have changed margins)
  const paperW    = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
  const printableW = Math.round(paperW - parseFloat(mLeft) * MM_TO_PX - parseFloat(mRight) * MM_TO_PX);

  const storedPreviewHtml = previewHtml || getPreviewHtml(previewId);
  if (!storedPreviewHtml) return res.status(410).json({ error: 'Preview expired, please reload preview' });
  const renderViewportW = Number.isFinite(+originalVpW) ? Math.round(+originalVpW) : printableW;

  console.log(`[convertPreview] format=${format} landscape=${landscape} originalVpW=${originalVpW} newPrintableW=${printableW}`);

  try {
    const withTimeout = async (promise, ms, label) => {
      let timer;
      try {
        return await Promise.race([
          promise,
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error(`${label} timeout after ${ms}ms`)), ms);
          }),
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    };

    const settlePage = async (pdfPage) => {
      // Let microtasks/layout settle a bit
      try { await pdfPage.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); } catch {}
      try { await pdfPage.waitForNetworkIdle({ idleTime: 400, timeout: 4_000 }); } catch {}
      try {
        await pdfPage.evaluate(() =>
          Promise.race([
            (document.fonts?.ready ?? Promise.resolve()),
            new Promise(r => setTimeout(r, 1_000)),
          ])
        );
      } catch {}
      try { await pdfPage.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); } catch {}
    };

    const renderPageToPdf = async (pdfPage, { minimal = false } = {}) => {
      await pdfPage.setViewport({ width: renderViewportW, height: MOBILE_H });
      await pdfPage.emulateMediaType('screen');
      await pdfPage.addStyleTag({
        // When we render from iframe snapshot, avoid BASE_PDF_CSS because it can
        // change layout vs what user sees in the iframe.
        content: (minimal ? '' : BASE_PDF_CSS) + `
          *, *::before, *::after {
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
        `,
      });

      if (blockedSelectors.length > 0) {
        await applyBlockedSelectors(pdfPage, blockedSelectors);
      }

      if (options.pageBreak) await injectPageBreak(pdfPage);

      await settlePage(pdfPage);
      return pdfPage.pdf({
        format, landscape,
        margin: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
        displayHeaderFooter: !!options.displayHeaderFooter,
        headerTemplate: buildHeaderTemplate(headerFooter),
        footerTemplate: buildFooterTemplate(headerFooter),
        printBackground: true,
        scale: 1,
        preferCSSPageSize: false,
      });
    };

    let raw;
    try {
      console.log('[convertPreview] snapshot render start');
      raw = await withBrowser(async (_browser, pdfPage) => {
        await pdfPage.setJavaScriptEnabled(false);

        const ensuredBaseHtml = (() => {
          if (!sourceUrl) return storedPreviewHtml;
          if (/<base\b[^>]*href=/i.test(storedPreviewHtml)) return storedPreviewHtml;
          return storedPreviewHtml.replace(/<head(\b[^>]*)>/i, (m) => `${m}\n<base href="${sourceUrl}">`);
        })();

        const sanitizedPreviewHtml = ensuredBaseHtml
          .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
          .replace(/<style[^>]*id=(['"])__block_mode_styles\1[^>]*>[\s\S]*?<\/style>/gi, '')
          .replace(/\siframe-hover-highlight\b/g, '');

        console.log('[convertPreview] setContent start');
        await withTimeout(
          pdfPage.setContent(sanitizedPreviewHtml, { waitUntil: 'domcontentloaded', timeout: 20_000 }),
          25_000,
          'setContent',
        );
        console.log('[convertPreview] setContent done');
        await pdfPage.evaluate((vpWidth) => {
          let vp = document.querySelector('meta[name="viewport"]');
          if (!vp) {
            vp = document.createElement('meta');
            vp.setAttribute('name', 'viewport');
            document.head?.insertBefore(vp, document.head.firstChild);
          }
          vp.setAttribute('content', `width=${vpWidth}, initial-scale=1`);
        }, renderViewportW);

        try {
          await pdfPage.evaluate(() => {
            const pick = (el, names) => {
              for (const n of names) {
                const v = el.getAttribute(n);
                if (v && v.trim()) return v.trim();
              }
              return '';
            };
            document.querySelectorAll('img').forEach((img) => {
              try { img.setAttribute('loading', 'eager'); } catch {}
              const dataSrc = pick(img, ['data-src', 'data-lazy-src', 'data-original', 'data-url', 'data-img']);
              const dataSrcset = pick(img, ['data-srcset', 'data-lazy-srcset']);
              if ((!img.getAttribute('src') || img.getAttribute('src') === 'about:blank') && dataSrc) img.setAttribute('src', dataSrc);
              if ((!img.getAttribute('srcset') || img.getAttribute('srcset') === 'about:blank') && dataSrcset) img.setAttribute('srcset', dataSrcset);
            });
          });
        } catch {}

        await pdfPage.addStyleTag({ content: BASE_PDF_CSS }).catch(() => {});
        await withTimeout(waitForImages(pdfPage, 8_000), 10_000, 'waitForImages');
        if (options.displayHeaderFooter) {
          console.log('[convertPreview] snapshot pdf start');
          return withTimeout(renderPageToPdf(pdfPage), 35_000, 'snapshot.pdf');
        }

        console.log('[convertPreview] snapshot screenshot start');
        const shot = await withTimeout(
          pdfPage.screenshot({ type: 'png', fullPage: true, captureBeyondViewport: true }),
          30_000,
          'snapshot.screenshot',
        );
        const out = await withTimeout(
          renderScreenshotPdf(shot, { format, landscape, mTop, mRight, mBottom, mLeft }),
          15_000,
          'snapshot.pack-pdf',
        );
        console.log('[convertPreview] snapshot screenshot done');
        return out;
      }, { viewport: { width: renderViewportW, height: MOBILE_H } });
      console.log('[convertPreview] snapshot render done');
    } catch (snapshotErr) {
      console.warn('[convertPreview] snapshot render failed, fallback to cached page:', snapshotErr?.message || snapshotErr);
      console.log('[convertPreview] cached-page screenshot start');
      await page.setOfflineMode(true).catch(() => {});
      await page.setViewport({ width: renderViewportW, height: MOBILE_H });
      await page.emulateMediaType('screen');
      await page.addStyleTag({ content: BASE_PDF_CSS }).catch(() => {});
      if (blockedSelectors.length > 0) await applyBlockedSelectors(page, blockedSelectors);

      if (options.displayHeaderFooter) {
        console.log('[convertPreview] using page.pdf() for header/footer support');
        if (options.pageBreak) await injectPageBreak(page);
        await settlePage(page);
        raw = await withTimeout(
          page.pdf({
            format, landscape,
            margin: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
            displayHeaderFooter: true,
            headerTemplate: buildHeaderTemplate(headerFooter),
            footerTemplate: buildFooterTemplate(headerFooter),
            printBackground: true,
            scale: 1,
            preferCSSPageSize: false,
          }),
          35_000,
          'cached-page.pdf',
        );
      } else {
        const shot = await withTimeout(
          page.screenshot({ type: 'png', fullPage: true, captureBeyondViewport: true }),
          30_000,
          'cached-page.screenshot',
        );
        raw = await withTimeout(
          renderScreenshotPdf(shot, { format, landscape, mTop, mRight, mBottom, mLeft }),
          15_000,
          'cached-page.pack-pdf',
        );
      }
      console.log('[convertPreview] cached-page done');
    }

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
    res.status(500).json({ error: 'Conversion failed', message: error.message });
  }
};
