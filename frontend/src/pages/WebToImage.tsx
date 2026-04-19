import React from 'react'
import ConvertPageLayout from '../components/converter/ConvertPage'
import InputForm from '../components/converter/InputForm'
import ImageSettings from '../components/converter/ImageSettings'
import PreviewArea from '../components/converter/PreviewArea'
import StepsSection from '../components/converter/StepsSection'
import FaqSection from '../components/converter/FaqSection'
import { useUrlToImage } from '../hooks/useUrlToImage'

const STEPS = [
  { num: '01', title: 'Paste URL', desc: 'Enter the URL of the webpage you want to screenshot and click "Preview".' },
  { num: '02', title: 'Adjust settings', desc: 'Choose image format (PNG, JPEG, WebP), set dimensions, and quality preferences.' },
  { num: '03', title: 'Edit elements', desc: 'Click "Block Mode" to hide unwanted elements before taking the screenshot.' },
  { num: '04', title: 'Download', desc: 'Click "Capture" and download your high-quality screenshot in seconds.' },
]

const FAQ = [
  { q: 'What image formats are supported?', a: 'We support PNG, JPEG, and WebP formats. WebP offers the smallest file size, while PNG provides lossless quality.' },
  { q: 'Can I capture full-page screenshots?', a: 'Yes! Our tool captures the entire webpage height automatically, not just what\'s visible in your browser window.' },
  { q: 'What if the page takes too long to load?', a: 'We have a 30-second timeout. If your page is slow, try optimizing it or check your internet connection.' },
  { q: 'Can I remove specific elements from the screenshot?', a: 'Yes! Use Block Mode to select and hide any elements you don\'t want in the final image.' },
]

const WebToImagePage: React.FC = () => {
  const {
    url, urlError, loading, imageUrl, previewHtml, logs,
    options, settingsOpen, toast, iframeRef, imageLayout,
    isBlockMode, blockedSelectors,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setIsBlockMode, handleUndo, handleReset,
    removeSelector, setImageUrl, setImageBlob, setSettingsOpen,
  } = useUrlToImage()

  const hero = (
    <InputForm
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
      <ImageSettings options={options} onChange={opt} isOpen={settingsOpen} onToggle={() => setSettingsOpen(v => !v)} />
      <PreviewArea
        loading={loading} previewHtml={previewHtml}
        resultUrl={imageUrl} resultType="image"
        logs={logs} isBlockMode={isBlockMode}
        blockedSelectors={blockedSelectors} iframeRef={iframeRef}
        imageFormat={options.format}
        pdfLayout={imageLayout}
        onToggleBlockMode={() => setIsBlockMode(v => !v)}
        onUndo={handleUndo} onReset={handleReset}
        onDownload={handleDownload}
        onClearResult={() => { setImageUrl(null); setImageBlob(null) }}
        onRemoveSelector={removeSelector}
      />
    </>
  )

  const bottomSections = (
    <>
      <StepsSection title="Screenshot any webpage in 4 steps" steps={STEPS} />
      <FaqSection items={FAQ} />
    </>
  )

  return (
    <ConvertPageLayout
      navActive="url-img"
      hero={hero}
      bottomSections={bottomSections}
      toast={toast}
    >
      {content}
    </ConvertPageLayout>
  )
}

export default WebToImagePage
