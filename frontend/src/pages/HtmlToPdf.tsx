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
            <UploadHTML
              mode={mode} htmlContent={htmlContent} fileName={fileName} mediaItems={mediaItems}
              onContentChange={setHtmlContent} onFileUpload={handleFileUpload}
            />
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
