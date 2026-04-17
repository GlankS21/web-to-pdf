/**
 * PDF Utilities - Copied from backend (no database logic)
 * Constants and template builders for PDF generation
 */

export const MOBILE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1";

export const MOBILE_VP = 480;

export const PAPER_W = { A4: 794, A3: 1123, Letter: 816, Legal: 816 };
export const PAPER_H = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 };

const CHROME_PATTERN = /\b(nav(bar|igation)?|sticky|fixed[-_]?(top|bottom|header|footer|nav)|site[-_]?header|top[-_]?bar|topbar|back[-_]?to[-_]?top|scroll[-_]?(top|up)|chat[-_]?(widget|button|bubble|launcher|icon)|intercom|drift[-_]|crisp|hubspot|zendesk|live[-_]?chat|messenger[-_]?icon|cookie[-_]?(bar|banner|consent|notice)|gdpr|ccpa|consent[-_]?bar|promo[-_]?(bar|banner)|announcement[-_]?bar|floating[-_]?(btn|button|cta)|social[-_]?(share|float))\b/i;

const BASE_PDF_CSS = `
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

/**
 * Get paper size by format
 */
export function getPaperSize(
  format: string,
  landscape: boolean
): { width: number; height: number } {
  const w = PAPER_W[format as keyof typeof PAPER_W] ?? 794;
  const h = PAPER_H[format as keyof typeof PAPER_H] ?? 1123;
  return landscape ? { width: h, height: w } : { width: w, height: h };
}

/**
 * Build header template HTML
 */
export function buildHeaderTemplate(config?: {
  headerText?: string;
  logoBase64?: string;
  logoMime?: string;
}): string {
  if (!config) return "<span></span>";

  const logo = config.logoBase64
    ? `<img src="data:${config.logoMime};base64,${config.logoBase64}" style="height:28px;object-fit:contain;margin-right:8px;" />`
    : "";
  const text = config.headerText
    ? `<span style="font-size:9px;color:#444;">${config.headerText}</span>`
    : "";

  if (!logo && !text) return "<span></span>";

  return `
    <div style="width:100%;display:flex;align-items:center;padding:4px 40px;border-bottom:1px solid #ddd;">
      ${logo}${text}
    </div>`;
}

/**
 * Build footer template HTML
 */
export function buildFooterTemplate(config?: { footerText?: string }): string {
  if (!config?.footerText) return "<span></span>";

  return `
    <div style="width:100%;display:flex;align-items:center;justify-content:space-between;padding:4px 40px;">
      <span style="font-size:9px;color:#666;">${config.footerText}</span>
      <span style="font-size:9px;color:#666;">Page <span class="pageNumber"></span></span>
    </div>`;
}

/**
 * Get CSS for PDF styling (hiding navbars, fixed elements, etc.)
 */
export function getPdfStylesCSS(): string {
  return BASE_PDF_CSS + `[data-pdf-hidden="true"] { display: none !important; }`;
}

/**
 * Apply PDF styles to hide UI elements
 */
export function applyPdfStyles(doc: Document): void {
  const style = doc.createElement("style");
  style.textContent = getPdfStylesCSS();
  doc.head.appendChild(style);

  // Hide fixed/sticky elements and chrome UI
  doc.querySelectorAll("*").forEach((el) => {
    const htmlEl = el as HTMLElement;
    const s = window.getComputedStyle(el);
    if (s.display === "none" || s.visibility === "hidden") return;
    if (s.position !== "fixed" && s.position !== "sticky") return;

    const tag = htmlEl.tagName.toLowerCase();
    const cls = typeof htmlEl.className === "string" ? htmlEl.className : "";
    const id = htmlEl.id || "";
    const label = [tag, cls, id, htmlEl.getAttribute("role") || "", htmlEl.getAttribute("aria-label") || ""].join(
      " "
    );

    if (CHROME_PATTERN.test(label)) {
      htmlEl.style.setProperty("display", "none", "important");
      return;
    }

    if (s.position === "fixed") {
      const z = parseInt(s.zIndex) || 0;
      const r = htmlEl.getBoundingClientRect();
      if (z > 999 || (r.width > window.innerWidth * 0.7 && r.height > 100)) {
        htmlEl.style.setProperty("display", "none", "important");
      }
    }
  });
}

/**
 * Get CSS for disabling animations
 */
export function getDisableAnimationsCSS(): string {
  return `*, *::before, *::after { transition-duration: 0.001ms !important; animation-duration: 0.001ms !important; animation-delay: 0s !important; }`;
}

/**
 * Get CSS for page breaks
 */
export function getPageBreakCSS(): string {
  return `
    p, div, section, article, aside, main, blockquote, pre, figure, figcaption, table, ul, ol, dl {
      page-break-inside: avoid !important;
    }
    h1, h2, h3, h4, h5, h6 {
      page-break-after: avoid !important;
      page-break-inside: avoid !important;
    }
    img, svg, canvas, video {
      max-width: 100% !important;
      max-height: 90vh !important;
      page-break-inside: auto !important;
    }
    main > *, section > *, article > *, .container > *, [class*="content"] > * {
      max-height: 85vh !important;
      overflow: visible !important;
    }
    main > *:not(p):not(h1):not(h2):not(h3):not(h4):not(h5):not(h6),
    section > *:not(p):not(h1):not(h2):not(h3):not(h4):not(h5):not(h6),
    article > *:not(p):not(h1):not(h2):not(h3):not(h4):not(h5):not(h6) {
      page-break-inside: auto !important;
    }
  `;
}

/**
 * Apply print-safe CSS to document
 */
export function applyPrintSafeCSS(doc: Document): void {
  const style = doc.createElement("style");
  style.textContent = `
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
      color-adjust: exact !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      background: #ffffff !important;
    }
  `;
  doc.head.appendChild(style);
}
