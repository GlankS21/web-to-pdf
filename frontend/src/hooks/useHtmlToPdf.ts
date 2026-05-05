import { useState, useMemo } from 'react'
import { toast } from 'sonner'
import { pdfConvertService } from '@/services/convert/pdfConvertService'
import { CONVERT_SLOW_WARNING_MS, getConvertErrorMessage } from '@/services/convert/errorUtils'
import { sanitizeFilename, validateHtmlContent } from '@/lib/security'
import { useResponsiveSettingsOpen } from './useResponsiveSettingsOpen'
import type { HeaderFooterConfig, PdfSettings } from '@/types/convert'

type MediaItem = { type: 'img'; src: string } | { type: 'svg'; content: string }

export const HTML_PDF_DEFAULT_SETTINGS: PdfSettings = {
  filename: '', format: 'A4', landscape: false,
  marginTop: '20mm', marginRight: '10mm',
  marginBottom: '20mm', marginLeft: '10mm',
  displayHeaderFooter: true,
}
export const HTML_HF_DEFAULT: HeaderFooterConfig = { headerText: '', footerText: '', logoBase64: '', logoMime: '' }

export function useHtmlToPdf() {
  const [mode, setMode]               = useState<'paste' | 'upload'>('paste')
  const [htmlContent, setHtmlContent] = useState('')
  const [fileName, setFileName]       = useState('')
  const [loading, setLoading]         = useState(false)
  const [pdfPreview, setPdfPreview]   = useState<string | null>(null)
  const [options, setOptions]         = useState<PdfSettings>(HTML_PDF_DEFAULT_SETTINGS)
  const [headerFooter, setHeaderFooter] = useState<HeaderFooterConfig>(HTML_HF_DEFAULT)
  const { settingsOpen, setSettingsOpen } = useResponsiveSettingsOpen()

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

  const opt = <K extends keyof PdfSettings>(key: K, val: PdfSettings[K]) =>
    setOptions(prev => ({ ...prev, [key]: val }))

  const mediaItems = useMemo((): MediaItem[] => {
    if (!htmlContent.trim()) return []
    try {
      const doc = new DOMParser().parseFromString(htmlContent, 'text/html')
      const items: MediaItem[] = []
      doc.querySelectorAll('img[src]').forEach(el => {
        const src = el.getAttribute('src') ?? ''
        if (src && !src.startsWith('javascript:')) items.push({ type: 'img', src })
      })
      doc.querySelectorAll('svg').forEach(el => items.push({ type: 'svg', content: el.outerHTML }))
      return items
    } catch { return [] }
  }, [htmlContent])

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 5 * 1024 * 1024) { showToast('Файл слишком большой (макс. 5 МБ)', 'err'); return }
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => setHtmlContent(reader.result as string)
    reader.readAsText(file)
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) { showToast('Логотип слишком большой (макс. 512 КБ)', 'err'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const result = reader.result as string
      const [meta, base64] = result.split(',')
      setHeaderFooter(prev => ({ ...prev, logoBase64: base64, logoMime: meta.replace('data:', '').replace(';base64', '') }))
    }
    reader.readAsDataURL(file)
  }

  const handleGenerate = async () => {
    const validation = validateHtmlContent(htmlContent)
    if (!validation.ok) { showToast(validation.error, 'err'); return }
    setLoading(true)
    try {
      const safeOptions = { ...options, filename: sanitizeFilename(options.filename) }
      const blob = await withSlowNotice('Конвертация PDF', () =>
        pdfConvertService.convertHtmlToPdf({ html: htmlContent, options: safeOptions, headerFooter }),
      )
      setPdfPreview(URL.createObjectURL(blob))
      showToast('PDF успешно создан')
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Не удалось выполнить генерацию'), 'err')
    }
    finally { setLoading(false) }
  }

  const handleDownloadPdf = () => {
    if (!pdfPreview) return
    const a = document.createElement('a')
    a.href = pdfPreview
    a.download = sanitizeFilename(options.filename) || 'документ.pdf'
    a.click()
  }

  return {
    mode, setMode,
    htmlContent, setHtmlContent,
    fileName, loading, pdfPreview, setPdfPreview,
    options, headerFooter, setHeaderFooter,
    settingsOpen, mediaItems,
    opt, handleFileUpload, handleLogoUpload,
    handleGenerate, handleDownloadPdf, setSettingsOpen,
  }
}
