import React from 'react'
import { Ban, Undo, Download, FileText, Image as ImageIcon, Info } from 'lucide-react'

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
    <p style={{fontWeight: '600'}}>No preview yet</p>
    <p className="desc" style={{maxWidth: '372px'}}>Enter a URL above, then click <strong>Edit PDF</strong> to inspect the page, or <strong>Convert</strong> to export directly.</p>
    <div className="preview-empty-hint">
      <Info size={12} strokeWidth={1.5} style={{ display: 'inline-block', marginRight: 4 }} />
      Settings are always visible on the left
    </div>
  </div>
)

const EmptyStateImage = () => (
  <div className="preview-empty">
    <ImageIcon className="preview-empty-svg" size={96} strokeWidth={1.5} />
    <p style={{fontWeight: '600'}}>No screenshot yet</p>
    <p className="desc" style={{maxWidth: '372px'}}>Enter a URL and click <strong>Preview</strong> to inspect, or <strong>Capture</strong> to screenshot directly.</p>
    <div className="preview-empty-hint">
      <Info size={12} strokeWidth={1.5} style={{ display: 'inline-block', marginRight: 4 }} />
      Output format & quality on the left
    </div>
  </div>
)

const PreviewArea: React.FC<Props> = ({
  loading, previewHtml, resultUrl, resultType, logs,
  isBlockMode, blockedSelectors, iframeRef,
  previewLoadingKey = 'preview',
  downloadLabel, imageFormat,
  onToggleBlockMode, onUndo, onReset, onDownload, onClearResult, onRemoveSelector,
}) => {
  const hasContent = !!(previewHtml || resultUrl || loading)
  const dl = downloadLabel ?? (resultType === 'pdf' ? 'Download PDF' : `Download ${(imageFormat ?? 'PNG').toUpperCase()}`)

  return (
    <div className="preview-main">
      {(previewHtml || resultUrl) && (
        <div className="preview-bar">
          {previewHtml && (
            <>
              <button className={`btn-tertiary ${isBlockMode ? 'active' : ''}`} onClick={onToggleBlockMode}>
                <Ban size={13} strokeWidth={1.5} /> {isBlockMode ? 'Blocking' : 'Hide elements'}
              </button>
              <button className="btn-tertiary" onClick={onUndo} disabled={!blockedSelectors.length}><Undo size={13} strokeWidth={1.5} /> Undo</button>
              <button className="btn-tertiary" onClick={onReset} disabled={!blockedSelectors.length}>Reset</button>
              {blockedSelectors.length > 0 && (
                <span style={{ fontSize: 12, color: 'var(--c-danger)', marginLeft: 2 }}>{blockedSelectors.length} hidden</span>
              )}
            </>
          )}
          {resultUrl && (
            <>
              <button className="btn-primary" style={{ padding: '6px 14px' }} onClick={onDownload}>
                <Download size={14} strokeWidth={1.5} /> {dl}
              </button>
              <button className="btn-secondary" style={{ padding: '6px 14px' }} onClick={onClearResult}>
                Clear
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
            ? (logs.length > 0 ? logs[logs.length - 1] : 'Connecting…')
            : loading
            ? `${resultType === 'pdf' ? 'Generating PDF' : 'Capturing'}…`
            : previewHtml
            ? (isBlockMode ? 'Block mode — click elements to hide' : 'Preview loaded')
            : `${resultType === 'pdf' ? 'PDF' : 'Image'} ready — click Download to save`
          }
        </div>
      )}

      {loading === previewLoadingKey ? (
        <div className="preview-logs">
          <p><span className="app-spinner" /> Loading page…</p>
          {logs.length > 0 && (
            <div className="preview-logs-list">
              {logs.map((l, i) => <p key={i} className="desc">{l}</p>)}
            </div>
          )}
        </div>
      ) : previewHtml ? (
        <div className="preview-iframe-wrap">
          {isBlockMode && ( <div className="preview-block-overlay" />)}
          <iframe ref={iframeRef} srcDoc={previewHtml} sandbox="allow-same-origin" className="preview-iframe"/>
        </div>
      ) : resultUrl ? (
        resultType === 'pdf'
          ? <iframe src={resultUrl} className="preview-iframe"/>
          : <div><img src={resultUrl} alt="Screenshot" /></div>
      ) : (
        resultType === 'pdf' ? <EmptyStatePdf /> : <EmptyStateImage />
      )}
    </div>
  )
}

export default PreviewArea
