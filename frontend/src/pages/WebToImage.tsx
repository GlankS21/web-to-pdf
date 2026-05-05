import React from 'react'
import ConvertPageLayout from '../components/converter/ConvertPage'
import InputForm from '../components/converter/InputForm'
import ImageSettings from '../components/converter/ImageSettings'
import PreviewArea from '../components/converter/PreviewArea'
import StepsSection from '../components/converter/StepsSection'
import FaqSection from '../components/converter/FaqSection'
import { useUrlToImage } from '../hooks/useUrlToImage'

const STEPS = [
  { num: '01', title: 'Вставьте URL', desc: 'Введите URL страницы, которую хотите снять, и нажмите «Редактировать».' },
  { num: '02', title: 'Настройте параметры', desc: 'Выберите формат изображения (PNG, JPEG, WebP), задайте размеры и качество.' },
  { num: '03', title: 'Отредактируйте элементы', desc: 'Нажмите «Режим блокировки», чтобы скрыть лишние элементы перед снимком.' },
  { num: '04', title: 'Скачайте файл', desc: 'Нажмите «Сделать снимок» и скачайте качественный скриншот за секунды.' },
]

const FAQ = [
  { q: 'Какие форматы изображений поддерживаются?', a: 'Поддерживаются PNG, JPEG и WebP. WebP обычно даёт меньший размер файла, а PNG обеспечивает качество без потерь.' },
  { q: 'Можно ли сделать скриншот всей страницы?', a: 'Да. Инструмент автоматически захватывает всю высоту страницы, а не только видимую область окна браузера.' },
  { q: 'Что делать, если страница долго загружается?', a: 'Тайм-аут составляет 30 секунд. Если страница медленная, попробуйте оптимизировать её или проверьте интернет-соединение.' },
  { q: 'Можно ли убрать отдельные элементы со скриншота?', a: 'Да. Используйте «Режим блокировки», чтобы выбрать и скрыть элементы, которые не нужны на итоговом изображении.' },
]

const WebToImagePage: React.FC = () => {
  const {
    url, urlError, loading, imageUrl, previewHtml, logs,
    options, settingsOpen, iframeRef, imageLayout,
    isBlockMode, blockedSelectors,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setIsBlockMode, handleUndo, handleReset,
    removeSelector, setImageUrl, setImageBlob, setSettingsOpen,
  } = useUrlToImage()

  const hero = (
    <InputForm
      title={<>Сделайте скриншот любой веб-страницы<br />в виде изображения</>}
      subtitle="Введите URL и получите скриншот всей страницы в формате PNG, JPEG или WebP."
      url={url} urlError={urlError} loading={loading}
      previewLabel="Редактировать" convertLabel="Сделать снимок"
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
      <StepsSection title="Скриншот веб-страницы за 4 шага" steps={STEPS} />
      <FaqSection items={FAQ} />
    </>
  )

  return (
    <ConvertPageLayout
      navActive="url-img"
      hero={hero}
      bottomSections={bottomSections}
    >
      {content}
    </ConvertPageLayout>
  )
}

export default WebToImagePage
