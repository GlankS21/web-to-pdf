import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router'
import { Clock, Download, AlertCircle } from 'lucide-react'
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

const IcoHistory = () => <Clock size={18} strokeWidth={1.5} />
const IcoDownload = () => <Download size={13} strokeWidth={1.5} />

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
                      <AlertCircle size={40} strokeWidth={1.5} style={{ opacity:0.15, marginBottom:12 }} />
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
