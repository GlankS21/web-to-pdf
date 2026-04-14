import React from 'react'
import { sanitizeFilename } from '@/lib/security'
import type { ImageSettings } from '@/types/convert'

interface Props {
  options: ImageSettings
  onChange: <K extends keyof ImageSettings>(key: K, val: ImageSettings[K]) => void
}

const ImageSettingsPanel: React.FC<Props> = ({ options, onChange }) => (
  <div className="setting-side">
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

    <div style={{ padding: '12px 0 0', borderTop: '1px solid var(--c-border)', marginTop: 4 }}>
      <div style={{ fontSize: 11, color: 'var(--c-text-subtle)', lineHeight: 1.6 }}>
        <strong style={{ color: 'var(--c-text-muted)', display: 'block', marginBottom: 6 }}>About Viewport</strong>
        Width & Height apply for direct capture. Preview mode uses mobile viewport (480px).
      </div>
    </div>
  </div>
)

export default ImageSettingsPanel
