import { waitMs, autoScroll, waitForImages } from './puppeteerUtils.js';

// Used by htmltopdfController
export const MOBILE_H = 844;
export const MM_TO_PX = 3.7795;
export const PAPER_W  = { A4: 794, A3: 1123, Letter: 816, Legal: 816 };
export const PAPER_H  = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 };

export const resolveViewport = (options = {}) => {
  const w = Number.isFinite(Number(options.viewportWidth)) && Number(options.viewportWidth) > 0
    ? Math.round(Number(options.viewportWidth)) : 1600;
  const h = Number.isFinite(Number(options.viewportHeight)) && Number(options.viewportHeight) > 0
    ? Math.round(Number(options.viewportHeight)) : MOBILE_H;
  return { width: w, height: h, deviceScaleFactor: 1, isMobile: false, hasTouch: false, isLandscape: false };
};

export const prepareLivePageForPdf = async (page, {
  options = {},
  blockedSelectors = [],
  skipAutoScroll = false,
  staticPreviewMode = false,
} = {}) => {
  const vp  = resolveViewport(options);
  const cur = page.viewport?.();
  if (!cur || cur.width !== vp.width || cur.height !== vp.height) await page.setViewport(vp);

  await page.emulateMediaType('screen');
  if (!skipAutoScroll && !staticPreviewMode) await autoScroll(page);

  if (!staticPreviewMode) {
    await page.evaluate(() => {
      // Force lazy <img>
      const LAZY = ['data-src', 'data-lazy-src', 'data-original', 'data-url', 'data-lazysrc'];
      document.querySelectorAll('img').forEach((img) => {
        if (img.complete && img.naturalWidth > 0) return;
        for (const a of LAZY) {
          const v = img.getAttribute(a);
          if (v && v !== img.src) { img.src = v; break; }
        }
      });
      // Force lazy CSS background-image (Tilda data-original, data-bg, etc.)
      document.querySelectorAll('[data-original],[data-bg],[data-background-image],[data-img-src]').forEach((el) => {
        if (!(el instanceof HTMLElement)) return;
        const url = el.dataset.original || el.dataset.bg
          || el.getAttribute('data-background-image') || el.getAttribute('data-img-src');
        if (url && window.getComputedStyle(el).backgroundImage === 'none')
          el.style.backgroundImage = `url("${url}")`;
      });
      window.dispatchEvent(new Event('scroll'));
      try { window.t_lazyload_update?.(); } catch {}
    }).catch(() => {});
  }

  await waitForImages(page);
  if (!staticPreviewMode) await waitMs(1500); // background-image fetches need extra time

  await page.addStyleTag({
    content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }',
  }).catch(() => {});

  if (blockedSelectors.length > 0) {
    await page.evaluate((sels) => {
      sels.forEach((sel) => {
        try {
          document.querySelectorAll(sel).forEach((el) => {
            if (el instanceof HTMLElement) el.style.setProperty('display', 'none', 'important');
          });
        } catch {}
      });
    }, blockedSelectors);
  }

  // Hide font specimen elements injected by Tilda/CMSes for font preloading.
  // These contain repeated "mmMwWLliI0fiflO&1" / "word word word" strings and
  // are normally invisible to users but get captured in screenshots because they
  // extend the page's scrollHeight.
  await page.evaluate(() => {
    const FONT_SPECIMEN_RE = /^[\s\nmMwWLliI0fiflO&1]{4,}$/;
    const WORD_REPEAT_RE   = /^(\bword\b[\s]*){5,}$/i;
    const FONT_CHECKER_SELS = [
      '.t-fonts-checker', '#t-fonts-checker',
      '[class*="font-checker"]', '[class*="fontchecker"]',
      '[class*="fonts-checker"]', '[id*="font-checker"]',
      '[id*="fonts-checker"]',
    ];

    // 1. Hide by known selectors
    FONT_CHECKER_SELS.forEach((sel) => {
      try {
        document.querySelectorAll(sel).forEach((el) => {
          if (el instanceof HTMLElement) el.style.setProperty('display', 'none', 'important');
        });
      } catch {}
    });

    // 2. Hide by text content pattern (walk top-level body children only to avoid deep scan)
    const hideIfSpecimen = (el) => {
      if (!(el instanceof HTMLElement)) return;
      const text = el.innerText?.trim() ?? '';
      if (
        (FONT_SPECIMEN_RE.test(text) || WORD_REPEAT_RE.test(text)) &&
        text.length > 10
      ) {
        el.style.setProperty('display', 'none', 'important');
      }
    };
    document.body?.childNodes?.forEach?.((node) => hideIfSpecimen(node));
  }).catch(() => {});
};

// mutateLivePageForPdf -- inject base URL so relative assets resolve correctly
export const mutateLivePageForPdf = async (page, sourceUrl) => {
  const baseUrl = sourceUrl || page.url() || 'about:blank';
  await page.evaluate((baseUrl) => {
    document.querySelectorAll('base').forEach((n) => n.remove());
    if (document.head) {
      const base = document.createElement('base');
      base.href = baseUrl;
      document.head.insertBefore(base, document.head.firstChild);
    }
  }, baseUrl).catch(() => {});
};
