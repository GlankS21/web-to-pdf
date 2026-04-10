import React from 'react'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import ConvertHero from '../components/converter/ConvertHero'
import PdfSettingsPanel from '../components/converter/PdfSettingsPanel'
import PreviewArea from '../components/converter/PreviewArea'
import StepsSection from '../components/converter/StepsSection'
import FaqSection from '../components/converter/FaqSection'
import { useUrlToPdf } from '../hooks/useUrlToPdf'

const STEPS = [
  { num: '01', title: 'Paste URL', desc: 'Copy the URL of the webpage you want to convert and paste it into the input field.' },
  { num: '02', title: 'Adjust settings', desc: 'Click "Settings" to change paper format, margins, scale, and other output options.' },
  { num: '03', title: 'Edit layout', desc: 'Click "Edit PDF" to preview and hide unwanted elements before exporting.' },
  { num: '04', title: 'Export', desc: 'Please wait while the file conversion begins. The conversion will complete within a few seconds.' },
]

const FAQ = [
  { q: 'Why does conversion take a long time?', a: 'Our engine waits for full page load including JavaScript, CSS, and images. If the page renders elements dynamically, wait time increases accordingly.' },
  { q: 'The PDF looks different from what I see in my browser?', a: 'We use a Chromium-based engine. Try enabling "Print Background" in Layout settings to include background colors and images.' },
  { q: 'Parts of the page are cut off in the PDF?', a: 'Try changing the paper format or disabling landscape mode. Most HTML5-compliant pages convert correctly with default settings.' },
  { q: 'I see a login page instead of the content?', a: 'The page requires authentication. Our converter cannot log in for you. Make sure the URL points to a publicly accessible page.' },
]

const ConvertPage: React.FC = () => {
  const {
    url, urlError, loading, pdfPreview, previewHtml, logs,
    options, headerFooter, toast, iframeRef,
    isBlockMode, blockedSelectors,
    handleUrlChange, handleLoadPreview, handleGeneratePdf,
    handleDownloadPdf, opt, setHeaderFooter, handleLogoUpload,
    setIsBlockMode, handleUndo, handleReset, removeSelector, setPdfPreview,
  } = useUrlToPdf()

  return (
    <>
      <div className="cvt-page">
        <NavBar active="url-pdf" />

        <ConvertHero
          title={<>Convert any webpage<br />to a PDF document</>}
          subtitle="Paste a URL, customize the layout, hide unwanted elements, and export a clean PDF in seconds."
          url={url} urlError={urlError} loading={loading}
          previewLabel="Edit PDF" convertLabel="Convert"
          previewLoadingKey="preview" convertLoadingKey="pdf"
          onUrlChange={handleUrlChange}
          onPreview={handleLoadPreview}
          onConvert={handleGeneratePdf}
        />

        <div className="cvt-center">
          <div className="cvt-card">
            <div className="cvt-body">
              <PdfSettingsPanel
                options={options} headerFooter={headerFooter}
                onChange={opt} onHeaderFooterChange={setHeaderFooter} onLogoUpload={handleLogoUpload}
              />
              <PreviewArea
                loading={loading} previewHtml={previewHtml}
                resultUrl={pdfPreview} resultType="pdf"
                logs={logs} isBlockMode={isBlockMode}
                blockedSelectors={blockedSelectors} iframeRef={iframeRef}
                onToggleBlockMode={() => setIsBlockMode(v => !v)}
                onUndo={handleUndo} onReset={handleReset}
                onDownload={handleDownloadPdf}
                onClearResult={() => setPdfPreview(null)}
                onRemoveSelector={removeSelector}
              />
            </div>
          </div>

          <StepsSection title="Convert a webpage to PDF in 4 steps" steps={STEPS} />
          <FaqSection items={FAQ} />
        </div>

        <Footer />
      </div>

      {toast && <div className={`app-toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default ConvertPage
