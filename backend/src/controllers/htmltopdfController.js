import fs from 'fs';
import path from 'path';

import { withBrowser } from '../libs/puppeteerUtils.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { saveSelectors, saveHeaderFooter } from '../libs/convertmemory.js';
import { MOBILE_UA, MOBILE_VP, PAPER_W, PAPER_H, removeBlankPages, injectPageBreak } from '../libs/pdfUtils.js';

export const htmlToPdf = async (req, res) => {
  const { html, options = {}, headerFooter, blockedSelectors, sourceUrl } = req.body;
  if (!html?.trim()) return res.status(400).json({ message: 'html is required' });

  try {
    const filename = options.filename || `html-export-${Date.now()}.pdf`;

    const format    = options.format || 'A4';
    const landscape = options.landscape || false;

    // Calculate scale factor to fit 480px content into PDF width
    const pdfWidth  = landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794);
    const scale     = pdfWidth / MOBILE_VP; // e.g., 794 / 480 = 1.654

    console.log(`[htmlToPdf] format=${format} landscape=${landscape} scale=${scale.toFixed(2)}`);

    const pdfBuffer = await withBrowser(async (_browser, page) => {
      await page.emulateMediaType('screen');
      // Keep 480px viewport same as preview
      await page.setViewport({ width: MOBILE_VP, height: 900, deviceScaleFactor: 1 });
      await page.setContent(html, { waitUntil: 'networkidle2', timeout: 60_000 });

      await page.addStyleTag({
        content: `
          *, *::before, *::after {
            transition: none !important;
            animation: none !important;
            color-adjust: exact !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            background: #ffffff !important;
            transform-origin: top left;
            transform: scale(${scale});
          }
        `,
      });
      if (options.pageBreak) await injectPageBreak(page);

      const raw = await page.pdf({
        format,
        landscape,
        margin: {
          top: options.marginTop || '20mm',
          right: options.marginRight || '10mm',
          bottom: options.marginBottom || '20mm',
          left: options.marginLeft || '10mm',
        },
        displayHeaderFooter: options.displayHeaderFooter ?? true,
        headerTemplate: buildHeaderTemplate(headerFooter),
        footerTemplate: buildFooterTemplate(headerFooter),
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
