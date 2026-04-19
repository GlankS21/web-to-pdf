import { PDFDocument, PDFRawStream, PDFName, PDFArray, PDFRef } from 'pdf-lib';

const PAPER_PT = {
  A4:     { w: 595.28,  h: 841.89  },
  A3:     { w: 841.89,  h: 1190.55 },
  Letter: { w: 612,     h: 792     },
  Legal:  { w: 612,     h: 1008    },
};
const MM_TO_PT = 2.8346;
const PT_TO_PX = 96 / 72;

export const calcRawPageSize = ({ format = 'A4', landscape = false, marginTop = '20mm', marginBottom = '20mm', marginLeft = '10mm', marginRight = '10mm' } = {}) => {
  const paper = PAPER_PT[format] ?? PAPER_PT.A4;
  const pageW = landscape ? paper.h : paper.w;
  const pageH = landscape ? paper.w : paper.h;

  const mTop    = parseFloat(marginTop)    * MM_TO_PT;
  const mBottom = parseFloat(marginBottom) * MM_TO_PT;
  const mLeft   = parseFloat(marginLeft)   * MM_TO_PT;
  const mRight  = parseFloat(marginRight)  * MM_TO_PT;

  const availW = pageW - mLeft - mRight;
  const availH = pageH - mTop - mBottom;

  const srcW_pt = 480 / PT_TO_PX;
  const srcH_pt = availH * srcW_pt / availW;

  return { w: 480, h: Math.round(srcH_pt * PT_TO_PX) };
};

export const embedWithMargins = async (sourcePdfBuffer, { format = 'A4', landscape = false, marginTop = '20mm', marginBottom = '20mm', marginLeft = '10mm', marginRight = '10mm' } = {}) => {
  const paper = PAPER_PT[format] ?? PAPER_PT.A4;
  const pageW = landscape ? paper.h : paper.w;
  const pageH = landscape ? paper.w : paper.h;

  const mTop    = parseFloat(marginTop)    * MM_TO_PT;
  const mBottom = parseFloat(marginBottom) * MM_TO_PT;
  const mLeft   = parseFloat(marginLeft)   * MM_TO_PT;
  const mRight  = parseFloat(marginRight)  * MM_TO_PT;

  const availW = pageW - mLeft - mRight;
  const availH = pageH - mTop - mBottom;

  const sourceDoc = await PDFDocument.load(sourcePdfBuffer, { ignoreEncryption: true });
  const targetDoc = await PDFDocument.create();

  for (const sourcePage of sourceDoc.getPages()) {
    const { width: srcW, height: srcH } = sourcePage.getSize();
    const scale = Math.min(availW / srcW, availH / srcH);
    const [embedded] = await targetDoc.embedPages([sourcePage]);
    const newPage = targetDoc.addPage([pageW, pageH]);
    newPage.drawPage(embedded, {
      x: mLeft,
      y: pageH - mTop - srcH * scale,
      width: srcW * scale,
      height: srcH * scale,
    });
  }

  return Buffer.from(await targetDoc.save());
};

export const removeBlankPages = async (pdfBuffer) => {
  const doc = await PDFDocument.load(pdfBuffer, { ignoreEncryption: true });
  const pages = doc.getPages();
  const blankIndices = [];

  for (let i = 0; i < pages.length; i++) {
    try {
      const contentsEntry = pages[i].node.get(PDFName.of('Contents'));
      if (!contentsEntry) { blankIndices.push(i); continue; }

      const streamRefs = [];
      if (contentsEntry instanceof PDFRef) streamRefs.push(contentsEntry);
      else if (contentsEntry instanceof PDFArray) {
        for (const item of contentsEntry.array) {
          if (item instanceof PDFRef) streamRefs.push(item);
        }
      }

      let totalSize = 0;
      for (const ref of streamRefs) {
        const obj = doc.context.lookup(ref);
        if (obj instanceof PDFRawStream) totalSize += obj.contents.length;
      }
      if (totalSize < 300) blankIndices.push(i);
    } catch {}
  }

  if (blankIndices.length === 0 || blankIndices.length === pages.length) return pdfBuffer;
  for (let i = blankIndices.length - 1; i >= 0; i--) doc.removePage(blankIndices[i]);
  return Buffer.from(await doc.save());
};

export const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

export const MOBILE_VP = 480;
export const MOBILE_H  = 844;
export const MM_TO_PX  = 3.7795;

export const PAPER_W = { A4: 794, A3: 1123, Letter: 816, Legal: 816 };
export const PAPER_H = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 };

export const applyBlockedSelectors = async (page, selectors) => {
  if (!selectors?.length) return;
  await page.evaluate(sels => {
    sels.forEach(sel => document.querySelectorAll(sel).forEach(el =>
      el.style.setProperty('display', 'none', 'important')));
  }, selectors);
  await new Promise(r => setTimeout(r, 500));
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  await new Promise(r => setTimeout(r, 800));
};

