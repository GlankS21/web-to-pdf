import React from 'react'
import { sanitizeFilename } from '@/lib/security'
import type { PdfFormat, HeaderFooterConfig, PdfSettings } from '@/types/convert'

interface Props {
  options: PdfSettings
  headerFooter: HeaderFooterConfig
  onChange: <K extends keyof PdfSettings>(key: K, val: PdfSettings[K]) => void
  onHeaderFooterChange: React.Dispatch<React.SetStateAction<HeaderFooterConfig>>
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
}

const PdfSettingsPanel: React.FC<Props> = ({ options, headerFooter, onChange, onHeaderFooterChange, onLogoUpload }) => (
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
          onChange={e => onChange('format', e.target.value as PdfFormat)}>
          {(['A4', 'A3', 'A5', 'Letter', 'Legal'] as PdfFormat[]).map(f => <option key={f}>{f}</option>)}
        </select>
      </div>
      <div className="opt-row">
        <span className="opt-label">Zoom (%)</span>
        <input className="opt-input" type="number" min={10} max={200} step={10}
          value={Math.round(options.scale * 100)}
          onChange={e => onChange('scale', parseInt(e.target.value) / 100)} />
      </div>
    </div>

    <div className="opt-group">
      <div className="opt-group-label">Layout</div>
      <div className="opt-row">
        <span className="opt-label">Landscape</span>
        <button className={`opt-toggle ${options.landscape ? 'on' : ''}`} onClick={() => onChange('landscape', !options.landscape)} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Background</span>
        <button className={`opt-toggle ${options.printBackground ? 'on' : ''}`} onClick={() => onChange('printBackground', !options.printBackground)} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Header/footer</span>
        <button className={`opt-toggle ${options.displayHeaderFooter ? 'on' : ''}`} onClick={() => onChange('displayHeaderFooter', !options.displayHeaderFooter)} />
      </div>
      <div className="opt-row">
        <span className="opt-label">Accept cookies</span>
        <button className={`opt-toggle ${options.acceptCookies ? 'on' : ''}`} onClick={() => onChange('acceptCookies', !options.acceptCookies)} />
      </div>
    </div>

    <div className="opt-group">
      <div className="opt-group-label">Margins</div>
      {(['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const).map(k => (
        <div className="opt-row" key={k}>
          <span className="opt-label">{k.replace('margin', '')}</span>
          <input className="opt-input" value={options[k]} onChange={e => onChange(k, e.target.value)} />
        </div>
      ))}
    </div>

    {options.displayHeaderFooter && (
      <div className="opt-group">
        <div className="opt-group-label">Header / Footer</div>
        <div className="opt-row">
          <span className="opt-label">Header</span>
          <input className="opt-input" value={headerFooter.headerText}
            onChange={e => onHeaderFooterChange(p => ({ ...p, headerText: e.target.value }))}
            placeholder="text…" maxLength={200} />
        </div>
        <div className="opt-row">
          <span className="opt-label">Footer</span>
          <input className="opt-input" value={headerFooter.footerText}
            onChange={e => onHeaderFooterChange(p => ({ ...p, footerText: e.target.value }))}
            placeholder="text…" maxLength={200} />
        </div>
        <div className="opt-row">
          <span className="opt-label">Logo</span>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            {headerFooter.logoBase64 && (
              <img src={`data:${headerFooter.logoMime};base64,${headerFooter.logoBase64}`}
                style={{ height: 22, objectFit: 'contain', borderRadius: 3 }} alt="logo" />
            )}
            <label style={{ cursor: 'pointer' }}>
              <span className="btn-sm" style={{ pointerEvents: 'none' }}>
                {headerFooter.logoBase64 ? '↺ Change' : '↑ Upload'}
              </span>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={onLogoUpload} />
            </label>
            {headerFooter.logoBase64 && (
              <button className="btn-sm"
                onClick={() => onHeaderFooterChange(p => ({ ...p, logoBase64: '', logoMime: '' }))}>
                × Remove
              </button>
            )}
          </div>
        </div>
      </div>
    )}
  </div>
)

export default PdfSettingsPanel
