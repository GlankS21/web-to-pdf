import React from 'react'
import { Download } from 'lucide-react'

interface HtmlToPDFProps {
  mode: 'paste' | 'upload'
  htmlContent: string
  loading: boolean
  onModeChange: (m: 'paste' | 'upload') => void
  onConvert: () => void
}

const HtmlToPDF: React.FC<HtmlToPDFProps> = ({
  mode, htmlContent, loading,
  onModeChange, onConvert,
}) => (
  <div className="content-hero">
    <h1>Convert HTML<br />to a PDF document</h1>
    <p>Paste or upload HTML markup and convert it to a professional PDF in seconds.</p>
    <div className="content-input">
      <button className={`btn-secondary ${mode === 'paste' ? 'active' : ''}`} onClick={() => onModeChange('paste')}>
        Paste HTML
      </button>
      <button className={`btn-secondary ${mode === 'upload' ? 'active' : ''}`} onClick={() => onModeChange('upload')}>
        Upload File
      </button>
      <button className="btn-primary" onClick={onConvert} disabled={loading || !htmlContent.trim()}>
        {loading ? <span className="app-spinner" /> : <Download size={14} strokeWidth={1.5} />}
        {loading ? 'Generating…' : 'Export PDF'}
      </button>
    </div>
  </div>
)

export default HtmlToPDF
