import { useState, useRef } from 'react'
import api from '@/lib/axios'
import { validateUrl, sanitizeFilename } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
import type { ImageSettings } from '@/types/convert'

const BASE = import.meta.env.MODE === 'development'
  ? 'http://localhost:5001/api'
  : 'https://convert-webpage.fly.dev/api'
const API = `${BASE}/convert`

export const IMAGE_DEFAULT_SETTINGS: ImageSettings = {
  filename: '', format: 'png', quality: 90, fullPage: true, width: 1600, height: 900,
}

export function useUrlToImage() {
  const [url, setUrl]                 = useState('')
  const [urlError, setUrlError]       = useState<string | null>(null)
  const [loading, setLoading]         = useState<'preview' | 'capture' | null>(null)
  const [imageUrl, setImageUrl]       = useState<string | null>(null)
  const [imageBlob, setImageBlob]     = useState<Blob | null>(null)
  const [previewHtml, setPreviewHtml] = useState<string | null>(null)
  const [toast, setToast]             = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [logs, setLogs]               = useState<string[]>([])
  const [options, setOptions]         = useState<ImageSettings>(IMAGE_DEFAULT_SETTINGS)
  const [settingsOpen, setSettingsOpen] = useState(() => {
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

  const opt = <K extends keyof ImageSettings>(key: K, val: ImageSettings[K]) =>
    setOptions(prev => ({ ...prev, [key]: val }))

  const handleLoadPreview = async () => {
    const result = validateUrl(url)
    if (!result.ok) { setUrlError(result.error); return }
    setUrlError(null); setLoading('preview'); setImageUrl(null); setImageBlob(null)
    setPreviewHtml(null); blockMode.setBlockedSelectors([]); blockMode.setIsBlockMode(false); setLogs([])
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
        setPreviewHtml(htmlRes.data); showToast('Preview loaded')
      }
    } catch (e: any) { showToast(e.message || 'Failed to load preview', 'err') }
    finally { setLoading(null) }
  }

  const handleCapture = async () => {
    const result = validateUrl(url)
    if (!result.ok && !previewHtml) { setUrlError(result.error); return }
    setLoading('capture')
    try {
      let body: Record<string, unknown>
      if (previewHtml && iframeRef.current) {
        const iframeDoc = iframeRef.current.contentDocument
        if (iframeDoc) {
          iframeDoc.querySelectorAll('.iframe-blocked').forEach(el => {
            ;(el as HTMLElement).style.setProperty('display', 'none', 'important')
            el.classList.remove('iframe-blocked')
          })
          iframeDoc.getElementById('BLOCKER_STYLES_INJECTED')?.remove()
        }
        const liveHtml = '<!DOCTYPE html>\n' + (iframeDoc?.documentElement.outerHTML ?? '')
        body = { url, html: liveHtml, options: { ...options, mobile: true }, blockedSelectors: blockMode.blockedSelectors }
      } else {
        body = { url: result.ok ? result.url : url, options: { ...options, mobile: false }, blockedSelectors: blockMode.blockedSelectors }
      }
      const response = await api.post(`${API}/url-to-image`, body, { responseType: 'blob', withCredentials: true })
      const blob = new Blob([response.data], { type: `image/${options.format}` })
      setImageBlob(blob); setImageUrl(URL.createObjectURL(blob)); setPreviewHtml(null)
      showToast('Screenshot captured')
    } catch { showToast('Capture failed', 'err') }
    finally { setLoading(null) }
  }

  const handleDownload = () => {
    if (!imageBlob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(imageBlob)
    a.download = sanitizeFilename(options.filename) || `screenshot.${options.format}`
    a.click()
  }

  return {
    url, urlError, loading, imageUrl, imageBlob, previewHtml, logs,
    options, settingsOpen, toast, iframeRef,
    ...blockMode,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setImageUrl, setImageBlob, setSettingsOpen,
  }
}
