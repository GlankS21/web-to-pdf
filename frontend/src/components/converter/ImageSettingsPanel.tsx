import React from 'react'
import { sanitizeFilename } from '@/lib/security'
import type { ImageSettings } from '@/types/convert'

interface Props {
  options: ImageSettings
  onChange: <K extends keyof ImageSettings>(key: K, val: ImageSettings[K]) => void
}

const ImageSettingsPanel: React.FC<Props> = ({ options, onChange }) => (
  <div className="cvt-side">
    <div className="opt-group">
      <div className="opt-group-label">Output</div>
      <div className="opt-row">
        <span className="opt-label">Filename</span>
        <input className="opt-input" value={options.filename}
          onChange={e => onChange('filename', sanitizeFilename(e.target.value))}
          placeholder="auto" maxLength={200} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Format</span>
        <select className="opt-select" value={options.format}
          onChange={e => onChange('format', e.target.value as ImageSettings['format'])}>
          <option value="png">PNG</option>
          <option value="jpeg">JPEG</option>
          <option value="webp">WEBP</option>
        </select>
      </div>
      {options.format !== 'png' && (
        <div className="opt-row">
          <span className="opt-label">Quality</span>
          <input className="opt-input" type="number" min={1} max={100}
            value={options.quality} onChange={e => onChange('quality', parseInt(e.target.value))} />
        </div>
      )}
    </div>

    <div className="opt-group">
      <div className="opt-group-label">Viewport</div>
      <div className="opt-row">
        <span className="opt-label">Width</span>
        <input className="opt-input" type="number"
          value={options.width} onChange={e => onChange('width', parseInt(e.target.value))} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Height</span>
        <input className="opt-input" type="number"
          value={options.height} onChange={e => onChange('height', parseInt(e.target.value))} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Full page</span>
        <button className={`opt-toggle ${options.fullPage ? 'on' : ''}`}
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
