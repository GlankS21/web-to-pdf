import UserMenu from '../components/UserMenu'
import React, { useState, useRef, useEffect, useCallback } from 'react'
import api from '../lib/axios'

const BASE = import.meta.env.MODE === 'development' ? 'http://localhost:5001/api' : 'https://convert-webpage.fly.dev/api'
const API = `${BASE}/convert`

const ConvertPage: React.FC = () => {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState<'preview' | 'pdf' | null>(null)
  const [pdfPreview, setPdfPreview] = useState<string | null>(null)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [blockedSelectors, setBlockedSelectors] = useState<string[]>([])
  const [isBlockMode, setIsBlockMode] = useState(false)
  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toast, setToast] = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [logs, setLogs] = useState<string[]>([])

  const iframeRef = useRef<HTMLIFrameElement>(null)

  interface HeaderFooterConfig {
    headerText: string
    footerText: string
    logoBase64: string
    logoMime: string
  }
  const [headerFooter, setHeaderFooter] = useState<HeaderFooterConfig>({
    headerText: '',
    footerText: '',
    logoBase64: '',
    logoMime: '',
  })

  const [options, setOptions] = useState({
    filename: '',
    format: 'A4',
    landscape: false,
    scale: 1,
    printBackground: true,
    marginTop: '80px',
    marginRight: '40px',
    marginBottom: '80px',
    marginLeft: '40px',
    displayHeaderFooter: true,
    acceptCookies: true,
  })

  /* ── Toast ── */
  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  /* ── Selector generator ── */
  const isDynamicValue = (v: string) => /\d{4,}|[0-9a-f]{8,}|^\d+$/.test(v)

  const generateSelector = (el: HTMLElement, doc: Document): string => {
    const parts: string[] = []
    let node: HTMLElement | null = el

    while (node !== null && node !== doc.body && node !== doc.documentElement) {
      // 1. id — only if stable (no long numbers, hashes, or pure digits)
      if (node.id && !isDynamicValue(node.id)) {
        parts.unshift('#' + CSS.escape(node.id)); break
      }

      // 2. Unique stable class combination (skip classes with dynamic content)
      const stableClasses = Array.from(node.classList).filter(c =>
        c.length > 2
        && !/^(is-|has-|js-|active|hover|focus|open|visible|hidden|loading|selected|checked|disabled|iframe-)/.test(c)
        && !isDynamicValue(c)
      )
      if (stableClasses.length > 0) {
        const classSel = node.tagName.toLowerCase() + '.' + stableClasses.map(c => CSS.escape(c)).join('.')
        if (doc.querySelectorAll(classSel).length <= 3) { parts.unshift(classSel); break }
      }

      // 3. Unique data-* attribute (skip dynamic values)
      const dataAttr = Array.from(node.attributes).find(a =>
        a.name.startsWith('data-') && a.value && a.value.length < 60 && !isDynamicValue(a.value)
      )
      if (dataAttr) {
        const dataSel = `[${dataAttr.name}="${CSS.escape(dataAttr.value)}"]`
        if (doc.querySelectorAll(dataSel).length <= 3) { parts.unshift(dataSel); break }
      }

      // 4. Positional fallback
      const par = node.parentElement as HTMLElement | null
      if (!par) break
      const index = Array.from(par.children).indexOf(node) + 1
      parts.unshift(`${node.tagName.toLowerCase()}:nth-child(${index})`)
      node = par
    }

    return parts.join(' > ')
  }

  /* ── Fetch suggested selectors ── */
  const fetchSuggestions = useCallback(async (inputUrl: string) => {
    if (!inputUrl.startsWith('http')) return
    try {
      const { data } = await api.get(`${API}/selectors/suggest`, {
        params: { url: inputUrl },
        withCredentials: true,
      })
      if (data.selectors?.length) setSuggestedSelectors(data.selectors)
    } catch {}

    // Load saved header/footer config for this URL pattern
    try {
      const { data } = await api.get(`${API}/header-footer/suggest`, {
        params: { url: inputUrl },
        withCredentials: true,
      })
      if (data.config) setHeaderFooter(data.config)
    } catch {}
  }, [])

  useEffect(() => {
    const t = setTimeout(() => fetchSuggestions(url), 600)
    return () => clearTimeout(t)
  }, [url, fetchSuggestions])

  /* ── Auto-apply suggested selectors when preview is ready ── */
  useEffect(() => {
    if (previewHtml && suggestedSelectors.length) applySuggested()
  }, [previewHtml, suggestedSelectors])

  /* ── Block mode listeners ── */
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml) return

    const setup = () => {
      const doc = iframe.contentDocument
      if (!doc) return

      const onMove = (e: MouseEvent) => {
        if (!isBlockMode) return
        const t = e.target as HTMLElement
        doc.querySelectorAll('.iframe-hover-highlight').forEach(el => el.classList.remove('iframe-hover-highlight'))
        if (t !== doc.body && t !== doc.documentElement) t.classList.add('iframe-hover-highlight')
      }

      const onClick = (e: MouseEvent) => {
        if (!isBlockMode) return
        e.preventDefault()
        e.stopPropagation()
        const t = e.target as HTMLElement
        // Pass iframe's doc so the while-loop stops at the correct root
        if (!doc) return
        let sel = generateSelector(t, doc)
        setBlockedSelectors(prev => [...new Set([...prev, sel])])
        t.classList.remove('iframe-hover-highlight')
        t.classList.add('iframe-blocked')
      }

      doc.addEventListener('mousemove', onMove)
      doc.addEventListener('click', onClick, true)
      return () => {
        doc.removeEventListener('mousemove', onMove)
        doc.removeEventListener('click', onClick, true)
      }
    }

    if (iframe.contentDocument?.readyState === 'complete') return setup()
    else { iframe.onload = setup }
  }, [previewHtml, isBlockMode])

  /* ── Sync blockedSelectors into iframe DOM ── */
  useEffect(() => {
    const iframe = iframeRef.current
    if (!iframe || !previewHtml || !blockedSelectors.length) return

    const applySelectors = () => {
      const doc = iframe.contentDocument
      if (!doc?.body) return

      // Reset all previously blocked
      doc.querySelectorAll('[data-pdf-blocked]').forEach(el => {
        ;(el as HTMLElement).style.removeProperty('display')
        el.removeAttribute('data-pdf-blocked')
        el.classList.remove('iframe-blocked')
      })

      // Apply current selectors
      blockedSelectors.forEach(sel => {
        try {
          doc.querySelectorAll(sel).forEach(el => {
            ;(el as HTMLElement).style.setProperty('display', 'none', 'important')
            el.setAttribute('data-pdf-blocked', 'true')
            el.classList.add('iframe-blocked')
          })
        } catch {}
      })
    }

    // Try immediately, then also on load (for when srcDoc just changed)
    const timer = setTimeout(applySelectors, 100)
    iframe.addEventListener('load', applySelectors, { once: true })
    return () => {
      clearTimeout(timer)
      iframe.removeEventListener('load', applySelectors)
    }
  }, [blockedSelectors, previewHtml])

  /* ── Load Preview ── */
  const handleLoadPreview = async () => {
    if (!url) return showToast('Enter a URL first', 'err')
    setLoading('preview')
    setPdfPreview(null)
    setPreviewHtml(null)
    setBlockedSelectors([])
    setIsBlockMode(false)
    setLogs([])

    try {
      const response = await fetch(`${BASE}/convert/preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ url, mobile: true }),
      })

      const reader = response.body!.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      let previewId = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n')
        buffer = parts.pop() || ''
        for (const part of parts) {
          if (!part.startsWith('data: ')) continue
          const ev = JSON.parse(part.slice(6))
          if (ev.type === 'log') setLogs(prev => [...prev, ev.message])
          else if (ev.type === 'done') previewId = ev.previewId
          else if (ev.type === 'error') throw new Error(ev.message)
        }
      }

      if (previewId) {
        const htmlRes = await api.get(`${API}/preview/${previewId}`)
        setPreviewHtml(htmlRes.data)
        showToast('Preview loaded')
      }
    } catch (e: any) {
      showToast(e.message || 'Failed to load preview', 'err')
    } finally {
      setLoading(null)
    }
  }

  /* ── Generate PDF ── */
  const handleGeneratePdf = async () => {
    if (!url && !previewHtml) return showToast('Enter a URL first', 'err')
    setLoading('pdf')

    try {
      let response

      if (previewHtml && iframeRef.current?.contentDocument) {
        const iframeDoc = iframeRef.current.contentDocument

        // Clean up preview-only UI artifacts
        iframeDoc.querySelectorAll('.iframe-hover-highlight')
          .forEach(el => el.classList.remove('iframe-hover-highlight'))

        // Convert iframe-blocked class → inline display:none
        // (class-based hiding can interact badly with injectPdfPreset;
        //  inline style is reliably preserved in outerHTML and handled correctly)
        iframeDoc.querySelectorAll('.iframe-blocked').forEach(el => {
          ;(el as HTMLElement).style.setProperty('display', 'none', 'important')
          el.classList.remove('iframe-blocked')
        })

        // Remove the blocker style tag entirely (no longer needed)
        iframeDoc.getElementById('BLOCKER_STYLES_INJECTED')?.remove()

        const liveHtml = '<!DOCTYPE html>\n' + iframeDoc.documentElement.outerHTML
        const viewportWidth = iframeRef.current.offsetWidth
        response = await api.post(
          `${API}/html-to-pdf`,
          { html: liveHtml, options: { ...options, mobile: true }, headerFooter, viewportWidth, blockedSelectors, sourceUrl: url },
          { responseType: 'blob', withCredentials: true }
        )
      } else {
        response = await api.post(
          `${API}/url-to-pdf`,
          { url, options: { ...options, mobile: false }, blockedSelectors, headerFooter },
          { responseType: 'blob', withCredentials: true }
        )
      }

      const blob = new Blob([response.data], { type: 'application/pdf' })
      setPdfPreview(URL.createObjectURL(blob))
      setPreviewHtml(null)
      showToast('PDF generated')
    } catch {
      showToast('PDF generation failed', 'err')
    } finally {
      setLoading(null)
    }
  }

  /* ── Undo / Reset ── */
  const handleUndo = () => {
    if (!blockedSelectors.length) return
    const last = blockedSelectors[blockedSelectors.length - 1]
    setBlockedSelectors(prev => prev.slice(0, -1))
    iframeRef.current?.contentDocument?.querySelector(last)?.classList.remove('iframe-blocked')
  }

  const handleReset = () => {
    iframeRef.current?.contentDocument?.querySelectorAll('.iframe-blocked').forEach(el => el.classList.remove('iframe-blocked'))
    setBlockedSelectors([])
  }

  const applySuggested = useCallback((selectors?: string[]) => {
    const sels = selectors || suggestedSelectors
    if (!sels.length) return
    setBlockedSelectors(prev => [...new Set([...prev, ...sels])])
    setSuggestedSelectors([])
  }, [suggestedSelectors])

  const opt = (key: keyof typeof options, val: unknown) => {
    setOptions(prev => ({ ...prev, [key]: val as never }))
  }

  /* ── Logo upload ── */
  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      // result = "data:image/png;base64,XXXX"
      const [meta, base64] = result.split(',')
      const mime = meta.replace('data:', '').replace(';base64', '')
      setHeaderFooter(prev => ({ ...prev, logoBase64: base64, logoMime: mime }))
    }
    reader.readAsDataURL(file)
  }

  /* ── UI ── */
  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --bg: #0d0d0d;
          --surface: #161616;
          --surface2: #1f1f1f;
          --border: #2a2a2a;
          --accent: #e8ff47;
          --accent2: #ff4747;
          --text: #f0f0f0;
          --muted: #666;
          --radius: 4px;
        }

        body { background: var(--bg); }

        .root {
          min-height: 100vh;
          background: var(--bg);
          color: var(--text);
          font-family: 'Syne', sans-serif;
          display: grid;
          grid-template-rows: auto 1fr;
        }

        /* Header */
        .header {
          border-bottom: 1px solid var(--border);
          padding: 0 32px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          height: 56px;
          background: var(--surface);
        }
        .header-logo {
          font-size: 13px;
          font-weight: 700;
          letter-spacing: 0.15em;
          text-transform: uppercase;
          color: var(--accent);
          font-family: 'JetBrains Mono', monospace;
        }
        .header-badge {
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          color: var(--muted);
          border: 1px solid var(--border);
          padding: 3px 10px;
          border-radius: 20px;
        }

        /* Nav */
        .nav {
          display: flex;
          align-items: center;
          gap: 2px;
        }
        .nav-link {
          font-size: 11px;
          font-family: 'JetBrains Mono', monospace;
          font-weight: 500;
          letter-spacing: 0.08em;
          color: var(--muted);
          text-decoration: none;
          padding: 6px 12px;
          border-radius: var(--radius);
          transition: all 0.15s;
          border: 1px solid transparent;
        }
        .nav-link:hover { color: var(--text); }
        .nav-link.active {
          color: var(--accent);
          border-color: var(--border);
          background: var(--surface2);
        }

        /* Layout — top controls + full-width preview */
        .layout {
          display: flex;
          flex-direction: column;
          height: calc(100vh - 56px);
          overflow: hidden;
        }

        /* Controls bar */
        .controls-bar {
          background: var(--surface);
          border-bottom: 1px solid var(--border);
          padding: 10px 20px;
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
          flex-wrap: wrap;
        }
        .url-label {
          font-size: 10px;
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.12em;
          color: var(--muted);
          text-transform: uppercase;
          white-space: nowrap;
        }
        .url-input {
          flex: 1;
          min-width: 200px;
          max-width: 600px;
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 8px 12px;
          outline: none;
          transition: border-color 0.15s;
        }
        .url-input:focus { border-color: var(--accent); }
        .url-input::placeholder { color: var(--muted); }

        .btn {
          font-family: 'Syne', sans-serif;
          font-weight: 700;
          font-size: 12px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          border: none;
          border-radius: var(--radius);
          padding: 8px 16px;
          cursor: pointer;
          transition: opacity 0.15s, transform 0.1s;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .btn:active { transform: scale(0.97); }
        .btn:disabled { opacity: 0.4; cursor: not-allowed; }
        .btn-preview { background: var(--surface2); color: var(--text); border: 1px solid var(--border); }
        .btn-preview:not(:disabled):hover { border-color: var(--accent); color: var(--accent); }
        .btn-pdf { background: var(--accent); color: #0d0d0d; }
        .btn-pdf:not(:disabled):hover { opacity: 0.88; }

        .controls-divider {
          width: 1px;
          height: 24px;
          background: var(--border);
          flex-shrink: 0;
        }

        /* Block controls */
        .block-controls {
          display: flex;
          gap: 6px;
          align-items: center;
        }
        .btn-sm {
          font-family: 'Syne', sans-serif;
          font-weight: 700;
          font-size: 10px;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          border-radius: var(--radius);
          padding: 6px 10px;
          cursor: pointer;
          border: 1px solid var(--border);
          background: var(--surface2);
          color: var(--text);
          transition: all 0.15s;
          display: flex;
          align-items: center;
          gap: 4px;
          white-space: nowrap;
          flex-shrink: 0;
        }
        .btn-sm:disabled { opacity: 0.35; cursor: not-allowed; }
        .btn-sm.active { background: var(--accent2); border-color: var(--accent2); color: #fff; }
        .btn-sm:not(.active):not(:disabled):hover { border-color: var(--accent); color: var(--accent); }

        /* Settings panel */
        .settings-panel {
          background: var(--surface);
          border-bottom: 1px solid var(--border);
          overflow: hidden;
          flex-shrink: 0;
          max-height: 0;
          transition: max-height 0.25s ease;
        }
        .settings-panel.open { max-height: 420px; }
        .settings-inner {
          padding: 16px 20px;
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
          gap: 0 40px;
          overflow-y: auto;
          max-height: 420px;
        }
        .settings-inner::-webkit-scrollbar { width: 4px; }
        .settings-inner::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }

        /* Suggestion banner */
        .suggestion-banner {
          background: rgba(232,255,71,0.07);
          border: 1px solid rgba(232,255,71,0.3);
          border-radius: var(--radius);
          padding: 7px 12px;
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .suggestion-text { font-size: 11px; color: var(--accent); font-family: 'JetBrains Mono', monospace; }
        .btn-apply {
          background: var(--accent);
          color: #0d0d0d;
          border: none;
          border-radius: var(--radius);
          padding: 4px 10px;
          font-size: 11px;
          font-weight: 700;
          font-family: 'Syne', sans-serif;
          cursor: pointer;
          white-space: nowrap;
          flex-shrink: 0;
        }

        /* Selector chips strip — fixed single-row, scrollable horizontally */
        .selector-strip {
          background: var(--surface);
          border-bottom: 1px solid var(--border);
          padding: 0 20px;
          display: flex;
          flex-wrap: nowrap;
          gap: 6px;
          align-items: center;
          flex-shrink: 0;
          height: 36px;
          overflow-x: auto;
          overflow-y: hidden;
        }
        .selector-strip::-webkit-scrollbar { height: 3px; }
        .selector-strip::-webkit-scrollbar-thumb { background: var(--border); border-radius: 2px; }
        .selector-item {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          padding: 4px 8px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          color: var(--accent2);
          display: flex;
          align-items: center;
          gap: 6px;
          max-width: 300px;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .selector-remove {
          background: none;
          border: none;
          color: var(--muted);
          cursor: pointer;
          font-size: 14px;
          line-height: 1;
          flex-shrink: 0;
          transition: color 0.15s;
          padding: 0;
        }
        .selector-remove:hover { color: var(--accent2); }

        /* Options panel */
        .opt-group { margin-bottom: 16px; }
        .opt-group-label {
          font-size: 10px;
          font-family: 'JetBrains Mono', monospace;
          letter-spacing: 0.12em;
          color: var(--muted);
          text-transform: uppercase;
          margin-bottom: 8px;
          padding-bottom: 6px;
          border-bottom: 1px solid var(--border);
        }
        .opt-row { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
        .opt-label { font-size: 12px; color: #ccc; }
        .opt-input {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 5px 8px;
          outline: none;
          width: 120px;
          transition: border-color 0.15s;
        }
        .opt-input:focus { border-color: var(--accent); }
        .opt-select {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: var(--radius);
          color: var(--text);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 5px 8px;
          outline: none;
          width: 120px;
        }
        .opt-toggle {
          width: 36px; height: 20px;
          background: var(--border);
          border-radius: 10px;
          border: none;
          cursor: pointer;
          position: relative;
          transition: background 0.2s;
          flex-shrink: 0;
        }
        .opt-toggle.on { background: var(--accent); }
        .opt-toggle::after {
          content: '';
          position: absolute;
          width: 14px; height: 14px;
          background: #fff;
          border-radius: 50%;
          top: 3px; left: 3px;
          transition: transform 0.2s;
        }
        .opt-toggle.on::after { transform: translateX(16px); }

        /* Preview area */
        .preview-area {
          flex: 1;
          overflow: hidden;
          display: flex;
          flex-direction: column;
          background: var(--bg);
        }
        .status-bar {
          flex-shrink: 0;
          height: 32px;
          background: var(--surface);
          border-bottom: 1px solid var(--border);
          display: flex;
          align-items: center;
          padding: 0 16px;
          gap: 8px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          color: var(--muted);
          letter-spacing: 0.08em;
        }
        .status-dot {
          width: 7px; height: 7px;
          border-radius: 50%;
          background: var(--border);
          display: inline-block;
          flex-shrink: 0;
        }
        .status-dot.active { background: var(--accent); box-shadow: 0 0 6px var(--accent); }
        .status-dot.block { background: var(--accent2); box-shadow: 0 0 6px var(--accent2); }

        .iframe-wrap {
          flex: 1;
          position: relative;
          overflow: hidden;
        }
        .preview-iframe {
          width: 100%;
          height: 100%;
          border: none;
          display: block;
        }
        .block-overlay {
          position: absolute;
          inset: 0;
          pointer-events: none;
          border: 2px solid var(--accent2);
          opacity: 0.5;
        }
        .block-hint {
          position: absolute;
          top: 44px;
          left: 50%;
          transform: translateX(-50%);
          background: var(--accent2);
          color: #fff;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          padding: 6px 14px;
          border-radius: 20px;
          pointer-events: none;
          white-space: nowrap;
          z-index: 11;
        }

        .empty-main {
          flex: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          user-select: none;
        }
        .empty-main-title {
          font-size: 20px;
          font-weight: 800;
          color: var(--muted);
          margin-bottom: 6px;
          letter-spacing: -0.02em;
        }
        .empty-main-sub {
          font-size: 12px;
          font-family: 'JetBrains Mono', monospace;
          color: #333;
        }

        /* Spinner */
        @keyframes spin { to { transform: rotate(360deg); } }
        .spinner {
          width: 16px; height: 16px;
          border: 2px solid transparent;
          border-top-color: currentColor;
          border-radius: 50%;
          animation: spin 0.6s linear infinite;
          display: inline-block;
        }

        /* Toast */
        @keyframes slideUp { from { opacity:0; transform: translateY(8px); } to { opacity:1; transform: translateY(0); } }
        .toast {
          position: fixed;
          bottom: 24px;
          left: 50%;
          transform: translateX(-50%);
          padding: 10px 20px;
          border-radius: 4px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          animation: slideUp 0.2s ease;
          z-index: 9999;
          pointer-events: none;
        }
        .toast.ok { background: var(--accent); color: #0d0d0d; }
        .toast.err { background: var(--accent2); color: #fff; }
      `}</style>

      <div className="root">
        {/* Header */}
        <header className="header">
          <span className="header-logo">CONVERT WEBPAGE</span>
          <nav className="nav">
            <a className="nav-link active" href="/">URL → PDF</a>
            <a className="nav-link" href="/htmltopdf">HTML → PDF</a>
            <a className="nav-link" href="/webtoimg">URL → Image</a>
          </nav>
          <UserMenu />
        </header>

        <div className="layout">
          {/* ── Controls bar ── */}
          <div className="controls-bar">
            <span className="url-label">URL</span>
            <input
              className="url-input"
              value={url}
              onChange={e => setUrl(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleLoadPreview()}
              placeholder="https://..."
              spellCheck={false}
            />
            <button className="btn btn-preview" onClick={handleLoadPreview} disabled={!!loading}>
              {loading === 'preview' ? <span className="spinner" /> : '⊞'}
              Edit PDF
            </button>
            <button className="btn btn-pdf" onClick={handleGeneratePdf} disabled={!!loading}>
              {loading === 'pdf' ? <span className="spinner" /> : '↓'}
              Export PDF
            </button>

            <div className="controls-divider" />

            <button
              className={`btn-sm ${settingsOpen ? 'active' : ''}`}
              onClick={() => setSettingsOpen(v => !v)}
            >
              ⚙ Settings
            </button>

            {/* Block controls (only when preview loaded) */}
            {previewHtml && (
              <>
                <div className="controls-divider" />
                <div className="block-controls">
                  <button
                    className={`btn-sm ${isBlockMode ? 'active' : ''}`}
                    onClick={() => setIsBlockMode(v => !v)}
                  >
                    {isBlockMode ? '◉ Blocking' : '○ Block'}
                  </button>
                  <button className="btn-sm" onClick={handleUndo} disabled={!blockedSelectors.length}>↩ Undo</button>
                  <button className="btn-sm" onClick={handleReset} disabled={!blockedSelectors.length}>⊘ Reset</button>
                  {blockedSelectors.length > 0 && (
                    <span style={{ fontFamily: 'JetBrains Mono', fontSize: 11, color: 'var(--accent2)', marginLeft: 4 }}>
                      {blockedSelectors.length} hidden
                    </span>
                  )}
                </div>
              </>
            )}
          </div>

          {/* ── Settings panel (collapsible) ── */}
          <div className={`settings-panel ${settingsOpen ? 'open' : ''}`}>
            <div className="settings-inner">
              {/* Col: Output + Layout + Margins */}
              <div>
                <div className="opt-group">
                  <div className="opt-group-label">Output</div>
                  <div className="opt-row">
                    <span className="opt-label">Filename</span>
                    <input className="opt-input" value={options.filename} onChange={e => opt('filename', e.target.value)} placeholder="auto" />
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Format</span>
                    <select className="opt-select" value={options.format} onChange={e => opt('format', e.target.value)}>
                      {['A4','A3','A5','Letter','Legal'].map(f => <option key={f}>{f}</option>)}
                    </select>
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Scale</span>
                    <input className="opt-input" type="number" min={0.1} max={2} step={0.1} value={options.scale} onChange={e => opt('scale', parseFloat(e.target.value))} />
                  </div>
                </div>
                <div className="opt-group">
                  <div className="opt-group-label">Layout</div>
                  <div className="opt-row">
                    <span className="opt-label">Landscape</span>
                    <button className={`opt-toggle ${options.landscape ? 'on' : ''}`} onClick={() => opt('landscape', !options.landscape)} />
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Print BG</span>
                    <button className={`opt-toggle ${options.printBackground ? 'on' : ''}`} onClick={() => opt('printBackground', !options.printBackground)} />
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Header/Footer</span>
                    <button className={`opt-toggle ${options.displayHeaderFooter ? 'on' : ''}`} onClick={() => opt('displayHeaderFooter', !options.displayHeaderFooter)} />
                  </div>
                </div>
                <div className="opt-group">
                  <div className="opt-group-label">Margins</div>
                  {(['marginTop','marginRight','marginBottom','marginLeft'] as const).map(k => (
                    <div className="opt-row" key={k}>
                      <span className="opt-label">{k.replace('margin', '')}</span>
                      <input className="opt-input" value={options[k]} onChange={e => opt(k, e.target.value)} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Col: Behaviour + Header/Footer */}
              <div>
                <div className="opt-group">
                  <div className="opt-group-label">Behaviour</div>
                  <div className="opt-row">
                    <span className="opt-label">Accept Cookies</span>
                    <button className={`opt-toggle ${options.acceptCookies ? 'on' : ''}`} onClick={() => opt('acceptCookies', !options.acceptCookies)} />
                  </div>
                </div>
                <div className="opt-group">
                  <div className="opt-group-label">Header / Footer</div>
                  <div className="opt-row">
                    <span className="opt-label">Header text</span>
                    <input className="opt-input" value={headerFooter.headerText} onChange={e => setHeaderFooter(prev => ({ ...prev, headerText: e.target.value }))} placeholder="text..." />
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Footer text</span>
                    <input className="opt-input" value={headerFooter.footerText} onChange={e => setHeaderFooter(prev => ({ ...prev, footerText: e.target.value }))} placeholder="text..." />
                  </div>
                  <div className="opt-row">
                    <span className="opt-label">Logo</span>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                      {headerFooter.logoBase64 && (
                        <img src={`data:${headerFooter.logoMime};base64,${headerFooter.logoBase64}`} style={{ height: 24, objectFit: 'contain', borderRadius: 2 }} />
                      )}
                      <label style={{ cursor: 'pointer' }}>
                        <span className="btn-sm" style={{ pointerEvents: 'none' }}>
                          {headerFooter.logoBase64 ? '↺ Change' : '↑ Upload'}
                        </span>
                        <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handleLogoUpload} />
                      </label>
                      {headerFooter.logoBase64 && (
                        <button className="btn-sm" onClick={() => setHeaderFooter(prev => ({ ...prev, logoBase64: '', logoMime: '' }))}>× Remove</button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ── Selector chips strip ── */}
          {blockedSelectors.length > 0 && (
            <div className="selector-strip">
              {blockedSelectors.map((sel, i) => (
                <div className="selector-item" key={i}>
                  <span title={sel}>{sel}</span>
                  <button
                    className="selector-remove"
                    onClick={() => {
                      iframeRef.current?.contentDocument?.querySelector(sel)?.classList.remove('iframe-blocked')
                      setBlockedSelectors(prev => prev.filter((_, j) => j !== i))
                    }}
                  >×</button>
                </div>
              ))}
            </div>
          )}

          {/* ── Preview area (100% width) ── */}
          <div className="preview-area">
            {/* Status bar overlay */}
            {(previewHtml || pdfPreview || loading === 'preview') && (
              <div className="status-bar">
                <span className={`status-dot ${loading === 'preview' ? 'active' : previewHtml ? (isBlockMode ? 'block' : 'active') : 'active'}`} />
                {loading === 'preview'
                  ? (logs.length > 0 ? logs[logs.length - 1] : 'Connecting...')
                  : previewHtml
                    ? isBlockMode ? 'BLOCK MODE — click elements to hide' : 'PREVIEW'
                    : 'PDF OUTPUT'}
              </div>
            )}

            {previewHtml ? (
              <div className="iframe-wrap">
                {isBlockMode && (
                  <>
                    <div className="block-overlay" />
                    <div className="block-hint">◉ Click any element to hide it</div>
                  </>
                )}
                <iframe
                  ref={iframeRef}
                  srcDoc={previewHtml}
                  sandbox="allow-same-origin"
                  className="preview-iframe"
                  style={{ width: '480px', margin: '0 auto', display: 'block' }}
                  title="Preview"
                />
              </div>
            ) : pdfPreview ? (
              <iframe src={pdfPreview} className="preview-iframe" title="PDF Preview" />
            ) : (
              <div className="empty-main">
                <div className="empty-main-title">Nothing loaded</div>
                <div className="empty-main-sub">Enter a URL and press Preview</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
    </>
  )
}

export default ConvertPage