import React from 'react'
import ConvertPageLayout from '../components/converter/ConvertPageLayout'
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

  const hero = (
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
  )

  const content = (
    <>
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
    </>
  )

  return (
    <ConvertPageLayout
      navActive="url-img"
      hero={hero}
      toast={toast}
    >
      {content}
    </ConvertPageLayout>
  )
}

export default WebToImagePage
