/**
 * HTML Processing Utilities - Copied from backend (no database logic)
 * Handles URL absolutification, sanitization, and font inlining
 */

/**
 * Absolutify relative URLs in HTML
 */
export async function absolutifyUrls(html: string, baseUrl: string): Promise<string> {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  const abs = (u: string) => {
    if (!u || u.startsWith("data:") || u.startsWith("blob:") || u.startsWith("#"))
      return u;
    try {
      return new URL(u, baseUrl).href;
    } catch {
      return u;
    }
  };

  const replaceUrls = (text: string) =>
    text.replace(/url\(['"]?([^'")]+)['"]?\)/g, (_m, u) => `url('${abs(u)}')`);

  // Remove existing base tags
  doc.querySelectorAll("base").forEach((b) => b.remove());

  // Add base tag
  const base = doc.createElement("base");
  base.href = baseUrl;
  doc.head.insertBefore(base, doc.head.firstChild);

  // Absolutify links
  doc.querySelectorAll("link[href]").forEach((l: any) => {
    if (l.href) l.href = abs(l.href);
  });

  // Absolutify images
  doc.querySelectorAll("img[src]").forEach((img: any) => {
    img.src = abs(img.src);
  });

  // Absolutify srcset
  doc.querySelectorAll("img[srcset], source[srcset]").forEach((el: any) => {
    el.srcset = el.srcset
      .split(",")
      .map((p: string) => {
        const [u, ...rest] = p.trim().split(/\s+/);
        return [abs(u), ...rest].join(" ");
      })
      .join(", ");
  });

  // Absolutify source src
  doc.querySelectorAll("source[src]").forEach((s: any) => {
    s.src = abs(s.src);
  });

  // Absolutify background images in styles
  doc.querySelectorAll('[style*="background"]').forEach((el) => {
    el.setAttribute("style", replaceUrls(el.getAttribute("style") ?? ""));
  });

  // Absolutify CSS in style tags
  doc.querySelectorAll("style").forEach((s) => {
    s.textContent = replaceUrls(s.textContent || "");
  });

  return doc.documentElement.outerHTML;
}

/**
 * Sanitize HTML for preview/export - removes scripts, disables forms, etc.
 */
export function sanitizeHtml(doc: Document): void {
  // Add blocker styles
  const style = doc.createElement("style");
  style.id = "BLOCKER_STYLES_INJECTED";
  style.textContent = `
    .iframe-hover-highlight { outline: 2px solid #ff0000 !important; outline-offset: 1px !important; cursor: pointer !important; background: rgba(255,0,0,0.2) !important; z-index: 999999 !important; }
    .iframe-blocked { display: none !important; }
  `;
  doc.head.appendChild(style);

  // Sanitize by computed style
  doc.querySelectorAll("*").forEach((el) => {
    const htmlEl = el as HTMLElement;
    const s = window.getComputedStyle(el);
    if (s.display === "none") htmlEl.style.setProperty("display", "none", "important");
    else if (s.visibility === "hidden")
      htmlEl.style.setProperty("visibility", "hidden", "important");
    else if (s.opacity === "0") htmlEl.style.setProperty("opacity", "0", "important");
    else if (
      s.overflow === "hidden" &&
      htmlEl.scrollHeight > htmlEl.clientHeight &&
      htmlEl.clientHeight < 5
    )
      htmlEl.style.setProperty("display", "none", "important");
  });

  // Remove scripts
  doc.querySelectorAll("script").forEach((s) => s.remove());

  // Disable links
  doc.querySelectorAll("a[href]").forEach((a) => {
    (a as HTMLAnchorElement).href = "javascript:void(0)";
  });

  // Disable forms
  doc.querySelectorAll("form").forEach((f) => {
    f.setAttribute("action", "javascript:void(0)");
  });
}

/**
 * Inline fonts from stylesheets
 */
export async function inlineFonts(
  doc: Document,
  baseUrl: string
): Promise<void> {
  const abs = (u: string) => {
    if (!u || u.startsWith("data:") || u.startsWith("blob:")) return u;
    try {
      return new URL(u, baseUrl).href;
    } catch {
      return u;
    }
  };

  const fontRules: string[] = [];

  // Collect @font-face from stylesheets
  for (const sheet of doc.styleSheets) {
    try {
      for (const rule of sheet.cssRules) {
        if (rule instanceof CSSFontFaceRule) {
          fontRules.push(rule.cssText);
        }
      }
    } catch {}
  }

  // Collect @font-face from linked stylesheets
  for (const link of doc.querySelectorAll('link[rel="stylesheet"][href]')) {
    const href = (link as any).href;
    if (!href || href.startsWith("data:")) continue;

    let read = false;
    for (const sheet of doc.styleSheets) {
      try {
        if (sheet.href === href && sheet.cssRules) {
          read = true;
          break;
        }
      } catch {}
    }
    if (read) continue;

    try {
      const css = await fetch(abs(href)).then((r) =>
        r.ok ? r.text() : ""
      );
      const matches = css.match(/@font-face\s*\{[^}]+\}/gi) || [];
      fontRules.push(...matches);
    } catch {}
  }

  if (!fontRules.length) return;

  const inlined: string[] = [];
  for (const rule of fontRules) {
    let css = rule;
    for (const [full, rawUrl] of rule.matchAll(
      /url\(['"]?([^'")]+)['"]?\)/g
    )) {
      if (rawUrl.startsWith("data:")) continue;
      try {
        const resp = await fetch(abs(rawUrl));
        if (!resp.ok) continue;
        const blob = await resp.blob();
        const dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.readAsDataURL(blob);
        });
        css = css.replace(full, `url('${dataUrl}')`);
      } catch {}
    }
    inlined.push(css);
  }

  if (inlined.length) {
    const fontStyle = doc.createElement("style");
    fontStyle.id = "INLINED_FONTS";
    fontStyle.textContent = inlined.join("\n");
    doc.head.appendChild(fontStyle);
  }
}

/**
 * Apply blocked selectors to document
 */
export function applyBlockedSelectors(
  doc: Document,
  selectors: string[]
): void {
  if (!selectors?.length) return;
  selectors.forEach((sel) =>
    doc.querySelectorAll(sel).forEach((el) => {
      const htmlEl = el as HTMLElement;
      htmlEl.style.setProperty("display", "none", "important");
    })
  );
}
