import { buildHeaderTemplate, buildFooterTemplate } from './pdftemplates.js';
import { waitMs, autoScroll, waitForImages } from './puppeteerUtils.js';

export const MOBILE_H  = 844;
export const MM_TO_PX  = 3.7795;

export const PAPER_W = { A4: 794, A3: 1123, Letter: 816, Legal: 816 };
export const PAPER_H = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 };

// ========= ẩn các element được chọn ==========
export const applyBlockedSelectors = async (page, selectors) => {
  if (!selectors?.length) return;
  await page.evaluate((sels) => {
    const BLOCK_ROOT_HINT = /(cookie|consent|gdpr|popup|modal|dialog|overlay|banner|dropdown|menu|listbox|select|accordion|drawer|sheet|popover|tooltip|notice|alert|panel|submenu|portal)/i;
    const ROOT_ROLES = new Set(['dialog', 'alertdialog', 'menu', 'listbox', 'tooltip', 'navigation', 'combobox', 'tablist', 'tabpanel']);
    const GENERIC_TAGS = new Set(['html', 'body', 'main', 'article', 'section']);

    const findBlockRoot = (element) => {
      let fallback = null;
      for (let node = element; node && node !== document.body && node !== document.documentElement; node = node.parentElement) {
        const tag = node.tagName.toLowerCase();
        const role = (node.getAttribute('role') || '').toLowerCase();
        const clsId = `${typeof node.className === 'string' ? node.className : ''} ${node.id || ''}`.toLowerCase();
        const state = `${node.getAttribute('data-state') || ''} ${node.getAttribute('data-open') || ''} ${node.getAttribute('data-expanded') || ''}`.toLowerCase();
        const style = window.getComputedStyle(node);
        const zIndex = Number.parseInt(style.zIndex || '', 10);
        const rect = node.getBoundingClientRect();
        const isOverlayLike = ['fixed', 'absolute'].includes(style.position)
          && Number.isFinite(zIndex)
          && zIndex >= 10
          && rect.width > 80
          && rect.height > 20;
        const isStrongRoot = node.getAttribute('aria-modal') === 'true'
          || ROOT_ROLES.has(role)
          || BLOCK_ROOT_HINT.test(clsId)
          || BLOCK_ROOT_HINT.test(state)
          || ['dialog', 'details', 'summary', 'select'].includes(tag)
          || ((tag === 'ul' || tag === 'ol') && (role === 'menu' || role === 'listbox' || BLOCK_ROOT_HINT.test(clsId)))
          || (node.getAttribute('aria-expanded') === 'true' && node.childElementCount > 0)
          || isOverlayLike;

        if (isStrongRoot && !GENERIC_TAGS.has(tag)) return node;
        if (!fallback && ['li', 'details', 'summary', 'option'].includes(tag)) fallback = node;
      }
      return fallback || element;
    };

    const collectControlledElements = (source) => {
      const result = new Set();
      const addMatches = (selector) => {
        if (!selector) return;
        try {
          document.querySelectorAll(selector).forEach((node) => {
            if (node instanceof HTMLElement) result.add(node);
          });
        } catch {}
      };
      const addIdRefs = (rawValue) => {
        rawValue
          .split(/\s+/)
          .map((token) => token.trim())
          .filter(Boolean)
          .forEach((token) => addMatches(`#${CSS.escape(token.replace(/^#/, ''))}`));
      };

      ['aria-controls', 'data-target', 'data-bs-target'].forEach((attr) => {
        const rawValue = source.getAttribute(attr);
        if (!rawValue) return;
        const normalized = rawValue.trim();
        if (!normalized) return;
        if (/^[#.\[]/.test(normalized)) {
          addMatches(normalized);
          return;
        }
        addIdRefs(normalized);
      });

      const href = source.getAttribute('href');
      if (href?.startsWith('#') && href.length > 1) addIdRefs(href);
      if (source.id) addMatches(`[aria-labelledby~="${CSS.escape(source.id)}"]`);

      if (source.getAttribute('aria-expanded') === 'true') {
        const sibling = source.nextElementSibling;
        if (sibling instanceof HTMLElement) result.add(sibling);
      }

      return [...result];
    };

    const resolveBlockedElements = (selector) => {
      const targets = new Set();
      try {
        document.querySelectorAll(selector).forEach((node) => {
          if (!(node instanceof HTMLElement)) return;
          const root = findBlockRoot(node);
          targets.add(root);
          collectControlledElements(node).forEach((related) => targets.add(findBlockRoot(related)));
          if (root !== node) {
            collectControlledElements(root).forEach((related) => targets.add(findBlockRoot(related)));
          }
        });
      } catch {}
      return [...targets];
    };

    const hideElement = (element, sourceSelector) => {
      element.style.setProperty('display', 'none', 'important');
      element.style.setProperty('visibility', 'hidden', 'important');
      element.style.setProperty('opacity', '0', 'important');
      element.style.setProperty('pointer-events', 'none', 'important');
      element.setAttribute('data-pdf-blocked', sourceSelector);
    };

    sels.forEach((selector) => {
      resolveBlockedElements(selector).forEach((element) => hideElement(element, selector));
    });
  }, selectors);
  await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
};

// ========== Cấu hình PDF ==========
export const resolveViewport = (options = {}) => {
  const w = Number.isFinite(Number(options.viewportWidth)) && Number(options.viewportWidth) > 0
    ? Math.round(Number(options.viewportWidth))
    : 1600;
  return { width: w, height: 1200, deviceScaleFactor: 1, isMobile: false, hasTouch: false, isLandscape: false };
};

export const buildPdfOptions = (options, hfConfig) => {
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

// ========== Pipeline PDF ==========
export const prepareLivePageForPdf = async (page, { options = {}, blockedSelectors = [] } = {}) => {
  await page.setViewport(resolveViewport(options));
  await page.emulateMediaType('screen');
  await autoScroll(page);
  await waitForImages(page);
  await page.addStyleTag({ content: '*, *::before, *::after { animation-duration: 0s !important; transition-duration: 0s !important; }' }).catch(() => {});
  if (blockedSelectors.length > 0) await applyBlockedSelectors(page, blockedSelectors);
};

export const mutateLivePageForPdf = async (page, sourceUrl) => {
  const baseUrl = sourceUrl || page.url() || 'about:blank';
  await Promise.race([
    page.evaluate(async (baseUrl) => {
      const raf = () => new Promise((resolve) => requestAnimationFrame(() => resolve()));
      const SKIP_TAGS = new Set(['style', 'link', 'meta', 'base', 'title', 'head', 'script', 'noscript', 'template']);

      const hide = (node, reason) => {
        if (!(node instanceof HTMLElement)) return;
        node.style.setProperty('display', 'none', 'important');
        node.setAttribute('data-pdf-cleanup', reason);
      };

      window.dispatchEvent(new Event('resize'));
      window.dispatchEvent(new Event('orientationchange'));
      try { window.t_lazyload_update?.(); } catch {}
      try { window.t396__onResize?.(); } catch {}
      try { window.t396_doResize?.(); } catch {}
      await raf(); await raf();

      [
        '[hidden]', '[data-state="closed"]', '[data-open="false"]',
        '.hide', '.hidden', '.r_hidden', '.t-popup', '.burger', '.burger-content',
        '[aria-modal="true"]', '[role="dialog"]',
        '[class*="popup"]', '[class*="modal"]', '[class*="overlay"]',
        '[class*="drawer"]', '[class*="cookie"]', '[class*="consent"]', '[class*="banner"]',
      ].forEach((selector) => {
        try { document.querySelectorAll(selector).forEach((n) => hide(n, 'inactive-ui')); } catch {}
      });

      document.querySelectorAll('[aria-controls], [data-target], [data-bs-target]').forEach((node) => {
        if (!(node instanceof HTMLElement) || node.getAttribute('aria-expanded') !== 'false') return;
        const refs = [];
        ['aria-controls', 'data-target', 'data-bs-target'].forEach((attr) => {
          const raw = node.getAttribute(attr);
          if (raw) refs.push(...raw.split(/\s+/).map((t) => t.trim()).filter(Boolean));
        });
        const href = node.getAttribute('href');
        if (href?.startsWith('#') && href.length > 1) refs.push(href);
        refs.forEach((ref) => {
          const sel = /^[#.[\\]/.test(ref) ? ref : `#${CSS.escape(ref.replace(/^#/, ''))}`;
          try { document.querySelectorAll(sel).forEach((t) => hide(t, 'controlled-target')); } catch {}
        });
      });

      await raf();

      document.querySelectorAll('*').forEach((node) => {
        if (!(node instanceof HTMLElement)) return;
        if (SKIP_TAGS.has(node.tagName.toLowerCase())) return;
        if (node.closest('[data-pdf-prune]') || node.closest('[data-pdf-cleanup]')) return;

        const style = window.getComputedStyle(node);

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

        const pos = style.position;
        const zIndex = Number.parseInt(style.zIndex || '', 10);
        if (
          (pos === 'fixed' || pos === 'sticky')
          && Number.isFinite(zIndex) && zIndex >= 50
          && rect.height > 40
          && rect.width > Math.min(window.innerWidth * 0.8, 500)
          && /(cookie|consent|popup|modal|overlay|banner|drawer|menu)/.test(`${node.className || ''}`.toLowerCase())
        ) {
          node.setAttribute('data-pdf-prune', 'overlay');
        }
      });

      document.querySelectorAll('.swiper-slide, .slide').forEach((slide) => {
        if (!(slide instanceof HTMLElement) || slide.style.width) return;
        const w = slide.getBoundingClientRect().width;
        if (w > 0) slide.style.width = `${Math.round(w)}px`;
      });

      document.querySelectorAll('script, noscript, template, iframe').forEach((n) => n.remove());
      document.querySelectorAll('[data-pdf-cleanup], [data-pdf-blocked]').forEach((n) => n.remove());
      document.querySelectorAll('dialog:not([open])').forEach((n) => n.remove());
      document.querySelectorAll('a[href]').forEach((a) => a.removeAttribute('href'));
      document.querySelectorAll('*').forEach((el) => {
        [...el.attributes].forEach((attr) => { if (/^on/i.test(attr.name)) el.removeAttribute(attr.name); });
      });

      document.querySelectorAll('base').forEach((n) => n.remove());
      if (document.head) {
        const base = document.createElement('base');
        base.href = baseUrl;
        document.head.insertBefore(base, document.head.firstChild);
      }
    }, baseUrl),
    waitMs(15_000),
  ]).catch(() => {});

  await page.addStyleTag({ content: `
    [data-pdf-cleanup], [data-pdf-blocked] { display: none !important; }
    [data-pdf-prune], [hidden], [data-state="closed"], [data-open="false"] {
      visibility: hidden !important;
      height: 0 !important; min-height: 0 !important; max-height: 0 !important;
      overflow: hidden !important;
      padding-top: 0 !important; padding-bottom: 0 !important;
      margin-top: 0 !important; margin-bottom: 0 !important;
    }
    .t-popup, .burger, .burger-content { display: none !important; }
    .swiper-wrapper, .slider-wrapper {
      transform: none !important; transition: none !important;
      flex-wrap: wrap !important; height: auto !important; will-change: auto !important;
    }
    .swiper-slide, .slide { flex-shrink: 0; margin-bottom: 12px !important; }
    .swiper, .swiper-container, .slider { overflow: visible !important; height: auto !important; }
    [style*="position: fixed"], [style*="position:fixed"],
    [style*="position: sticky"], [style*="position:sticky"] {
      position: static !important; inset: auto !important;
    }
    html, body {
      overflow: visible !important; background: white !important;
      margin: 0 !important; padding: 0 !important;
    }
  ` }).catch(() => {});
};

export const renderPdfFromLivePage = async (page, { options = {}, hfConfig } = {}) => {
  await page.evaluate(() => document.fonts?.ready || Promise.resolve()).catch(() => {});
  await waitMs(120);
  return page.pdf(buildPdfOptions(options, hfConfig));
};