export const BASE_PDF_CSS = `
  html, body {
    background: #ffffff !important;
    background-color: #ffffff !important;
    background-image: none !important;
    margin-top: 0 !important;
    padding-top: 0 !important;
  }
  body > *:first-of-type, body > *:first-of-type * {
    margin-top: 0 !important;
    padding-top: 0 !important;
    page-break-before: auto !important;
  }
  *, *::before, *::after {
    transition: none !important;
    animation: none !important;
  }
`;

const CHROME_PATTERN = /\b(nav(bar|igation)?|sticky|fixed[-_]?(top|bottom|header|footer|nav)|site[-_]?header|top[-_]?bar|topbar|back[-_]?to[-_]?top|scroll[-_]?(top|up)|chat[-_]?(widget|button|bubble|launcher|icon)|intercom|drift[-_]|crisp|hubspot|zendesk|live[-_]?chat|messenger[-_]?icon|cookie[-_]?(bar|banner|consent|notice)|gdpr|ccpa|consent[-_]?bar|promo[-_]?(bar|banner)|announcement[-_]?bar|floating[-_]?(btn|button|cta)|social[-_]?(share|float))\b/i;

export const injectPdfStyles = async (page) => {
  await page.addStyleTag({
    content: BASE_PDF_CSS + `[data-pdf-hidden="true"] { display: none !important; }`,
  });

  await page.evaluate((chromePatternSrc) => {
    const hide = (el) => el.style.setProperty('display', 'none', 'important');
    const CHROME_RE = new RegExp(chromePatternSrc, 'i');

    document.querySelectorAll('*').forEach((el) => {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return;
      if (s.position !== 'fixed' && s.position !== 'sticky') return;

      const tag  = el.tagName.toLowerCase();
      const cls  = typeof el.className === 'string' ? el.className : '';
      const id   = el.id || '';
      const label = [tag, cls, id, el.getAttribute('role') || '', el.getAttribute('aria-label') || ''].join(' ');

      if (CHROME_RE.test(label)) { hide(el); return; }

      if (s.position === 'fixed') {
        const z = parseInt(s.zIndex) || 0;
        const r = el.getBoundingClientRect();
        if (z > 999 || (r.width > window.innerWidth * 0.7 && r.height > 100)) hide(el);
      }
    });
  }, CHROME_PATTERN.source);
};

