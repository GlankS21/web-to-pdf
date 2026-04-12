import React from 'react'
import { IcoDownload } from './icons'

interface HtmlHeroProps {
  mode: 'paste' | 'upload'
  htmlContent: string
  loading: boolean
  onModeChange: (m: 'paste' | 'upload') => void
  onContentChange: (v: string) => void
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  onConvert: () => void
}

const HtmlHero: React.FC<HtmlHeroProps> = ({
  mode, htmlContent, loading,
  onModeChange, onContentChange, onFileUpload, onConvert,
}) => (
  <div className="cvt-hero">
    <div className="cvt-hero-inner">
      <h1 className="cvt-hero-title">Convert HTML<br />to a PDF document</h1>
      <p className="cvt-hero-sub">Paste or upload HTML markup and convert it to a professional PDF in seconds.</p>

      <div className="cvt-hero-bar">
        <div className="cvt-input-row">
          <div className="tool-mode">
            <button
              className={`tool-mode-btn ${mode === 'paste' ? 'active' : ''}`}
              onClick={() => onModeChange('paste')}
            >
              Paste HTML
            </button>
            <button
              className={`tool-mode-btn ${mode === 'upload' ? 'active' : ''}`}
              onClick={() => onModeChange('upload')}
            >
              Upload File
            </button>
          </div>

          <button
            className="btn-primary"
            onClick={onConvert}
            disabled={loading || !htmlContent.trim()}
            style={{ padding: '6px 16px', marginLeft: 'auto' }}
          >
            {loading ? <span className="app-spinner" /> : <IcoDownload />}
            {loading ? 'Generating…' : 'Export PDF'}
          </button>
        </div>
      </div>
    </div>
  </div>
)

export default HtmlHero
