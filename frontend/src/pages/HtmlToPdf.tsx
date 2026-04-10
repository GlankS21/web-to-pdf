import React from 'react'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import PdfSettingsPanel from '../components/converter/PdfSettingsPanel'
import HtmlInput from '../components/converter/HtmlInput'
import { IcoDownload } from '../components/converter/icons'
import { useHtmlToPdf } from '../hooks/useHtmlToPdf'

const HtmlToPdfPage: React.FC = () => {
  const {
    mode, setMode, htmlContent, setHtmlContent, fileName,
    loading, pdfPreview, setPdfPreview, options, headerFooter,
    setHeaderFooter, mediaItems, toast,
    opt, handleFileUpload, handleLogoUpload,
    handleGenerate, handleDownloadPdf,
  } = useHtmlToPdf()

  return (
    <>
      <div className="cvt-page">
        <NavBar active="html-pdf" />

        <div className="cvt-center">
          <div className="cvt-card">
            {/* card header */}
            <div className="cvt-card-hd">
              <div>
                <div className="cvt-hd-title">HTML to PDF</div>
                <div className="cvt-hd-sub">Convert raw HTML markup to a PDF document</div>
              </div>
              <div className="cvt-hd-badge" style={{ marginLeft: 'auto' }}>
                <span className="cvt-hd-badge-dot" />Up to 5 MB
              </div>
            </div>

            <div className="cvt-body" style={{ minHeight: 560 }}>
              <PdfSettingsPanel
                options={options} headerFooter={headerFooter}
                onChange={opt} onHeaderFooterChange={setHeaderFooter} onLogoUpload={handleLogoUpload}
              />

              <div className="cvt-main">
                {/* toolbar */}
                <div className="cvt-main-bar">
                  {pdfPreview ? (
                    <>
                      <button className="btn-primary" style={{ padding: '6px 14px' }} onClick={handleDownloadPdf}>
                        <IcoDownload /> Download PDF
                      </button>
                      <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={() => setPdfPreview(null)}>
                        Edit HTML
                      </button>
                    </>
                  ) : (
                    <>
                      {!pdfPreview && mediaItems.length > 0 && (
                        <span style={{ fontSize: 11, color: 'var(--c-text-subtle)', display: 'flex', alignItems: 'center', gap: 5 }}>
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="1" width="10" height="10" rx="1.5" stroke="currentColor" strokeWidth="1.5"/><path d="M1 8l3-2.5 2 2 2-2 3 2.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/></svg>
                          {mediaItems.length} media
                        </span>
                      )}
                      <div style={{ marginLeft: 'auto' }}>
                        <button className="btn-primary" onClick={handleGenerate}
                          disabled={loading || !htmlContent.trim()} style={{ padding: '6px 16px' }}>
                          {loading ? <span className="app-spinner" /> : <IcoDownload />}
                          {loading ? 'Generating…' : 'Export PDF'}
                        </button>
                      </div>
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
                      onModeChange={setMode} onContentChange={setHtmlContent} onFileUpload={handleFileUpload}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        <Footer />
      </div>

      {toast && <div className={`app-toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default HtmlToPdfPage
