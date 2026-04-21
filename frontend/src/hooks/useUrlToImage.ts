import { useState, useRef, useEffect, useCallback } from 'react'
import { convertService } from '@/services/convertService'
import { validateUrl, sanitizeFilename, isSafeSelector } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
import type { ImageSettings } from '@/types/convert'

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
  const [previewId, setPreviewId]     = useState<string | null>(null)
  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([])
  const [toast, setToast]             = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [logs, setLogs]               = useState<string[]>([])
  const [options, setOptions]         = useState<ImageSettings>(IMAGE_DEFAULT_SETTINGS)
  const [settingsOpen, setSettingsOpen] = useState(() => {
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

  const fetchSuggestions = useCallback(async (inputUrl: string) => {
    const normalized = validateUrl(inputUrl)
    if (!normalized.ok) return
    try {
      const selectors = await convertService.getSelectors(normalized.url)
      setSuggestedSelectors(selectors ?? [])
    } catch {
      setSuggestedSelectors([])
    }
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
  }, [previewHtml, suggestedSelectors, applySuggested])

  const handleLoadPreview = async () => {
    const result = validateUrl(url)
    if (!result.ok) { setUrlError(result.error); return }
    setUrlError(null); setLoading('preview'); setImageUrl(null); setImageBlob(null)
    setPreviewHtml(null); setPreviewId(null); blockMode.setBlockedSelectors([]); blockMode.setIsBlockMode(false); setLogs([])
    try {
      // Pull cached selectors for this URL/domain pattern and pre-apply them.
      try {
        const remembered = await convertService.getSelectors(result.url)
        if (remembered?.length) {
          blockMode.setBlockedSelectors(remembered.filter(isSafeSelector))
        }
      } catch {
        // selector suggestion is best-effort only
      }

      const id = await convertService.streamPreview(result.url, options.width || 1600, msg => setLogs(prev => [...prev, msg]))
      if (id) {
        const html = await convertService.getPreviewHtml(id)
        setPreviewId(id); setPreviewHtml(html); showToast('Preview loaded')
      }
    } catch (e: any) { showToast(e.message || 'Failed to load preview', 'err') }
    finally { setLoading(null) }
  }

  const handleCapture = async () => {
    const result = validateUrl(url)
    if (!result.ok && !previewHtml) { setUrlError(result.error); return }
    setLoading('capture')
    try {
      const mergedBlockedSelectors = [
        ...new Set([
          ...blockMode.blockedSelectors,
          ...suggestedSelectors.filter(isSafeSelector),
        ]),
      ]

      let payload: Parameters<typeof convertService.convertUrlToImage>[0]
      if (previewId) {
        payload = {
          url: result.ok ? result.url : url,
          previewId,
          options,
          blockedSelectors: mergedBlockedSelectors,
        }
      } else {
        payload = { url: result.ok ? result.url : url, options, blockedSelectors: mergedBlockedSelectors }
      }
      const blob = await convertService.convertUrlToImage(payload)
      setImageBlob(blob); setImageUrl(URL.createObjectURL(blob)); setPreviewHtml(null); setPreviewId(null)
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

  const imageLayout = {
    paperW: options.width || 1600,
    paperH: options.height || 900,
    mTop: 0, mRight: 0, mBottom: 0, mLeft: 0,
    printableW: options.width || 1600,
  }

  return {
    url, urlError, loading, imageUrl, imageBlob, previewHtml, logs,
    options, settingsOpen, toast, iframeRef, imageLayout,
    ...blockMode,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setImageUrl, setImageBlob, setSettingsOpen,
  }
}
