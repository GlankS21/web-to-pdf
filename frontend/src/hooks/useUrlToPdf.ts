import { useState, useRef, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import { sharedConvertService } from '@/services/convert/sharedConvertService'
import { pdfConvertService } from '@/services/convert/pdfConvertService'
import { CONVERT_SLOW_WARNING_MS, getConvertErrorMessage } from '@/services/convert/errorUtils'
import { validateUrl, sanitizeFilename, isSafeSelector } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
import { useResponsiveSettingsOpen } from './useResponsiveSettingsOpen'
import type { HeaderFooterConfig, PdfSettings } from '@/types/convert'

const PAPER_W_PX: Record<string, number> = { A4: 794, A3: 1123, Letter: 816, Legal: 816 }
const PAPER_H_PX: Record<string, number> = { A4: 1123, A3: 1587, Letter: 1056, Legal: 1344 }
const MM_TO_PX = 3.7795

export interface PdfLayout {
  paperW: number; paperH: number
  mTop: number; mRight: number; mBottom: number; mLeft: number
  printableW: number
}

export const calcPdfLayout = (opts: PdfSettings): PdfLayout => {
  const paperW   = opts.landscape ? (PAPER_H_PX[opts.format] ?? 1123) : (PAPER_W_PX[opts.format] ?? 794)
  const paperH   = opts.landscape ? (PAPER_W_PX[opts.format] ?? 794)  : (PAPER_H_PX[opts.format] ?? 1123)
  const mTop     = Math.round(parseFloat(opts.marginTop    || '20') * MM_TO_PX)
  const mRight   = Math.round(parseFloat(opts.marginRight  || '10') * MM_TO_PX)
  const mBottom  = Math.round(parseFloat(opts.marginBottom || '20') * MM_TO_PX)
  const mLeft    = Math.round(parseFloat(opts.marginLeft   || '10') * MM_TO_PX)
  const printableW = paperW - mLeft - mRight
  return { paperW, paperH, mTop, mRight, mBottom, mLeft, printableW }
}

export const PDF_DEFAULT_SETTINGS: PdfSettings = {
  filename: '', format: 'A4', landscape: false,
  marginTop: '20mm', marginRight: '10mm',
  marginBottom: '20mm', marginLeft: '10mm',
  displayHeaderFooter: false,
}
export const HF_DEFAULT: HeaderFooterConfig = { headerText: '', footerText: '', logoBase64: '', logoMime: '' }

export function useUrlToPdf() {
  const [url, setUrl]                               = useState('')
  const [urlError, setUrlError]                     = useState<string | null>(null)
  const [loading, setLoading]                       = useState<'preview' | 'pdf' | null>(null)
  const [pdfPreview, setPdfPreview]                 = useState<string | null>(null)
  const [previewHtml, setPreviewHtml]               = useState<string | null>(null)
  const [previewId, setPreviewId]                   = useState<string | null>(null)
  const [previewViewportWidth, setPreviewViewportWidth] = useState<number | null>(null)

  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([])
  const [logs, setLogs]                             = useState<string[]>([])
  const [options, setOptions]                       = useState<PdfSettings>(PDF_DEFAULT_SETTINGS)
  const [headerFooter, setHeaderFooter]             = useState<HeaderFooterConfig>(HF_DEFAULT)
  const { settingsOpen, setSettingsOpen }           = useResponsiveSettingsOpen()

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const layoutBindKey = `${options.format}|${options.landscape ? 'L' : 'P'}|${options.marginTop}|${options.marginRight}|${options.marginBottom}|${options.marginLeft}`
  const blockMode = useBlockMode(iframeRef, previewHtml, layoutBindKey)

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

  const opt = <K extends keyof PdfSettings>(key: K, val: PdfSettings[K]) =>
    setOptions(prev => ({ ...prev, [key]: val }))

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.size > 512 * 1024) { showToast('Логотип слишком большой (макс. 512 КБ)', 'err'); return }
    const reader = new FileReader()
    reader.onload = () => {
      const res = reader.result as string
      const [meta, base64] = res.split(',')
      setHeaderFooter(prev => ({ ...prev, logoBase64: base64, logoMime: meta.replace('data:', '').replace(';base64', '') }))
    }
    reader.readAsDataURL(file)
  }

  const fetchSuggestions = useCallback(async (inputUrl: string) => {
    if (!inputUrl.startsWith('http')) return
    try {
      const selectors = await sharedConvertService.getSelectors(inputUrl)
      if (selectors.length) setSuggestedSelectors(selectors)
    } catch {}
    try {
      const config = await sharedConvertService.getHeaderFooterSuggestion(inputUrl)
      if (config) setHeaderFooter(config)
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
    setUrlError(null); setLoading('preview'); setPdfPreview(null); setPreviewHtml(null); setPreviewId(null); setPreviewViewportWidth(null)
    blockMode.setIsBlockMode(false); setLogs([])
    try {
      const layout = calcPdfLayout(options)
      const id = await withSlowNotice('Загрузка предпросмотра', () =>
        sharedConvertService.streamPreview(result.url, layout.printableW, msg => setLogs(prev => [...prev, msg])),
      )
      if (id) {
        const html = await sharedConvertService.getPreviewHtml(id)
        setPreviewId(id)
        setPreviewViewportWidth(layout.printableW)
        setPreviewHtml(html)
        showToast('Режим редактирования PDF загружен')
      }
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Не удалось загрузить предпросмотр'), 'err')
    }
    finally { setLoading(null) }
  }

  const handleGeneratePdf = async () => {
    const result = validateUrl(url)
    if (!result.ok) { setUrlError(result.error); return }
    setLoading('pdf')
    try {
      const safeUrl = result.url
      const safeOpts = { ...options, filename: sanitizeFilename(options.filename) }
      const layout = calcPdfLayout(options)
      setLogs([])

      // Backend dùng trang Puppeteer đang sống từ cache — không cần gửi HTML
      // Nếu chưa có preview, load ngầm trước rồi convert ngay
      let activePreviewId = previewId
      const shouldRefreshPreview =
        !!activePreviewId &&
        Number.isFinite(previewViewportWidth) &&
        previewViewportWidth !== layout.printableW

      if (!activePreviewId || shouldRefreshPreview) {
        const generatedPreviewId = await withSlowNotice('Подготовка конвертации', () =>
          sharedConvertService.streamPreview(
            safeUrl,
            layout.printableW,
            msg => setLogs(prev => [...prev, msg]),
          ),
        )
        if (!generatedPreviewId) throw new Error('Не удалось подготовить скрытый предпросмотр')
        activePreviewId = generatedPreviewId
        setPreviewId(generatedPreviewId)
        setPreviewViewportWidth(layout.printableW)
      }

      const blob = await withSlowNotice('Конвертация PDF', () =>
        pdfConvertService.convertPreview({
          previewId: activePreviewId!,
          options: safeOpts,
          blockedSelectors: blockMode.blockedSelectors,
          headerFooter,
        }),
      )
      setPdfPreview(URL.createObjectURL(blob)); setPreviewHtml(null); setPreviewId(null); setPreviewViewportWidth(null); showToast('PDF успешно создан')
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Не удалось создать PDF'), 'err')
    }
    finally { setLoading(null) }
  }

  const handleDownloadPdf = () => {
    if (!pdfPreview) return
    const a = document.createElement('a')
    a.href = pdfPreview
    a.download = sanitizeFilename(options.filename) || 'документ.pdf'
    a.click()
  }

  return {
    url, urlError, loading, pdfPreview, previewHtml, logs,
    options, headerFooter, iframeRef, settingsOpen,
    pdfLayout: calcPdfLayout(options),
    ...blockMode,
    handleUrlChange, handleLoadPreview, handleGeneratePdf,
    handleDownloadPdf, opt, setHeaderFooter, handleLogoUpload,
    setPdfPreview, setSettingsOpen,
  }
}
