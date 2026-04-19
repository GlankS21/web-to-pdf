import fs from 'fs';
import path from 'path';
import { withBrowser } from '../libs/puppeteerUtils.js';
import { saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { saveSelectors, saveHeaderFooter } from '../libs/convertmemory.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { BASE_PDF_CSS, removeBlankPages, waitForImages, MOBILE_H, MM_TO_PX, PAPER_W, PAPER_H } from '../libs/pdfUtils.js';

export const htmlToPdf = async (req, res) => {
  const { html, options = {}, headerFooter, blockedSelectors, sourceUrl } = req.body;
  if (!html?.trim()) return res.status(400).json({ message: 'html is required' });

  try {
    const filename = options.filename || `html-export-${Date.now()}.pdf`;

    const format    = options.format || 'A4';
    const landscape = options.landscape || false;
    const mTop      = options.marginTop    || '20mm';
    const mBottom   = options.marginBottom || '20mm';
    const mLeft     = options.marginLeft   || '10mm';
    const mRight    = options.marginRight  || '10mm';
    const paperW    = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
    const printableW = Math.round(paperW - parseFloat(mLeft) * MM_TO_PX - parseFloat(mRight) * MM_TO_PX);

    const pdfBuffer = await withBrowser(async (_browser, page) => {
      await page.setViewport({ width: printableW, height: MOBILE_H });
      await page.emulateMediaType('screen');
      await page.setContent(html, { waitUntil: 'load' });
      await waitForImages(page);
      await page.addStyleTag({
        content: BASE_PDF_CSS + `*, *::before, *::after { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }`,
      });

      const raw = await page.pdf({
        format, landscape,
        margin: { top: mTop, right: mRight, bottom: mBottom, left: mLeft },
        displayHeaderFooter: !!options.displayHeaderFooter,
        headerTemplate: buildHeaderTemplate(headerFooter),
        footerTemplate: buildFooterTemplate(headerFooter),
        printBackground: true,
      });

      return options.pageBreak ? removeBlankPages(raw) : raw;
    });

    const sessionId = req.cookies?.sessionId;
    if (sessionId && sourceUrl) {
      if (blockedSelectors?.length) saveSelectors(sessionId, sourceUrl, blockedSelectors);
      if (headerFooter) saveHeaderFooter(sessionId, sourceUrl, headerFooter);
    }

    if (req.user?._id) {
      const filePath = path.join(UPLOADS_DIR, `${req.user._id}-${Date.now()}.pdf`);
      await fs.promises.writeFile(filePath, pdfBuffer);
      await saveHistory(req.user._id, 'html-to-pdf', filename, filePath, sourceUrl);
    }

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(pdfBuffer);
  } catch (error) {
    console.error('[htmlToPdf] error:', error.message);
    res.status(500).json({ message: 'PDF generation failed' });
  }
};
