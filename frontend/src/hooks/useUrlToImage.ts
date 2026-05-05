import { useState, useRef, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { sharedConvertService } from '@/services/convert/sharedConvertService'
import { imageConvertService } from '@/services/convert/imageConvertService'
import { CONVERT_SLOW_WARNING_MS, getConvertErrorMessage } from '@/services/convert/errorUtils'
import { validateUrl, sanitizeFilename, isSafeSelector } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
import { useResponsiveSettingsOpen } from './useResponsiveSettingsOpen'
import type { ImageSettings } from '@/types/convert'
import type { ConvertImagePayload } from '@/services/convert/imageConvertService'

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
  const [logs, setLogs]               = useState<string[]>([])
  const [options, setOptions]         = useState<ImageSettings>(IMAGE_DEFAULT_SETTINGS)
  const { settingsOpen, setSettingsOpen } = useResponsiveSettingsOpen()

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const blockMode = useBlockMode(iframeRef, previewHtml)

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    if (type === 'err') {
      toast.error(msg)
      return
    }
    toast.success(msg)
  }

  const withSlowNotice = async <T>(label: string, action: () => Promise<T>): Promise<T> => {
    const timerId = window.setTimeout(() => {
      showToast(`${label} занимает больше времени, чем обычно. Пожалуйста, подождите...`)
    }, CONVERT_SLOW_WARNING_MS)

    try {
      return await action()
    } finally {
      window.clearTimeout(timerId)
    }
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
      const selectors = await sharedConvertService.getSelectors(normalized.url)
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
  }, [suggestedSelectors, blockMode])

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
        const remembered = await sharedConvertService.getSelectors(result.url)
        if (remembered?.length) {
          blockMode.setBlockedSelectors(remembered.filter(isSafeSelector))
        }
      } catch {
        // selector suggestion is best-effort only
      }

      const id = await withSlowNotice('Загрузка предпросмотра', () =>
        sharedConvertService.streamPreview(result.url, options.width || 1600, msg => setLogs(prev => [...prev, msg])),
      )
      if (id) {
        const html = await sharedConvertService.getPreviewHtml(id)
        setPreviewId(id); setPreviewHtml(html); showToast('Предпросмотр загружен')
      }
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Не удалось загрузить предпросмотр'), 'err')
    }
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

      let payload: ConvertImagePayload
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
      const blob = await withSlowNotice('Захват изображения', () => imageConvertService.convertUrlToImage(payload))
      setImageBlob(blob); setImageUrl(URL.createObjectURL(blob)); setPreviewHtml(null); setPreviewId(null)
      showToast('Скриншот создан')
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Не удалось выполнить захват'), 'err')
    }
    finally { setLoading(null) }
  }

  const handleDownload = () => {
    if (!imageBlob) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(imageBlob)
    a.download = sanitizeFilename(options.filename) || `скриншот.${options.format}`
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
    options, settingsOpen, iframeRef, imageLayout,
    ...blockMode,
    handleUrlChange, handleLoadPreview, handleCapture,
    handleDownload, opt, setImageUrl, setImageBlob, setSettingsOpen,
  }
}
