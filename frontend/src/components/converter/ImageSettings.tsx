import React from 'react'
import { Settings } from 'lucide-react'
import { sanitizeFilename } from '@/lib/security'
import type { ImageSettings } from '@/types/convert'

interface Props {
  options: ImageSettings
  onChange: <K extends keyof ImageSettings>(key: K, val: ImageSettings[K]) => void
  isOpen?: boolean
  onToggle?: () => void
}

const ImageSettingsComponent: React.FC<Props> = ({ options, onChange, isOpen = true, onToggle }) => (
  <div className={`setting-side ${isOpen ? 'open' : 'closed'}`}>
    <div className="setting-header">
      <h3 style={{ margin: 0 }}>Настройки</h3>
      {onToggle && (
        <button className="setting-toggle" onClick={onToggle} title={isOpen ? 'Закрыть' : 'Открыть'}>
          <Settings size={18} strokeWidth={2} />
        </button>
      )}
    </div>
    {isOpen && (
      <>
      <div className="setting-group">
        <div className="setting-group-title">Вывод</div>
        <div className="setting-item">
          <p>Имя файла</p>
          <input className="setting-item-input" value={options.filename}
            onChange={e => onChange('filename', sanitizeFilename(e.target.value))}
            placeholder="авто" maxLength={200} />
        </div>
        <div className="setting-item">
          <p>Формат</p>
          <select className="setting-item-select" value={options.format}
            onChange={e => onChange('format', e.target.value as ImageSettings['format'])}>
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
            <option value="webp">WEBP</option>
          </select>
        </div>
        {options.format !== 'png' && (
          <div className="setting-item">
            <p>Качество</p>
            <input className="setting-item-input" type="number" min={1} max={100}
              value={options.quality} onChange={e => onChange('quality', parseInt(e.target.value))} />
          </div>
        )}
      </div>

      <div className="setting-group">
        <div className="setting-group-title">Область просмотра</div>
        <div className="setting-item">
          <p>Ширина</p>
          <input className="setting-item-input" type="number"
            value={options.width} onChange={e => onChange('width', parseInt(e.target.value))} />
        </div>
        <div className="setting-item">
          <p>Высота</p>
          <input className="setting-item-input" type="number"
            value={options.height} onChange={e => onChange('height', parseInt(e.target.value))} />
        </div>
        <div className="setting-item">
          <p>Вся страница</p>
          <button className={`setting-item-toggle ${options.fullPage ? 'on' : ''}`}
            onClick={() => onChange('fullPage', !options.fullPage)} />
        </div>
      </div>
      </>
    )}
  </div>
)

export default ImageSettingsComponent
