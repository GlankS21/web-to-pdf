import React from 'react'
import { IcoLink, IcoEye, IcoDownload, IcoCapture } from './icons'

interface ConvertHeroProps {
  title: React.ReactNode
  subtitle: string
  url: string
  urlError: string | null
  loading: string | null
  /** label for the preview/edit button */
  previewLabel?: string
  /** label for the convert/capture button */
  convertLabel?: string
  /** loading key that matches the preview action */
  previewLoadingKey?: string
  /** loading key that matches the convert action */
  convertLoadingKey?: string
  /** show camera icon instead of download on convert button */
  captureMode?: boolean
  onUrlChange: (v: string) => void
  onPreview: () => void
  onConvert: () => void
}

const ConvertHero: React.FC<ConvertHeroProps> = ({
  title, subtitle, url, urlError, loading,
  previewLabel = 'Edit PDF', convertLabel = 'Convert',
  previewLoadingKey = 'preview', convertLoadingKey = 'pdf',
  captureMode = false,
  onUrlChange, onPreview, onConvert,
}) => (
  <div className="cvt-hero">
    <div className="cvt-hero-inner">
      <h1 className="cvt-hero-title">{title}</h1>
      <p className="cvt-hero-sub">{subtitle}</p>

      <div className="cvt-hero-bar">
        <div className="cvt-input-row">
          <div className={`cvt-url-box${urlError ? ' err' : ''}`}>
            <span className="cvt-url-pfx"><IcoLink /></span>
            <input
              className="cvt-url-input"
              value={url}
              onChange={e => onUrlChange(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && onPreview()}
              placeholder="https://example.com"
              spellCheck={false}
              maxLength={2048}
            />
            {url && (
              <button className="cvt-url-clear" onClick={() => onUrlChange('')}>×</button>
            )}
          </div>

          <button className="btn-secondary" onClick={onPreview} disabled={!!loading}>
            {loading === previewLoadingKey ? <span className="app-spinner" /> : <IcoEye />}
            {previewLabel}
          </button>

          <button className="btn-primary" onClick={onConvert} disabled={!!loading}>
            {loading === convertLoadingKey
              ? <span className="app-spinner" />
              : captureMode ? <IcoCapture /> : <IcoDownload />
            }
            {convertLabel}
          </button>
        </div>

        {urlError && <div className="cvt-hero-err">⚠ {urlError}</div>}
      </div>
    </div>
  </div>
)

export default ConvertHero
