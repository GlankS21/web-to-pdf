import React from 'react'
import ConvertPageLayout from '../components/converter/ConvertPage'
import InputForm from '../components/converter/InputForm'
import PdfSettings from '../components/converter/PdfSettings'
import PreviewArea from '../components/converter/PreviewArea'
import StepsSection from '../components/converter/StepsSection'
import FaqSection from '../components/converter/FaqSection'
import { useUrlToPdf } from '../hooks/useUrlToPdf'

const STEPS = [
  { num: '01', title: 'Вставьте URL', desc: 'Скопируйте URL веб-страницы, которую хотите конвертировать, и вставьте его в поле ввода.' },
  { num: '02', title: 'Настройте параметры', desc: 'Нажмите «Настройки», чтобы изменить формат бумаги, поля, масштаб и другие параметры вывода.' },
  { num: '03', title: 'Отредактируйте макет', desc: 'Нажмите «Редактировать PDF», чтобы просмотреть страницу и скрыть лишние элементы перед экспортом.' },
  { num: '04', title: 'Экспорт', desc: 'Дождитесь начала конвертации файла. Процесс завершится в течение нескольких секунд.' },
]

const FAQ = [
  { q: 'Почему конвертация занимает много времени?', a: 'Наш движок ждёт полной загрузки страницы, включая JavaScript, CSS и изображения. Если страница рендерит элементы динамически, время ожидания увеличивается.' },
  { q: 'Почему PDF выглядит иначе, чем в браузере?', a: 'Мы используем движок на базе Chromium. Включите «Печать фона» в настройках макета, чтобы добавить фоновые цвета и изображения.' },
  { q: 'Почему часть страницы обрезается в PDF?', a: 'Попробуйте изменить формат бумаги или отключить альбомную ориентацию. Большинство страниц HTML5 корректно конвертируются с настройками по умолчанию.' },
  { q: 'Вместо контента отображается страница входа. Почему?', a: 'Страница требует авторизации. Наш конвертер не может войти за вас. Убедитесь, что URL ведёт на публично доступную страницу.' },
]

const ConvertPage: React.FC = () => {
  const {
    url, urlError, loading, pdfPreview, previewHtml, logs,
    options, headerFooter, iframeRef, settingsOpen,
    isBlockMode, blockedSelectors, pdfLayout,
    handleUrlChange, handleLoadPreview, handleGeneratePdf,
    handleDownloadPdf, opt, setHeaderFooter, handleLogoUpload,
    setIsBlockMode, handleUndo, handleReset, removeSelector, setPdfPreview, setSettingsOpen,
  } = useUrlToPdf()

  const hero = (
    <InputForm
      title={<>Преобразуйте любую веб-страницу<br />в PDF-документ</>}
      subtitle="Вставьте URL, настройте макет, скройте лишние элементы и экспортируйте аккуратный PDF за секунды."
      url={url} urlError={urlError} loading={loading}
      previewLabel="Редактировать PDF" convertLabel="Конвертировать"
      previewLoadingKey="preview" convertLoadingKey="pdf"
      onUrlChange={handleUrlChange}
      onPreview={handleLoadPreview}
      onConvert={handleGeneratePdf}
    />
  )

  const content = (
    <>
      <PdfSettings options={options} headerFooter={headerFooter} onChange={opt} onHeaderFooterChange={setHeaderFooter} onLogoUpload={handleLogoUpload} isOpen={settingsOpen} onToggle={() => setSettingsOpen(v => !v)}
      />
      <PreviewArea
        loading={loading} previewHtml={previewHtml}
        resultUrl={pdfPreview} resultType="pdf"
        logs={logs} isBlockMode={isBlockMode}
        blockedSelectors={blockedSelectors} iframeRef={iframeRef}
        pdfLayout={pdfLayout}
        onToggleBlockMode={() => setIsBlockMode(v => !v)}
        onUndo={handleUndo} onReset={handleReset}
        onDownload={handleDownloadPdf}
        onClearResult={() => setPdfPreview(null)}
        onRemoveSelector={removeSelector}
      />
    </>
  )

  const bottomSections = (
    <>
      <StepsSection title="Преобразование веб-страницы в PDF за 4 шага" steps={STEPS} />
      <FaqSection items={FAQ} />
    </>
  )

  return (
    <ConvertPageLayout navActive="url-pdf" hero={hero} bottomSections={bottomSections}>
      {content}
    </ConvertPageLayout>
  )
}

export default ConvertPage
