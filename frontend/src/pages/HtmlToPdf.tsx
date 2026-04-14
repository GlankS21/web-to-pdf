import React from 'react'
import { Download } from 'lucide-react'
import ConvertPageLayout from '../components/converter/ConvertPageLayout'
import HtmlHero from '../components/converter/HtmlHero'
import PdfSettingsPanel from '../components/converter/PdfSettingsPanel'
import HtmlInput from '../components/converter/HtmlInput'
import { useHtmlToPdf } from '../hooks/useHtmlToPdf'

const HtmlToPdfPage: React.FC = () => {
  const {
    mode, setMode, htmlContent, setHtmlContent, fileName,
    loading, pdfPreview, setPdfPreview, options, headerFooter,
    setHeaderFooter, mediaItems, toast,
    opt, handleFileUpload, handleLogoUpload,
    handleGenerate, handleDownloadPdf,
  } = useHtmlToPdf()

  const hero = (
    <HtmlHero
      mode={mode} htmlContent={htmlContent} loading={loading}
      onModeChange={setMode} onConvert={handleGenerate}
    />
  )

  const content = (
    <>
      <PdfSettingsPanel
        options={options} headerFooter={headerFooter}
        onChange={opt} onHeaderFooterChange={setHeaderFooter} onLogoUpload={handleLogoUpload}
      />

      <div className="cvt-main">
        <div className="cvt-main-bar">
          {pdfPreview ? (
            <>
              <button className="btn-primary" style={{ padding: '6px 14px' }} onClick={handleDownloadPdf}>
                <Download size={14} strokeWidth={1.5} /> Download PDF
              </button>
              <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={() => setPdfPreview(null)}>
                Edit HTML
              </button>
            </>
          ) : (
            <>
              {mediaItems.length > 0 && (
                <span style={{ fontSize: 11, color: 'var(--c-text-subtle)', display: 'flex', alignItems: 'center', gap: 5 }}>
                  <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="1" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M1 8l3-2.5 2 2 2-2 3 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
                  {mediaItems.length} media
                </span>
              )}
            </>
          )}
        </div>

        {pdfPreview && (
          <div className="tool-status">
            <span className="tool-status-dot active" />
            PDF generated — click Download to save
          </div>
        )}

        <div className="cvt-preview" style={{ position: 'relative' }}>
          {pdfPreview ? (
            <iframe src={pdfPreview} className="tool-iframe" title="PDF Preview" />
          ) : (
            <HtmlInput
              mode={mode} htmlContent={htmlContent} fileName={fileName} mediaItems={mediaItems}
              onContentChange={setHtmlContent} onFileUpload={handleFileUpload}
            />
          )}
        </div>
      </div>
    </>
  )

  return (
    <ConvertPageLayout
      navActive="html-pdf"
      hero={hero}
      toast={toast}
    >
      {content}
    </ConvertPageLayout>
  )
}

export default HtmlToPdfPage
