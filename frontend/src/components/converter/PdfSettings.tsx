import React from 'react'
import { Settings } from 'lucide-react'
import { sanitizeFilename } from '@/lib/security'
import type { PdfFormat, HeaderFooterConfig, PdfSettings } from '@/types/convert'

interface Props {
  options: PdfSettings
  headerFooter: HeaderFooterConfig
  onChange: <K extends keyof PdfSettings>(key: K, val: PdfSettings[K]) => void
  onHeaderFooterChange: React.Dispatch<React.SetStateAction<HeaderFooterConfig>>
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void
  isOpen?: boolean
  onToggle?: () => void
}

const PdfSettingsComponent: React.FC<Props> = ({ options, headerFooter, onChange, onHeaderFooterChange, onLogoUpload, isOpen = true, onToggle }) => (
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
      <div className="setting-content">
    <div className="setting-group">
      <p className="setting-group-title">Вывод</p>
      <div className="setting-item">
        <p>Имя файла</p>
        <input className="setting-item-input" value={options.filename}
          onChange={e => onChange('filename', sanitizeFilename(e.target.value))}
          placeholder="авто" maxLength={200} />
      </div>
      <div className="setting-item">
        <p>Формат</p>
        <select className="setting-item-select" value={options.format}
          onChange={e => onChange('format', e.target.value as PdfFormat)}>
          {(['A4', 'A3', 'Letter', 'Legal'] as PdfFormat[]).map(f => <option key={f}>{f}</option>)}
        </select>
      </div>
    </div>

    <div className="setting-group">
      <div className="setting-group-title">Макет</div>
      <div className="setting-item">
        <p>Альбомная ориентация</p>
        <button className={`setting-item-toggle ${options.landscape ? 'on' : ''}`} onClick={() => onChange('landscape', !options.landscape)} />
      </div>
      <div className="setting-item">
        <p>Колонтитулы</p>
        <button className={`setting-item-toggle ${options.displayHeaderFooter ? 'on' : ''}`} onClick={() => onChange('displayHeaderFooter', !options.displayHeaderFooter)} />
      </div>
    </div>

    <div className="setting-group">
      <div className="setting-group-title">Поля</div>
      {(['marginTop', 'marginRight', 'marginBottom', 'marginLeft'] as const).map(k => (
        <div className="setting-item" key={k}>
          <p>{k.replace('margin', '') === 'Top' ? 'Верх' : k.replace('margin', '') === 'Right' ? 'Право' : k.replace('margin', '') === 'Bottom' ? 'Низ' : 'Лево'}</p>
          <input className="setting-item-input" value={options[k].replace('mm', '')} onChange={e => onChange(k, e.target.value + 'mm')} />
        </div>
      ))}
    </div>

    {options.displayHeaderFooter && (
      <div className="setting-group">
        <div className="setting-group-title">Верхний / Нижний колонтитул</div>
        <div className="setting-item">
          <p>Верхний</p>
          <input className="setting-item-input" value={headerFooter.headerText}
            onChange={e => onHeaderFooterChange(p => ({ ...p, headerText: e.target.value }))}
            placeholder="текст…" maxLength={200} />
        </div>
        <div className="setting-item">
          <p>Нижний</p>
          <input className="setting-item-input" value={headerFooter.footerText}
            onChange={e => onHeaderFooterChange(p => ({ ...p, footerText: e.target.value }))}
            placeholder="текст…" maxLength={200} />
        </div>
        <div className="setting-item">
          <p>Логотип</p>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            {headerFooter.logoBase64 && (
              <img src={`data:${headerFooter.logoMime};base64,${headerFooter.logoBase64}`}
                style={{ height: 22, objectFit: 'contain', borderRadius: 3 }} alt="logo" />
            )}
            <label style={{ cursor: 'pointer' }}>
              <span className="btn-sm" style={{ pointerEvents: 'none' }}>
                {headerFooter.logoBase64 ? '↺ Изменить' : '↑ Загрузить'}
              </span>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={onLogoUpload} />
            </label>
            {headerFooter.logoBase64 && (
              <button className="btn-sm"
                onClick={() => onHeaderFooterChange(p => ({ ...p, logoBase64: '', logoMime: '' }))}>
                × Удалить
              </button>
            )}
          </div>
        </div>
      </div>
    )}
      </div>
    )}
  </div>
)

export default PdfSettingsComponent
