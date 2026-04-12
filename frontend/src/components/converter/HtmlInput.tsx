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
    <div className="cvt-preview" style={{ marginTop: 0 }}>
      {mode === 'paste' ? (
        <div className="cvt-input-area">
          <textarea
            className="cvt-textarea"
            value={htmlContent}
            onChange={e => onContentChange(e.target.value)}
            placeholder="Paste or type your HTML code here..."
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
    </div>
  </>
)

export default HtmlInput
