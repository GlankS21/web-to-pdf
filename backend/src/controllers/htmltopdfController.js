import fs from 'fs';
import path from 'path';
import { withBrowser } from '../libs/puppeteerUtils.js';
import { buildHeaderTemplate, buildFooterTemplate } from '../libs/pdftemplates.js';
import { saveHistory, UPLOADS_DIR } from '../libs/fileutils.js';
import { saveSelectors, saveHeaderFooter } from '../libs/convertmemory.js';

const MOBILE_VP = 480;

export const htmlToPdf = async (req, res) => {
  const { html, options = {}, headerFooter, blockedSelectors, sourceUrl } = req.body;
  if (!html?.trim()) return res.status(400).json({ message: 'html is required' });

  try {
    const filename = options.filename || `html-export-${Date.now()}.pdf`;

    console.log(`[htmlToPdf] format=${options.format || 'A4'} landscape=${options.landscape || false} scale=${options.scale || 1}`);

    const pdfBuffer = await withBrowser(async (_browser, page) => {
      // Set viewport 480px (same as preview) for 100% identical layout
      await page.setViewport({ width: MOBILE_VP, height: 844 });
      await page.emulateMediaType('screen');
      console.log('[htmlToPdf] setting content...');
      // HTML từ preview đã có tất cả (inline CSS, fonts, images) - không cần load lại
      await page.setContent(html);

      console.log('[htmlToPdf] adding styles...');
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
          }
        `,
      });

      console.log('[htmlToPdf] generating PDF...');
      const pdf = await page.pdf({
        format: options.format || 'A4',
        landscape: options.landscape || false,
        scale: options.scale || 1,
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
      console.log('[htmlToPdf] PDF generated successfully');
      return pdf;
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
