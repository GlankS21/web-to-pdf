import { useState, useMemo } from 'react'
import { pdfConvertService } from '@/services/convert/pdfConvertService'
import { CONVERT_SLOW_WARNING_MS, getConvertErrorMessage } from '@/services/convert/errorUtils'
import { sanitizeFilename, validateHtmlContent } from '@/lib/security'
import type { HeaderFooterConfig, PdfSettings } from '@/types/convert'

type MediaItem = { type: 'img'; src: string } | { type: 'svg'; content: string }

export const HTML_PDF_DEFAULT_SETTINGS: PdfSettings = {
  filename: '', format: 'A4', landscape: false,
  marginTop: '20mm', marginRight: '10mm',
  marginBottom: '20mm', marginLeft: '10mm',
  displayHeaderFooter: true, pageBreak: false,
}
export const HTML_HF_DEFAULT: HeaderFooterConfig = { headerText: '', footerText: '', logoBase64: '', logoMime: '' }

export function useHtmlToPdf() {
  const [mode, setMode]               = useState<'paste' | 'upload'>('paste')
  const [htmlContent, setHtmlContent] = useState('')
  const [fileName, setFileName]       = useState('')
  const [loading, setLoading]         = useState(false)
  const [pdfPreview, setPdfPreview]   = useState<string | null>(null)
  const [toast, setToast]             = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [options, setOptions]         = useState<PdfSettings>(HTML_PDF_DEFAULT_SETTINGS)
  const [headerFooter, setHeaderFooter] = useState<HeaderFooterConfig>(HTML_HF_DEFAULT)
  const [settingsOpen, setSettingsOpen] = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1200 : true
  })

  const showToast = (msg: string, type: 'ok' | 'err' = 'ok') => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 3000)
  }

  const withSlowNotice = async <T>(label: string, action: () => Promise<T>): Promise<T> => {
    const timerId = window.setTimeout(() => {
      showToast(`${label} is taking longer than usual. Please wait...`)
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
    if (file.size > 5 * 1024 * 1024) { showToast('File too large (max 5 MB)', 'err'); return }
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = () => setHtmlContent(reader.result as string)
    reader.readAsText(file)
  }

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) { showToast('Logo too large (max 512 KB)', 'err'); return }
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
      const blob = await withSlowNotice('PDF conversion', () =>
        pdfConvertService.convertHtmlToPdf({ html: htmlContent, options: safeOptions, headerFooter }),
      )
      setPdfPreview(URL.createObjectURL(blob))
      showToast('PDF generated')
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Generation failed'), 'err')
    }
    finally { setLoading(false) }
  }

  const handleDownloadPdf = () => {
    if (!pdfPreview) return
    const a = document.createElement('a')
    a.href = pdfPreview
    a.download = sanitizeFilename(options.filename) || 'document.pdf'
    a.click()
  }

  return {
    mode, setMode,
    htmlContent, setHtmlContent,
    fileName, loading, pdfPreview, setPdfPreview,
    options, headerFooter, setHeaderFooter,
    settingsOpen, mediaItems, toast,
    opt, handleFileUpload, handleLogoUpload,
    handleGenerate, handleDownloadPdf, setSettingsOpen,
  }
}
