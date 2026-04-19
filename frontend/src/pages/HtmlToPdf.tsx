import React from 'react'
import { Download } from 'lucide-react'
import ConvertPageLayout from '../components/converter/ConvertPage'
import HtmlToPDF from '../components/converter/HtmlToPDF'
import PdfSettings from '../components/converter/PdfSettings'
import UploadHTML from '../components/converter/UploadHTML'
import StepsSection from '../components/converter/StepsSection'
import FaqSection from '../components/converter/FaqSection'
import { useHtmlToPdf } from '../hooks/useHtmlToPdf'

const STEPS = [
  { num: '01', title: 'Input HTML', desc: 'Paste your HTML code directly or upload an HTML file. You can also embed CSS and JavaScript.' },
  { num: '02', title: 'Configure PDF', desc: 'Set page size, margins, orientation, and add headers/footers if needed.' },
  { num: '03', title: 'Add media', desc: 'Upload images or insert them inline in your HTML. Embed fonts and assets as needed.' },
  { num: '04', title: 'Generate PDF', desc: 'Click "Generate" and download your PDF. See the preview before saving.' },
]

const FAQ = [
  { q: 'Can I use CSS styling in my HTML?', a: 'Yes! Inline CSS and <style> tags are fully supported. External stylesheets work if you provide complete URLs.' },
  { q: 'Do headers and footers support custom HTML?', a: 'Yes, headers and footers accept HTML content. You can add page numbers using {page} and total pages using {pageCount}.' },
  { q: 'What about JavaScript code in the HTML?', a: 'JavaScript runs during PDF generation. Make sure your scripts don\'t require user interaction or external APIs.' },
  { q: 'Can I embed images in the PDF?', a: 'Yes! Use base64-encoded data URLs or upload image files. All common formats (PNG, JPEG, WebP) are supported.' },
]

const HtmlToPdfPage: React.FC = () => {
  const {
    mode, setMode, htmlContent, setHtmlContent, fileName,
    loading, pdfPreview, setPdfPreview, options, headerFooter,
    setHeaderFooter, settingsOpen, mediaItems, toast,
    opt, handleFileUpload, handleLogoUpload,
    handleGenerate, handleDownloadPdf, setSettingsOpen,
  } = useHtmlToPdf()

  const hero = (
    <HtmlToPDF mode={mode} htmlContent={htmlContent} loading={loading}
      onModeChange={setMode} onConvert={handleGenerate}
    />
  )

  const content = (
    <>
      <PdfSettings options={options} headerFooter={headerFooter}
        onChange={opt} onHeaderFooterChange={setHeaderFooter} onLogoUpload={handleLogoUpload}
        isOpen={settingsOpen} onToggle={() => setSettingsOpen(v => !v)}
      />

      <div className="preview-main">
        <div className="preview-bar">
          {pdfPreview && (
            <>
              <button className="btn-primary" style={{ padding: '6px 14px' }} onClick={handleDownloadPdf}>
                <Download size={14} strokeWidth={1.5} /> Download PDF
              </button>
              <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={() => setPdfPreview(null)}>
                Edit HTML
              </button>
            </>
          )}
        </div>

        {pdfPreview && (
          <div className="tool-status">
            <span className="tool-status-dot active" />
            PDF generated — click Download to save
          </div>
        )}

        <div className="html-iframe">
          {pdfPreview ? (
            <iframe src={pdfPreview} className="preview-iframe"/>
          ) : (
            <div style={{ display: 'flex', gap: '10px', flex: 1, overflow: 'hidden' }}>
              {/* Editor */}
              <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
                <UploadHTML
                  mode={mode} htmlContent={htmlContent} fileName={fileName} mediaItems={mediaItems}
                  onContentChange={setHtmlContent} onFileUpload={handleFileUpload}
                />
              </div>

              {/* Live Preview - A4 page with margins */}
              {mode === 'paste' && htmlContent.trim() && (
                <div style={{
                  flex: 1,
                  display: 'flex',
                  flexDirection: 'column',
                  borderLeft: '1px solid #E1EBED',
                  paddingLeft: '10px',
                  overflow: 'hidden'
                }}>
                  <div style={{ fontSize: '12px', color: '#71717A', marginBottom: '8px', fontWeight: '500' }}>
                    Page Preview (A4 with margins)
                  </div>
                  <div style={{
                    flex: 1,
                    display: 'flex',
                    alignItems: 'flex-start',
                    justifyContent: 'center',
                    backgroundColor: '#f5f5f5',
                    overflow: 'auto',
                    borderRadius: '8px',
                    padding: '10px'
                  }}>
                    {/* A4 page: 210mm × 297mm = 595px × 842px at 96dpi */}
                    <div style={{
                      width: '595px',
                      minHeight: '842px',
                      backgroundColor: '#ffffff',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
                      padding: '20mm 10mm',
                      boxSizing: 'border-box'
                    }}>
                      <iframe
                        srcDoc={`<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <style>
    *, *::before, *::after {
      transition: none !important;
      animation: none !important;
      color-adjust: exact !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff !important;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
    }
  </style>
</head>
<body>${htmlContent}</body>
</html>`}
                        style={{
                          width: '100%',
                          height: '100%',
                          border: 'none',
                          backgroundColor: '#fff'
                        }}
                        sandbox="allow-same-origin"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  )

  const bottomSections = (
    <>
      <StepsSection title="Convert HTML to PDF in 4 steps" steps={STEPS} />
      <FaqSection items={FAQ} />
    </>
  )

  return (
    <ConvertPageLayout navActive="html-pdf" hero={hero} bottomSections={bottomSections} toast={toast}>
      {content}
    </ConvertPageLayout>
  )
}

export default HtmlToPdfPage
