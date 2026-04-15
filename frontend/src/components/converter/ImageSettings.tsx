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
      <h3 style={{ margin: 0 }}>Settings</h3>
      {onToggle && (
        <button className="setting-toggle" onClick={onToggle} title={isOpen ? 'Close' : 'Open'}>
          <Settings size={18} strokeWidth={2} />
        </button>
      )}
    </div>
    {isOpen && (
      <>
      <div className="setting-group">
        <div className="setting-group-title">Output</div>
        <div className="setting-item">
          <p>Filename</p>
          <input className="setting-item-input" value={options.filename}
            onChange={e => onChange('filename', sanitizeFilename(e.target.value))}
            placeholder="auto" maxLength={200} />
        </div>
        <div className="setting-item">
          <p>Format</p>
          <select className="setting-item-select" value={options.format}
            onChange={e => onChange('format', e.target.value as ImageSettings['format'])}>
            <option value="png">PNG</option>
            <option value="jpeg">JPEG</option>
            <option value="webp">WEBP</option>
          </select>
        </div>
        {options.format !== 'png' && (
          <div className="setting-item">
            <p>Quality</p>
            <input className="setting-item-input" type="number" min={1} max={100}
              value={options.quality} onChange={e => onChange('quality', parseInt(e.target.value))} />
          </div>
        )}
      </div>

      <div className="setting-group">
        <div className="setting-group-title">Viewport</div>
        <div className="setting-item">
          <p>Width</p>
          <input className="setting-item-input" type="number"
            value={options.width} onChange={e => onChange('width', parseInt(e.target.value))} />
        </div>
        <div className="setting-item">
          <p>Height</p>
          <input className="setting-item-input" type="number"
            value={options.height} onChange={e => onChange('height', parseInt(e.target.value))} />
        </div>
        <div className="setting-item">
          <p>Full page</p>
          <button className={`setting-item-toggle ${options.fullPage ? 'on' : ''}`}
            onClick={() => onChange('fullPage', !options.fullPage)} />
        </div>
      </div>
      </>
    )}
  </div>
)

export default ImageSettingsComponent
