import React from 'react'
import { Upload } from 'lucide-react'

type MediaItem = { type: 'img'; src: string } | { type: 'svg'; content: string }

interface Props {
  mode: 'paste' | 'upload'
  htmlContent: string
  fileName: string
  mediaItems: MediaItem[]
  onContentChange: (v: string) => void
  onFileUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

const UploadHTML: React.FC<Props> = ({
  mode, htmlContent, fileName,
  onContentChange, onFileUpload,
}) => (
  <>
    {mode === 'paste' ? (
      <div className="content-input-area">
        <textarea className="content-textarea" value={htmlContent} onChange={e => onContentChange(e.target.value)} placeholder="Вставьте или введите HTML-код здесь..." spellCheck={false}/>
      </div>
    ) : (
      <label className="content-upload-zone">
          <input type="file" accept=".html,.htm" onChange={onFileUpload} />
          <Upload size={20} strokeWidth={1.5} />
          <p>
            {fileName ? (
              <p className="desc">✓ {fileName}</p>
            ) : (
              <>
                <strong>Нажмите для загрузки</strong> или перетащите файл<br />
                <p className="desc">.html или .htm — максимум 5 МБ</p>
              </>
            )}
          </p>
      </label>
    )}
  </>
)

export default UploadHTML
