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
    <h1>Преобразуйте HTML<br />в PDF-документ</h1>
    <p>Вставьте или загрузите HTML-разметку и получите профессиональный PDF за секунды.</p>
    <div className="content-input">
      <button className={`btn-secondary ${mode === 'paste' ? 'active' : ''}`} onClick={() => onModeChange('paste')}>
        Вставить HTML
      </button>
      <button className={`btn-secondary ${mode === 'upload' ? 'active' : ''}`} onClick={() => onModeChange('upload')}>
        Загрузить файл
      </button>
      <button className="btn-primary" onClick={onConvert} disabled={loading || !htmlContent.trim()}>
        {loading ? <span className="app-spinner" /> : <Download size={14} strokeWidth={1.5} />}
        {loading ? 'Генерация…' : 'Экспорт PDF'}
      </button>
    </div>
  </div>
)

export default HtmlToPDF
