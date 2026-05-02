import React, { useRef, useState, useEffect } from 'react'
import { Ban, Undo, Download, FileText, Image as ImageIcon, Info } from 'lucide-react'
import type { PdfLayout } from '@/hooks/useUrlToPdf'

interface Props {
  loading: string | null
  previewHtml: string | null
  resultUrl: string | null
  resultType: 'pdf' | 'image'
  logs: string[]
  isBlockMode: boolean
  blockedSelectors: string[]
  iframeRef: React.RefObject<HTMLIFrameElement | null>
  previewLoadingKey?: string
  downloadLabel?: string
  imageFormat?: string
  pdfLayout?: PdfLayout
  onToggleBlockMode: () => void
  onUndo: () => void
  onReset: () => void
  onDownload: () => void
  onClearResult: () => void
  onRemoveSelector: (sel: string) => void
}

const EmptyStatePdf = () => (
  <div className="preview-empty">
    <FileText className="preview-empty-svg" size={96} strokeWidth={1.5} />
    <p style={{fontWeight: '600'}}>Предпросмотр пока недоступен</p>
    <p className="desc" style={{maxWidth: '372px'}}>Введите URL выше, затем нажмите <strong>Редактировать PDF</strong>, чтобы просмотреть страницу, или <strong>Конвертировать</strong> для прямого экспорта.</p>
    <div className="preview-empty-hint">
      <Info size={12} strokeWidth={1.5} style={{ display: 'inline-block', marginRight: 4 }} />
      Настройки всегда отображаются слева
    </div>
  </div>
)

const EmptyStateImage = () => (
  <div className="preview-empty">
    <ImageIcon className="preview-empty-svg" size={96} strokeWidth={1.5} />
    <p style={{fontWeight: '600'}}>Скриншот пока недоступен</p>
    <p className="desc" style={{maxWidth: '372px'}}>Введите URL и нажмите <strong>Предпросмотр</strong> для проверки, либо <strong>Сделать снимок</strong> для захвата сразу.</p>
    <div className="preview-empty-hint">
      <Info size={12} strokeWidth={1.5} style={{ display: 'inline-block', marginRight: 4 }} />
      Формат и качество настраиваются слева
    </div>
  </div>
)

