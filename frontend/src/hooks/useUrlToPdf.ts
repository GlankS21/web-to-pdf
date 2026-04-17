import { useState, useRef, useEffect, useCallback } from 'react'
import api from '@/lib/axios'
import { validateUrl, sanitizeFilename, isSafeSelector } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
import type { HeaderFooterConfig, PdfSettings } from '@/types/convert'

const BASE = import.meta.env.MODE === 'development'
  ? 'http://localhost:5001/api'
  : 'https://convert-webpage.fly.dev/api'
const API = `${BASE}/convert`

export const PDF_DEFAULT_SETTINGS: PdfSettings = {
  filename: '', format: 'A4', landscape: false,
  marginTop: '20mm', marginRight: '10mm',
  marginBottom: '20mm', marginLeft: '10mm',
  displayHeaderFooter: true, pageBreak: false,
}
export const HF_DEFAULT: HeaderFooterConfig = { headerText: '', footerText: '', logoBase64: '', logoMime: '' }

export function useUrlToPdf() {
  const [url, setUrl]                               = useState('')
  const [urlError, setUrlError]                     = useState<string | null>(null)
  const [loading, setLoading]                       = useState<'preview' | 'pdf' | null>(null)
  const [pdfPreview, setPdfPreview]                 = useState<string | null>(null)
  const [previewHtml, setPreviewHtml]               = useState<string | null>(null)
  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([])
  const [toast, setToast]                           = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [logs, setLogs]                             = useState<string[]>([])
  const [options, setOptions]                       = useState<PdfSettings>(PDF_DEFAULT_SETTINGS)
  const [headerFooter, setHeaderFooter]             = useState<HeaderFooterConfig>(HF_DEFAULT)
  const [settingsOpen, setSettingsOpen]             = useState(() => {
    // Close settings by default on mobile (width < 1200px)
    return typeof window !== 'undefined' ? window.innerWidth >= 1200 : true
  })

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const blockMode = useBlockMode(iframeRef, previewHtml)

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const handleUrlChange = (v: string) => {
    setUrl(v)
    if (urlError && v.trim()) setUrlError(null)
  }

  const opt = <K extends keyof PdfSettings>(key: K, val: PdfSettings[K]) =>
    setOptions(prev => ({ ...prev, [key]: val }))

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) { showToast('Logo too large (max 512 KB)', 'err'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const res = reader.result as string
      const [meta, base64] = res.split(',')
      setHeaderFooter(prev => ({ ...prev, logoBase64: base64, logoMime: meta.replace('data:', '').replace(';base64', '') }))
    }
    reader.readAsDataURL(file)
  }

  // auto-suggest selectors & header/footer config
  const fetchSuggestions = useCallback(async (inputUrl: string) => {
    if (!inputUrl.startsWith('http')) return
    try {
      const { data } = await api.get(`${API}/selectors/suggest`, { params: { url: inputUrl }, withCredentials: true })
      if (data.selectors?.length) setSuggestedSelectors(data.selectors)
    } catch {}
    try {
      const { data } = await api.get(`${API}/header-footer/suggest`, { params: { url: inputUrl }, withCredentials: true })
      if (data.config) setHeaderFooter(data.config)
    } catch {}
  }, [])

  useEffect(() => {
    const t = setTimeout(() => fetchSuggestions(url), 600)
    return () => clearTimeout(t)
  }, [url, fetchSuggestions])

  const applySuggested = useCallback((selectors?: string[]) => {
    const sels = selectors || suggestedSelectors
    if (!sels.length) return
    blockMode.setBlockedSelectors(prev => [...new Set([...prev, ...sels.filter(isSafeSelector)])])
    setSuggestedSelectors([])
  }, [suggestedSelectors])

  useEffect(() => {
    if (previewHtml && suggestedSelectors.length) applySuggested()
  }, [previewHtml, suggestedSelectors])

  const handleLoadPreview = async () => {
    const result = validateUrl(url)
    if (!result.ok) { setUrlError(result.error); return }
    setUrlError(null); setLoading('preview'); setPdfPreview(null); setPreviewHtml(null)
    blockMode.setIsBlockMode(false); setLogs([])
    try {
      const response = await fetch(`${BASE}/convert/preview`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, credentials: 'include',
        body: JSON.stringify({ url: result.url, mobile: true }),
      })
      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''; let previewId = ''
      while (true) {
        const { done, value } = await reader.read(); if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n'); buffer = parts.pop() || ''
        for (const part of parts) {
          if (!part.startsWith('data: ')) continue
          const ev = JSON.parse(part.slice(6))
          if (ev.type === 'log')        setLogs(prev => [...prev, ev.message])
          else if (ev.type === 'done')  previewId = ev.previewId
          else if (ev.type === 'error') throw new Error(ev.message)
        }
      }
      if (previewId) {
        const htmlRes = await api.get(`${API}/preview/${previewId}`)
        setPreviewHtml(htmlRes.data); showToast('Edit PDF loaded')
      }
    } catch (e: any) { showToast(e.message || 'Failed to load preview', 'err') }
    finally { setLoading(null) }
  }

  const handleGeneratePdf = async () => {
    const result = validateUrl(url)
    if (!result.ok && !previewHtml) { setUrlError(result.error); return }
    setLoading('pdf')
    try {
      const safeOpts = { ...options, filename: sanitizeFilename(options.filename) }
      let response
      if (previewHtml && iframeRef.current?.contentDocument) {
        const iframeDoc = iframeRef.current.contentDocument
        iframeDoc.querySelectorAll('.iframe-hover-highlight').forEach(el => el.classList.remove('iframe-hover-highlight'))
        iframeDoc.querySelectorAll('.iframe-blocked').forEach(el => {
          ;(el as HTMLElement).style.setProperty('display', 'none', 'important')
          el.classList.remove('iframe-blocked')
        })
        iframeDoc.getElementById('BLOCKER_STYLES_INJECTED')?.remove()
        const liveHtml = '<!DOCTYPE html>\n' + iframeDoc.documentElement.outerHTML

        // Calculate scale based on format (preview viewport 480px)
        const format = safeOpts.format || 'A4'
        const PAPER_W: Record<string, number> = { A4: 794, A3: 1123, Letter: 816, Legal: 816 }
        const PAPER_H: Record<string, number> = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 }
        const pdfWidth = safeOpts.landscape ? (PAPER_H[format] ?? 1123) : (PAPER_W[format] ?? 794)
        const scale = pdfWidth / 480 // preview viewport is 480px

        response = await api.post(`${API}/html-to-pdf`,
          { html: liveHtml, options: { ...safeOpts, scale }, headerFooter, blockedSelectors: blockMode.blockedSelectors, sourceUrl: url },
          { responseType: 'blob', withCredentials: true })
      } else {
        response = await api.post(`${API}/url-to-pdf`,
          { url: result.ok ? result.url : url, options: { ...safeOpts, mobile: false }, blockedSelectors: blockMode.blockedSelectors, headerFooter },
          { responseType: 'blob', withCredentials: true })
      }
      const blob = new Blob([response.data], { type: 'application/pdf' })
      setPdfPreview(URL.createObjectURL(blob)); setPreviewHtml(null); showToast('PDF generated')
    } catch { showToast('PDF generation failed', 'err') }
    finally { setLoading(null) }
  }

  const handleDownloadPdf = () => {
    if (!pdfPreview) return
    const a = document.createElement('a')
    a.href = pdfPreview
    a.download = sanitizeFilename(options.filename) || 'document.pdf'
    a.click()
  }

  return {
    // state
    url, urlError, loading, pdfPreview, previewHtml, logs,
    options, headerFooter, toast, iframeRef, settingsOpen,
    // block mode (spread from hook)
    ...blockMode,
    // handlers
    handleUrlChange, handleLoadPreview, handleGeneratePdf,
    handleDownloadPdf, opt, setHeaderFooter, handleLogoUpload,
    setPdfPreview, setSettingsOpen,
  }
}
