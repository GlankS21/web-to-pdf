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