const PreviewArea: React.FC<Props> = ({
  loading, previewHtml, resultUrl, resultType, logs,
  isBlockMode, blockedSelectors, iframeRef,
  previewLoadingKey = 'preview',
  downloadLabel, imageFormat, pdfLayout,
  onToggleBlockMode, onUndo, onReset, onDownload, onClearResult, onRemoveSelector,
}) => {
  const mainRef = useRef<HTMLDivElement>(null)
  const outerRef  = useRef<HTMLDivElement>(null)
  const [containerW, setContainerW] = useState(0)
  const [frameMetrics, setFrameMetrics] = useState<Record<string, { w: number; h: number }>>({})
  const [imageZoom, setImageZoom] = useState(1)

  const paperW = pdfLayout?.paperW ?? 794
  const mTop   = pdfLayout?.mTop   ?? 76
  const mBottom = pdfLayout?.mBottom ?? 76
  const mLeft   = pdfLayout?.mLeft  ?? 38
  const printableW = pdfLayout?.printableW ?? 718
  const paperH = pdfLayout?.paperH ?? 1123
  const printableH = Math.max(1, paperH - mTop - mBottom)
  const frameKey = `${previewHtml ? '1' : '0'}-${paperW}-${paperH}-${printableW}`
  const frameMetric = frameMetrics[frameKey]
  const iframeContentW = frameMetric?.w ?? printableW
  const sideGutter = 12
  const scale = containerW > 0 ? Math.min(1, (containerW - sideGutter * 2) / paperW) : 1
  const iframeFitScale = iframeContentW > 0 ? Math.min(1, printableW / iframeContentW) : 1
  const iframeViewportH = Math.max(1, printableH / iframeFitScale)
  
  const handleIframeLoad = () => {
    try {
      const doc = iframeRef.current?.contentDocument
      if (!doc) return
      let vpMeta = doc.querySelector('meta[name="viewport"]') as HTMLMetaElement | null
      if (!vpMeta) {
        vpMeta = doc.createElement('meta') as HTMLMetaElement
        vpMeta.setAttribute('name', 'viewport')
        doc.head?.insertBefore(vpMeta, doc.head.firstChild)
      }
      vpMeta.setAttribute('content', `width=${printableW}, initial-scale=1`)

      if (!doc.getElementById('__preview_fit_guard')) {
        const style = doc.createElement('style')
        style.id = '__preview_fit_guard'
        style.textContent = `
          html, body { max-width: 100% !important; overflow-x: hidden !important; }
          img, video, canvas, svg, iframe, table, pre { max-width: 100% !important; }
        `
        doc.head.appendChild(style)
      }

      const syncSize = () => {
        // Use iframe viewport width to avoid shrinking caused by off-canvas elements
        const w = Math.max(
          iframeRef.current?.contentWindow?.innerWidth || 0,
          doc.documentElement.clientWidth || 0,
          doc.body?.clientWidth || 0,
          printableW,
        )
        const h = Math.max(
          doc.documentElement.scrollHeight || 0,
          doc.documentElement.clientHeight || 0,
          doc.body?.scrollHeight || 0,
          doc.body?.clientHeight || 0,
        )
        if (w && w > 0 && h && h > 0) {
          setFrameMetrics(prev => {
            const current = prev[frameKey]
            if (current?.w === w && current?.h === h) return prev
            return { ...prev, [frameKey]: { w, h } }
          })
        }
      }
      syncSize()
      requestAnimationFrame(syncSize)
      setTimeout(syncSize, 250)
      setTimeout(syncSize, 900)
    } catch {
      // ignore iframe measurement errors
    }
  }

  useEffect(() => {
    const el = mainRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      setContainerW(entry.contentRect.width)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const pageNaturalH = paperH

  const hasContent = !!(previewHtml || resultUrl || loading)
  const dl = downloadLabel ?? (resultType === 'pdf' ? 'Скачать PDF' : `Скачать ${(imageFormat ?? 'PNG').toUpperCase()}`)

  return (
    <div className="preview-main" ref={mainRef}>
      {(previewHtml || resultUrl) && (
        <div className="preview-bar">
          {previewHtml && (
            <>
              <button className={`btn-tertiary ${isBlockMode ? 'active' : ''}`} onClick={onToggleBlockMode}>
                <Ban size={13} strokeWidth={1.5} /> {isBlockMode ? 'Режим блокировки' : 'Скрыть элементы'}
              </button>
              <button className="btn-tertiary" onClick={onUndo} disabled={!blockedSelectors.length}><Undo size={13} strokeWidth={1.5} /> Отменить</button>
              <button className="btn-tertiary" onClick={onReset} disabled={!blockedSelectors.length}>Сбросить</button>
              {blockedSelectors.length > 0 && (
                <span style={{ fontSize: 12, color: 'var(--c-danger)', marginLeft: 2 }}>Скрыто: {blockedSelectors.length}</span>
              )}
            </>
          )}
          {resultUrl && (
            <>
              {resultType === 'image' && (
                <>
                  <button className="btn-tertiary" onClick={() => setImageZoom(z => Math.max(0.25, +(z - 0.1).toFixed(2)))}>
                    -
                  </button>
                  <button className="btn-tertiary" onClick={() => setImageZoom(1)}>
                    {Math.round(imageZoom * 100)}%
                  </button>
                  <button className="btn-tertiary" onClick={() => setImageZoom(z => Math.min(4, +(z + 0.1).toFixed(2)))}>
                    +
                  </button>
                </>
              )}
              <button className="btn-primary" style={{ padding: '6px 14px' }} onClick={onDownload}>
                <Download size={14} strokeWidth={1.5} /> {dl}
              </button>
              <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={onClearResult}>
                Очистить
              </button>
            </>
          )}
        </div>
      )}

      {blockedSelectors.length > 0 && (
        <div className="hidden-elements">
          {blockedSelectors.map((sel, i) => (
            <div className="hidden-element" key={i} title={sel}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sel}</span>
              <button onClick={() => onRemoveSelector(sel)}>×</button>
            </div>
          ))}
        </div>
      )}

      {hasContent && (
        <div className="tool-status">
          <span className={`tool-status-dot ${loading ? 'loading' : previewHtml ? (isBlockMode ? 'blocking' : 'active') : 'active'}`} />
          {loading === previewLoadingKey
            ? (logs.length > 0 ? logs[logs.length - 1] : 'Подключение…')
            : loading
            ? `${resultType === 'pdf' ? 'Генерация PDF' : 'Захват'}…`
            : previewHtml
            ? (isBlockMode ? 'Режим блокировки — нажмите на элементы, чтобы скрыть' : 'Предпросмотр загружен')
            : `${resultType === 'pdf' ? 'PDF' : 'Изображение'} готово — нажмите «Скачать»`
          }
        </div>
      )}

      {loading === previewLoadingKey ? (
        <div className="preview-logs">
          <p><span className="app-spinner" /> Загрузка страницы…</p>
          {logs.length > 0 && (
            <div className="preview-logs-list">
              {logs.map((l, i) => <p key={i} className="desc">{l}</p>)}
            </div>
          )}
        </div>
      ) : previewHtml ? (
        <div className="preview-a4-outer" ref={outerRef}>
          {/* scale-compensating wrapper so scroll height is correct */}
          <div style={{
            margin: `${sideGutter}px auto`,
            width: paperW * scale,
            height: pageNaturalH * scale,
            flexShrink: 0,
            overflow: 'hidden',
          }}>
            <div
              className="preview-a4-page"
              style={{
                position: 'relative',
                width: paperW,
                overflow: 'hidden',
                transformOrigin: 'top left',
                transform: `scale(${scale})`,
              }}
            >
              {isBlockMode && <div className="preview-block-overlay" />}
              <div style={{ paddingTop: mTop, paddingBottom: mBottom }}>
                <div
                  style={{
                    marginLeft: mLeft,
                    width: printableW,
                    height: printableH,
                    overflow: 'hidden',
                  }}
                >
                <iframe
                  key={frameKey}
                  ref={iframeRef}
                  srcDoc={previewHtml}
                  sandbox="allow-scripts allow-same-origin"
                  scrolling="yes"
                  onLoad={handleIframeLoad}
                  style={{
                    display: 'block',
                    width: iframeContentW,
                    height: iframeViewportH,
                    border: 'none',
                    overflow: 'auto',
                    transform: `scale(${iframeFitScale})`,
                    transformOrigin: 'top left',
                  }}
                />
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : resultUrl ? (
        resultType === 'pdf'
          ? <iframe src={resultUrl} className="preview-iframe" style={{ height: '100%', width: '100%', border: 'none', display: 'block' }} />
          : (
            <div className="preview-image-result-wrap">
              <div className="preview-image-result-stage">
                <img
                  src={resultUrl}
                  alt="Скриншот"
                  className="preview-image-result"
                  style={{ width: `${Math.max(20, imageZoom * 100)}%` }}
                />
              </div>
            </div>
          )
      ) : (
        resultType === 'pdf' ? <EmptyStatePdf /> : <EmptyStateImage />
      )}
    </div>
  )
}

export default PreviewArea
