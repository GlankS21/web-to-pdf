/**
 * Preview Processor - Client-side preview processing utilities
 * Handles generating preview HTML without server
 */

import { absolutifyUrls, sanitizeHtml, inlineFonts, applyBlockedSelectors } from "./htmlProcessing";

export interface PreviewOptions {
  url: string;
  blockedSelectors?: string[];
  inlineFonts?: boolean;
  mobile?: boolean;
}

/**
 * Process HTML string for preview
 * - Absolutify URLs
 * - Sanitize (remove scripts, disable forms)
 * - Inline fonts (optional)
 * - Apply blocked selectors
 */
export async function processHtmlForPreview(
  html: string,
  options: PreviewOptions
): Promise<string> {
  const { url, blockedSelectors = [], inlineFonts: shouldInline = true, mobile = true } = options;

  try {
    // 1. Absolutify URLs
    let processed = await absolutifyUrls(html, url);

    // 2. Parse and create document
    const parser = new DOMParser();
    const doc = parser.parseFromString(processed, "text/html");

    // 3. Add mobile viewport if needed
    if (mobile) {
      let vp = doc.querySelector('meta[name="viewport"]');
      if (!vp) {
        vp = doc.createElement("meta");
        vp.setAttribute("name", "viewport");
        doc.head.insertBefore(vp, doc.head.firstChild);
      }
      vp.setAttribute("content", "width=480, initial-scale=1");
    }

    // 4. Inline fonts
    if (shouldInline) {
      await inlineFonts(doc, url);
    }

    // 5. Sanitize
    sanitizeHtml(doc);

    // 6. Apply blocked selectors
    if (blockedSelectors.length) {
      applyBlockedSelectors(doc, blockedSelectors);
    }

    return doc.documentElement.outerHTML;
  } catch (error) {
    console.error("[previewProcessor] Error processing HTML:", error);
    throw error;
  }
}

/**
 * Alternative: Process preview in an iframe context
 * More realistic but requires browser rendering
 */
export async function processPreviewInIframe(
  html: string,
  options: PreviewOptions
): Promise<Document> {
  const { url, blockedSelectors = [], inlineFonts: shouldInline = true, mobile = true } = options;

  // Create and mount temporary iframe
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.appendChild(iframe);

  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) throw new Error("Cannot access iframe document");

    // 1. Absolutify URLs
    let processed = await absolutifyUrls(html, url);

    // 2. Set content
    doc.open();
    doc.write(processed);
    doc.close();

    // Wait for resources to load
    await new Promise((resolve) => {
      const checkReady = () => {
        if (doc.readyState === "complete") {
          resolve(null);
        } else {
          requestAnimationFrame(checkReady);
        }
      };
      checkReady();
    });

    // 3. Add mobile viewport
    if (mobile) {
      let vp = doc.querySelector('meta[name="viewport"]');
      if (!vp) {
        vp = doc.createElement("meta");
        vp.setAttribute("name", "viewport");
        doc.head.insertBefore(vp, doc.head.firstChild);
      }
      vp.setAttribute("content", "width=480, initial-scale=1");
    }

    // 4. Inline fonts
    if (shouldInline) {
      await inlineFonts(doc, url);
    }

    // 5. Sanitize
    sanitizeHtml(doc);

    // 6. Apply blocked selectors
    if (blockedSelectors.length) {
      applyBlockedSelectors(doc, blockedSelectors);
    }

    return doc;
  } finally {
    // Keep iframe mounted if you need to preserve it, otherwise:
    // document.body.removeChild(iframe);
  }
}

/**
 * Clean up blocked selector styling
 */
export function cleanupBlockedSelectorStyles(doc: Document): void {
  doc.querySelectorAll(".iframe-hover-highlight").forEach((el) =>
    el.classList.remove("iframe-hover-highlight")
  );
  doc.querySelectorAll(".iframe-blocked").forEach((el) => {
    (el as HTMLElement).style.setProperty("display", "none", "important");
    el.classList.remove("iframe-blocked");
  });
  doc.getElementById("BLOCKER_STYLES_INJECTED")?.remove();
}
