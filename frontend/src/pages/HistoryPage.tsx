import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { useAuthStore } from '../stores/useAuthStore'
import api from '../lib/axios'
import NavBar from '../components/NavBar'
import type { HistoryItem } from '../types/convert'

const API = import.meta.env.MODE === 'development'
  ? 'http://localhost:5001/api'
  : 'https://convert-webpage.fly.dev/api'

const TYPE_LABEL: Record<HistoryItem['type'], string> = {
  'url-to-pdf':   'URL → PDF',
  'html-to-pdf':  'HTML → PDF',
  'url-to-image': 'URL → Image',
}
const TYPE_CLASS: Record<HistoryItem['type'], string> = {
  'url-to-pdf':   'pdf',
  'html-to-pdf':  'html',
  'url-to-image': 'img',
}

const IcoHistory = () => (
  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
    <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.5"/>
    <path d="M9 5v4l2.5 2.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
    <path d="M3.5 3.5 2 2M14.5 3.5 16 2" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" opacity=".4"/>
  </svg>
)
const IcoDownload = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" fill="none">
    <path d="M6.5 2v6M4 5.5l2.5 2.5L9 5.5M1.5 11h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>
)

/* ════════════════════════════════════════════════════════════ */

const HistoryPage: React.FC = () => {
  const { user }   = useAuthStore()
  const navigate   = useNavigate()
  const [items, setItems]     = useState<HistoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState<string | null>(null)
  const [filter, setFilter]   = useState<'all' | HistoryItem['type']>('all')

  useEffect(() => {
    if (!user) { navigate('/signin'); return }
    fetchHistory()
  }, [user])

  const fetchHistory = async () => {
    setLoading(true); setError(null)
    try {
      const { data } = await api.get(`${API}/history`, { withCredentials: true })
      setItems(data)
    } catch {
      setError('Failed to load history')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = async (item: HistoryItem) => {
    try {
      const response = await api.get(`${API}/history/${item._id}/download`, { responseType: 'blob', withCredentials: true })
      const blob = new Blob([response.data])
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = item.filename
      a.click()
    } catch {
      alert('Download failed')
    }
  }

  const filtered = filter === 'all' ? items : items.filter(i => i.type === filter)

  const formatDate = (iso: string) => {
    const d = new Date(iso)
    return d.toLocaleDateString('en-US', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' + d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false })
  }

  /* ════════════════════════════════════════════════════════════
     RENDER
  ════════════════════════════════════════════════════════════ */
  return (
    <div className="hs-page">
      <NavBar />

      <div className="hs-wrap">
        <div className="hs-card">

          {/* Card header */}
          <div className="hs-card-hd">
            <div>
              <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                <div style={{ width:36, height:36, background:'var(--c-bg-subtle)', border:'1px solid var(--c-border)', borderRadius:8, display:'flex', alignItems:'center', justifyContent:'center', color:'var(--c-text-muted)', flexShrink:0 }}>
                  <IcoHistory />
                </div>
                <div>
                  <div className="hs-card-title">Conversion history</div>
                  <div className="hs-card-sub">{items.length > 0 ? `${items.length} conversion${items.length !== 1 ? 's' : ''}` : 'All your past conversions'}</div>
                </div>
              </div>
            </div>

            <div className="hs-filters">
              {(['all', 'url-to-pdf', 'html-to-pdf', 'url-to-image'] as const).map(f => (
                <button
                  key={f}
                  className={`hs-filter ${filter === f ? 'active' : ''}`}
                  onClick={() => setFilter(f)}
                >
                  {f === 'all' ? 'All' : TYPE_LABEL[f as HistoryItem['type']]}
                </button>
              ))}
            </div>
          </div>

          {/* Error bar */}
          {error && (
            <div className="hs-error-bar">
              <span className="hs-error-msg">⚠ {error}</span>
              <button className="btn-sm" onClick={fetchHistory}>Retry</button>
            </div>
          )}

          {/* Table */}
          <div className="hs-table-wrap">
            {loading ? (
              <div style={{ padding:'8px 0' }}>
                {[...Array(5)].map((_, i) => <div key={i} className="hs-skeleton" />)}
              </div>
            ) : filtered.length === 0 ? (
              <table className="hs-table">
                <tbody>
                  <tr>
                    <td className="hs-empty-td" colSpan={5}>
                      <svg width="40" height="40" viewBox="0 0 40 40" fill="none" style={{ opacity:0.15, marginBottom:12 }}>
                        <circle cx="20" cy="20" r="18" stroke="currentColor" strokeWidth="2"/>
                        <path d="M20 12v8M20 23v2" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
                      </svg>
                      <div className="hs-empty-title">
                        {filter === 'all' ? 'No conversions yet' : `No ${TYPE_LABEL[filter as HistoryItem['type']]} conversions`}
                      </div>
                      <div className="hs-empty-sub">
                        {filter === 'all'
                          ? 'Start converting to see your history here'
                          : 'Try a different filter or start a new conversion'}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            ) : (
              <table className="hs-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>File</th>
                    <th>Source</th>
                    <th>Date</th>
                    <th style={{ width:80 }}></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(item => (
                    <tr key={item._id}>
                      <td>
                        <span className={`hs-badge ${TYPE_CLASS[item.type]}`}>
                          <span className="hs-dot" />
                          {TYPE_LABEL[item.type]}
                        </span>
                      </td>
                      <td><span className="hs-fn">{item.filename}</span></td>
                      <td>
                        {item.sourceUrl
                          ? <span className="hs-url" title={item.sourceUrl}>{item.sourceUrl}</span>
                          : <span style={{ color:'var(--c-border)', fontSize:12 }}>—</span>
                        }
                      </td>
                      <td><span className="hs-date">{formatDate(item.createdAt)}</span></td>
                      <td>
                        <button className="btn-sm" onClick={() => handleDownload(item)} style={{ gap:5 }}>
                          <IcoDownload /> Download
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default HistoryPage