export const injectPdfPreset = async (page) => {
  await page.addStyleTag({ content: BASE_PDF_CSS });

  await page.evaluate((chromePatternSrc) => {
    const hide = (el) => el.style.setProperty('display', 'none', 'important');
    const CHROME_RE = new RegExp(chromePatternSrc, 'i');

    document.querySelectorAll('[aria-hidden="true"],[hidden]').forEach(hide);
    document.querySelectorAll('[style*="display: none"],[style*="display:none"]').forEach(hide);

    document.querySelectorAll('[aria-expanded="false"]').forEach((trigger) => {
      const id = trigger.getAttribute('aria-controls');
      if (id) {
        const panel = document.getElementById(id);
        if (panel) hide(panel);
      }
    });

    document.querySelectorAll('details[open]').forEach((el) => el.removeAttribute('open'));
    document.querySelectorAll('dialog').forEach((el) => { el.removeAttribute('open'); hide(el); });

    document.querySelectorAll('input[type="checkbox"]').forEach((cb) => { cb.checked = false; });
    document.querySelectorAll(
      'li > h2 ~ div, li > h3 ~ div, li > h4 ~ div, li > label ~ div'
    ).forEach(hide);

    document.querySelectorAll('nav, header, [class*="nav"], [class*="menu"], [class*="header"]').forEach((area) => {
      area.querySelectorAll('ul ul, li > ul, li > div').forEach((el) => {
        const s = window.getComputedStyle(el);
        if (s.visibility === 'hidden' || parseFloat(s.opacity) < 0.05 || s.display === 'none') hide(el);
      });
    });

    const SLIDER_SEL = '.swiper-wrapper, .slick-track, .glide__track, .splide__list, .keen-slider';
    document.querySelectorAll(SLIDER_SEL).forEach((wrapper) => {
      wrapper.style.setProperty('transform', 'none', 'important');
      if (wrapper.parentElement) wrapper.parentElement.style.setProperty('overflow', 'hidden', 'important');

      const active =
        wrapper.querySelector('.swiper-slide-active, .slick-active, .is-active, .glide__slide--active') ||
        Array.from(wrapper.children).find(
          (c) => !c.classList.contains('swiper-slide-duplicate') && !c.classList.contains('slick-cloned')
        );

      Array.from(wrapper.children).forEach((child) => {
        if (child === active) {
          child.style.setProperty('display', 'block', 'important');
          child.style.setProperty('width', '100%', 'important');
          child.style.setProperty('visibility', 'visible', 'important');
          child.style.setProperty('opacity', '1', 'important');
        } else {
          hide(child);
        }
      });
    });

    document.querySelectorAll('*').forEach((el) => {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return;
      if (s.position !== 'absolute' && s.position !== 'fixed') return;

      const role = (el.getAttribute('role') || '').toLowerCase();
      const cls  = (typeof el.className === 'string' ? el.className : '').toLowerCase();
      const id   = (el.id || '').toLowerCase();

      if (['tooltip', 'menu', 'listbox', 'combobox'].includes(role)) { hide(el); return; }
      if (/\b(dropdown-menu|submenu|sub-menu|flyout|mega-?menu|nav-?dropdown|nav-?flyout)\b/.test(cls + ' ' + id)) { hide(el); return; }

      if (s.position === 'fixed') {
        const label = [el.tagName.toLowerCase(), cls, id, el.getAttribute('role') || '', el.getAttribute('aria-label') || ''].join(' ');
        if (CHROME_RE.test(label)) { hide(el); return; }
        const z = parseInt(s.zIndex) || 0;
        const r = el.getBoundingClientRect();
        if (z > 999 || (r.width > window.innerWidth * 0.7 && r.height > 100)) hide(el);
      }
    });
  }, CHROME_PATTERN.source);

  await page.evaluate(() => {
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Step 1: unfurl full-page scroll containers
    // Reset elements whose transform pushes them significantly off-screen
    document.querySelectorAll('*').forEach(el => {
      const s = window.getComputedStyle(el);
      if (s.transform === 'none' || s.display === 'none') return;
      try {
        const m = new DOMMatrix(s.transform);
        if (Math.abs(m.m41) > vw * 0.4 || Math.abs(m.m42) > vh * 0.4) {
          el.style.setProperty('transform', 'none', 'important');
          el.style.setProperty('visibility', 'visible', 'important');
          el.style.setProperty('opacity', '1', 'important');
        }
      } catch {}
    });

    // Remove overflow:hidden from containers that wrap full-page sections
    document.querySelectorAll('*').forEach(el => {
      const s = window.getComputedStyle(el);
      if (s.overflow !== 'hidden' && s.overflowY !== 'hidden') return;
      // If it has children taller than itself (scroll container pattern)
      if (el.scrollHeight > el.clientHeight * 1.5 && el.clientHeight >= vh * 0.8) {
        el.style.setProperty('overflow', 'visible', 'important');
        el.style.setProperty('height', 'auto', 'important');
      }
    });

    // Step 2: collapse genuine full-height spacer sections
    // (skip elements with off-screen children — already handled above)
    document.querySelectorAll('section, article, div, main, header, footer, aside').forEach(el => {
      const s = window.getComputedStyle(el);
      if (s.display === 'none' || s.visibility === 'hidden') return;
      if (parseFloat(s.height) < vh * 0.75) return;
      // Skip if children significantly overflow (real content, not a spacer)
      if (el.scrollHeight > parseFloat(s.height) * 1.2) return;
      el.style.setProperty('height', 'auto', 'important');
      el.style.setProperty('min-height', '0', 'important');
    });
  });
};

export const waitForImages = (page, timeoutMs = 10_000) =>
  Promise.race([
    page.evaluate(() => Promise.all(
      [...document.querySelectorAll('img')].map(img =>
        img.complete ? null : new Promise(r => { img.onload = r; img.onerror = r; })
      ).filter(Boolean)
    )),
    new Promise(r => setTimeout(r, timeoutMs)),
  ]);

export const disableAnimationsOnNewDocument = async (page) => {
  await page.evaluateOnNewDocument(() => {
    document.addEventListener('DOMContentLoaded', () => {
      const s = document.createElement('style');
      s.id = '__pdf_no_anim';
      s.textContent = '*, *::before, *::after { transition-duration: 0.001ms !important; animation-duration: 0.001ms !important; animation-delay: 0s !important; }';
      document.head?.appendChild(s);
    });
  });
};

export const injectPageBreak = async (page) => {
  await page.addStyleTag({
    content: `
      div, section, article, aside, main, header, footer, nav,
      ul, ol, dl, table, tbody {
        page-break-inside: auto !important;
        break-inside: auto !important;
      }
      h1, h2, h3, h4, h5, h6 {
        page-break-after: avoid !important;
        break-after: avoid !important;
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      img, svg, canvas, video, figure, picture,
      tr, thead, caption, blockquote {
        page-break-inside: avoid !important;
        break-inside: avoid !important;
      }
      p, li, dd, dt {
        orphans: 3 !important;
        widows: 3 !important;
      }
      img, svg, canvas, video, iframe, object, embed {
        max-width: 100% !important;
        height: auto !important;
      }
      pre, code {
        white-space: pre-wrap !important;
        word-wrap: break-word !important;
      }
    `,
  });
};
