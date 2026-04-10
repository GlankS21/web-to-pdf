import React from 'react'
import { IcoUpload } from './icons'

type MediaItem = { type: 'img'; src: string } | { type: 'svg'; content: string }

interface Props {
  mode: 'paste' | 'upload'
  htmlContent: string
  fileName: string
  mediaItems: MediaItem[]
  onModeChange: (m: 'paste' | 'upload') => void
  onContentChange: (v: string) => void
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

const HtmlInput: React.FC<Props> = ({
  mode, htmlContent, fileName, mediaItems,
  onModeChange, onContentChange, onFileUpload,
}) => (
  <>
    <div className="tool-mode">
      <button className={`tool-mode-btn ${mode === 'paste' ? 'active' : ''}`} onClick={() => onModeChange('paste')}>
        Paste HTML
      </button>
      <button className={`tool-mode-btn ${mode === 'upload' ? 'active' : ''}`} onClick={() => onModeChange('upload')}>
        Upload File
      </button>
    </div>

    <div className="cvt-preview" style={{ marginTop: 0 }}>
      {mode === 'paste' ? (
        <div className="cvt-input-area">
          <textarea
            className="cvt-textarea"
            value={htmlContent}
            onChange={e => onContentChange(e.target.value)}
            placeholder={'<!DOCTYPE html>\n<html>\n  <head>\n    <meta charset="utf-8">\n    <title>Document</title>\n  </head>\n  <body>\n    <h1>Hello World</h1>\n  </body>\n</html>'}
            spellCheck={false}
          />
          {mediaItems.length > 0 && (
            <div className="cvt-media-grid">
              {mediaItems.map((item, i) => (
                <div className="cvt-media-card" key={i}>
                  {item.type === 'img'
                    ? <img src={item.src} alt="" loading="lazy" />
                    : <div className="cvt-media-card-svg" dangerouslySetInnerHTML={{ __html: item.content }} />
                  }
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <label className="cvt-upload-zone">
          <input type="file" accept=".html,.htm" onChange={onFileUpload} />
          <IcoUpload />
          <div className="cvt-upload-text">
            {fileName ? (
              <span className="cvt-upload-name">✓ {fileName}</span>
            ) : (
              <>
                <strong>Click to upload</strong> or drag & drop<br />
                <span style={{ fontSize: 12, color: 'var(--c-text-subtle)' }}>.html or .htm — max 5 MB</span>
              </>
            )}
          </div>
        </label>
      )}

      {!htmlContent.trim() && mode === 'paste' && (
        <div className="cvt-empty" style={{ position: 'absolute', inset: 0, background: 'var(--c-surface)', zIndex: 1 }}>
          <svg className="cvt-empty-svg" width="96" height="96" viewBox="0 0 96 96" fill="none">
            <rect x="16" y="10" width="48" height="62" rx="4" stroke="currentColor" strokeWidth="2.5" fill="none" strokeDasharray="4 2"/>
            <path d="M50 10v16h14" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
            <path d="M24 34h24M24 44h18M24 54h12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" opacity=".5"/>
            <path d="M72 20l-6 8 6 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".4"/>
            <path d="M82 20l6 8-6 8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" opacity=".4"/>
          </svg>
          <div className="cvt-empty-title">Paste your HTML above</div>
          <div className="cvt-empty-sub">Type or paste HTML markup, or switch to Upload to load an .html file.</div>
          <div className="cvt-empty-hint">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><circle cx="6" cy="6" r="5" stroke="currentColor" strokeWidth="1.5"/><path d="M6 4v4M6 3v.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/></svg>
            PDF settings on the left
          </div>
        </div>
      )}
    </div>
  </>
)

export default HtmlInput
