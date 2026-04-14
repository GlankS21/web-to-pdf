import React from 'react'
import { Link, Eye, Download, Camera } from 'lucide-react'

interface ConvertHeroProps {
  title: React.ReactNode
  subtitle: string
  url: string
  urlError: string | null
  loading: string | null
  previewLabel?: string
  convertLabel?: string
  previewLoadingKey?: string
  convertLoadingKey?: string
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
  <div className="content-hero">
    <h1>{title}</h1>
    <p>{subtitle}</p>
    <div className="content-input">
      <div className={`content-url${urlError ? ' err' : ''}`}>
        <span className="cvt-url-pfx"><Link size={18} strokeWidth={1.5} /></span>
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
        {loading === previewLoadingKey ? <span className="app-spinner" /> : <Eye size={14} strokeWidth={1.5} />}
        {previewLabel}
      </button>

      <button className="btn-primary" onClick={onConvert} disabled={!!loading}>
        {loading === convertLoadingKey
          ? <span className="app-spinner" />
          : captureMode ? <Camera size={14} strokeWidth={1.5} /> : <Download size={14} strokeWidth={1.5} />
        }
        {convertLabel}
      </button>
    </div>

    {urlError && <div className="content-hero-err">⚠ {urlError}</div>}
  </div>
)

export default ConvertHero
