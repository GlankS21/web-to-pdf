import React from 'react'
import NavBar from '../components/NavBar'
import Footer from '../components/Footer'
import ConvertHero from '../components/converter/ConvertHero'
import ImageSettingsPanel from '../components/converter/ImageSettingsPanel'
import PreviewArea from '../components/converter/PreviewArea'
import { useUrlToImage } from '../hooks/useUrlToImage'

const WebToImagePage: React.FC = () => {
  const {
    url, urlError, loading, imageUrl, previewHtml, logs,
    options, toast, iframeRef,
    isBlockMode, blockedSelectors,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setIsBlockMode, handleUndo, handleReset,
    removeSelector, setImageUrl, setImageBlob,
  } = useUrlToImage()

  return (
    <>
      <div className="cvt-page">
        <NavBar active="url-img" />

        <ConvertHero
          title={<>Screenshot any webpage<br />as an image</>}
          subtitle="Enter a URL and capture a full-page screenshot in PNG, JPEG, or WebP format."
          url={url} urlError={urlError} loading={loading}
          previewLabel="Preview" convertLabel="Capture"
          previewLoadingKey="preview" convertLoadingKey="capture"
          captureMode
          onUrlChange={handleUrlChange}
          onPreview={handleLoadPreview}
          onConvert={handleCapture}
        />

        <div className="cvt-center">
          <div className="cvt-card">
            <div className="cvt-body">
              <ImageSettingsPanel options={options} onChange={opt} />
              <PreviewArea
                loading={loading} previewHtml={previewHtml}
                resultUrl={imageUrl} resultType="image"
                logs={logs} isBlockMode={isBlockMode}
                blockedSelectors={blockedSelectors} iframeRef={iframeRef}
                imageFormat={options.format}
                onToggleBlockMode={() => setIsBlockMode(v => !v)}
                onUndo={handleUndo} onReset={handleReset}
                onDownload={handleDownload}
                onClearResult={() => { setImageUrl(null); setImageBlob(null) }}
                onRemoveSelector={removeSelector}
              />
            </div>
          </div>
        </div>

        <Footer />
      </div>

      {toast && <div className={`app-toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default WebToImagePage
