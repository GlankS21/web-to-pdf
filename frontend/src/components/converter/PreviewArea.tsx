import React from 'react'
import { Ban, Undo, Download } from 'lucide-react'

interface Props {
  loading: string | null
  previewHtml: string | null
  /** For PDF pages: URL to blob for embedding */
  resultUrl: string | null
  /** 'pdf' | 'image' — controls empty state icon/text and download label */
  resultType: 'pdf' | 'image'
  logs: string[]
  isBlockMode: boolean
  blockedSelectors: string[]
  iframeRef: React.RefObject<HTMLIFrameElement | null>
  /** loading key name for the preview action */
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
  <div className="cvt-empty">
    <svg className="cvt-empty-svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
      <rect x="14" y="8" width="44" height="58" rx="4" stroke="currentColor" strokeWidth="2.5" fill="none" strokeDasharray="4 2"/>
      <path d="M44 8v14h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M20 30h28M20 40h22M20 50h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".6"/>
      <path d="M64 48l14 0M70 42l8 6-8 6" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" opacity=".5"/>
      <rect x="68" y="56" width="20" height="26" rx="3" stroke="currentColor" strokeWidth="2" fill="none"/>
      <text x="78" y="74" textAnchor="middle" fontSize="9" fill="currentColor" fontWeight="700" fontFamily="system-ui">PDF</text>
    </svg>
    <div className="cvt-empty-title">No preview yet</div>
    <div className="cvt-empty-sub">Enter a URL above, then click <strong>Edit PDF</strong> to inspect the page, or <strong>Convert</strong> to export directly.</div>
    <div className="cvt-empty-hint">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.5"/><path d="M6 4v4M6 3v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
      Settings are always visible on the left
    </div>
  </div>
)

const EmptyStateImage = () => (
  <div className="cvt-empty">
    <svg className="cvt-empty-svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
      <rect x="8" y="16" width="64" height="52" rx="4" stroke="currentColor" strokeWidth="2.5" fill="none" strokeDasharray="4 2"/>
      <circle cx="28" cy="34" r="7" stroke="currentColor" strokeWidth="2" opacity=".6"/>
      <path d="M8 52l18-14 14 14 12-10 18 22" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5"/>
      <rect x="64" y="54" width="24" height="28" rx="4" fill="none" stroke="currentColor" strokeWidth="2"/>
      <circle cx="76" cy="62" r="3" stroke="currentColor" strokeWidth="1.5"/>
      <path d="M68 72l5-4 4 4 6-6 5 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".6"/>
    </svg>
    <div className="cvt-empty-title">No screenshot yet</div>
    <div className="cvt-empty-sub">Enter a URL and click <strong>Preview</strong> to inspect, or <strong>Capture</strong> to screenshot directly.</div>
    <div className="cvt-empty-hint">
      <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.5"/><path d="M6 4v4M6 3v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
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
    <div className="cvt-main">
      {/* toolbar */}
      {(previewHtml || resultUrl) && (
        <div className="cvt-main-bar">
          {previewHtml && (
            <>
              <button className={`btn-sm ${isBlockMode ? 'active' : ''}`} onClick={onToggleBlockMode}>
                <Ban size={13} strokeWidth={1.5} /> {isBlockMode ? 'Blocking' : 'Hide elements'}
              </button>
              <button className="btn-sm" onClick={onUndo} disabled={!blockedSelectors.length}><Undo size={13} strokeWidth={1.5} /> Undo</button>
              <button className="btn-sm" onClick={onReset} disabled={!blockedSelectors.length}>Reset</button>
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

      {/* blocked selector chips */}
      {blockedSelectors.length > 0 && (
        <div className="tool-chips">
          {blockedSelectors.map((sel, i) => (
            <div className="tool-chip" key={i} title={sel}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{sel}</span>
              <button className="tool-chip-rm" onClick={() => onRemoveSelector(sel)}>×</button>
            </div>
          ))}
        </div>
      )}

      {/* status bar */}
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

      {/* content */}
      <div className="cvt-preview">
        {loading === previewLoadingKey ? (
          <div className="tool-logs">
            <div className="tool-logs-title"><span className="app-spinner" /> Loading page…</div>
            {logs.length > 0 && (
              <div className="tool-logs-list">
                {logs.map((l, i) => <div key={i} className="tool-log-line">{l}</div>)}
              </div>
            )}
          </div>
        ) : previewHtml ? (
          <div className="tool-iframe-wrap">
            {isBlockMode && (
              <>
                <div className="tool-block-overlay" />
                <div className="tool-block-hint">● Click any element to hide it</div>
              </>
            )}
            <iframe
              ref={iframeRef}
              srcDoc={previewHtml}
              sandbox="allow-same-origin"
              className="tool-iframe"
              style={{ width: '480px', margin: '0 auto', display: 'block' }}
              title="Page Preview"
            />
          </div>
        ) : resultUrl ? (
          resultType === 'pdf'
            ? <iframe src={resultUrl} className="tool-iframe" title="PDF Preview" />
            : <div className="cvt-img-wrap"><img src={resultUrl} className="cvt-img" alt="Screenshot" /></div>
        ) : (
          resultType === 'pdf' ? <EmptyStatePdf /> : <EmptyStateImage />
        )}
      </div>
    </div>
  )
}

export default PreviewArea
