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
  { num: '01', title: 'Введите HTML', desc: 'Вставьте HTML-код напрямую или загрузите HTML-файл. Также можно использовать CSS и JavaScript.' },
  { num: '02', title: 'Настройте PDF', desc: 'Задайте размер страницы, поля, ориентацию и добавьте колонтитулы при необходимости.' },
  { num: '03', title: 'Добавьте медиа', desc: 'Загрузите изображения или вставьте их прямо в HTML. При необходимости подключите шрифты и ресурсы.' },
  { num: '04', title: 'Сгенерируйте PDF', desc: 'Нажмите «Экспорт PDF» и скачайте файл. Перед сохранением можно посмотреть предпросмотр.' },
]

const FAQ = [
  { q: 'Можно ли использовать CSS в HTML?', a: 'Да. Встроенный CSS и теги <style> полностью поддерживаются. Внешние таблицы стилей работают при указании полных URL.' },
  { q: 'Поддерживаются ли пользовательские колонтитулы с HTML?', a: 'Да, верхний и нижний колонтитулы принимают HTML-контент. Можно вставлять номера страниц через {page} и общее число страниц через {pageCount}.' },
  { q: 'Что насчёт JavaScript в HTML?', a: 'JavaScript выполняется во время генерации PDF. Убедитесь, что скрипты не требуют взаимодействия с пользователем или внешних API.' },
  { q: 'Можно ли встроить изображения в PDF?', a: 'Да. Используйте data URL в base64 или загружайте файлы изображений. Поддерживаются распространённые форматы (PNG, JPEG, WebP).' },
]

const HtmlToPdfPage: React.FC = () => {
  const {
    mode, setMode, htmlContent, setHtmlContent, fileName,
    loading, pdfPreview, setPdfPreview, options, headerFooter,
    setHeaderFooter, settingsOpen, mediaItems,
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
                <Download size={14} strokeWidth={1.5} /> Скачать PDF
              </button>
              <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={() => setPdfPreview(null)}>
                Редактировать HTML
              </button>
            </>
          )}
        </div>

        {pdfPreview && (
          <div className="tool-status">
            <span className="tool-status-dot active" />
            PDF сгенерирован — нажмите «Скачать» для сохранения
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
                    Предпросмотр страницы (A4 с полями)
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
      <StepsSection title="Преобразование HTML в PDF за 4 шага" steps={STEPS} />
      <FaqSection items={FAQ} />
    </>
  )

  return (
    <ConvertPageLayout navActive="html-pdf" hero={hero} bottomSections={bottomSections}>
      {content}
    </ConvertPageLayout>
  )
}

export default HtmlToPdfPage
