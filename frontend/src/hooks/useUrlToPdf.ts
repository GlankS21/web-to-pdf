import { useState, useRef, useEffect, useCallback } from 'react'
import { sharedConvertService } from '@/services/convert/sharedConvertService'
import { pdfConvertService } from '@/services/convert/pdfConvertService'
import { CONVERT_SLOW_WARNING_MS, getConvertErrorMessage } from '@/services/convert/errorUtils'
import { validateUrl, sanitizeFilename, isSafeSelector } from '@/lib/security'
import { useBlockMode } from './useBlockMode'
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
  displayHeaderFooter: false, pageBreak: false,
}
export const HF_DEFAULT: HeaderFooterConfig = { headerText: '', footerText: '', logoBase64: '', logoMime: '' }

export function useUrlToPdf() {
  const [url, setUrl]                               = useState('')
  const [urlError, setUrlError]                     = useState<string | null>(null)
  const [loading, setLoading]                       = useState<'preview' | 'pdf' | null>(null)
  const [pdfPreview, setPdfPreview]                 = useState<string | null>(null)
  const [previewHtml, setPreviewHtml]               = useState<string | null>(null)
  const [previewId, setPreviewId]                   = useState<string | null>(null)
  const [previewViewportW, setPreviewViewportW]     = useState<number | null>(null)
  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([])
  const [toast, setToast]                           = useState<{ msg: string; type: 'ok' | 'err' } | null>(null)
  const [logs, setLogs]                             = useState<string[]>([])
  const [options, setOptions]                       = useState<PdfSettings>(PDF_DEFAULT_SETTINGS)
  const [headerFooter, setHeaderFooter]             = useState<HeaderFooterConfig>(HF_DEFAULT)
  const [settingsOpen, setSettingsOpen]             = useState(() => {
    return typeof window !== 'undefined' ? window.innerWidth >= 1200 : true
  })

  const iframeRef = useRef<HTMLIFrameElement>(null)
  const layoutBindKey = `${options.format}|${options.landscape ? 'L' : 'P'}|${options.marginTop}|${options.marginRight}|${options.marginBottom}|${options.marginLeft}`
  const blockMode = useBlockMode(iframeRef, previewHtml, layoutBindKey)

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
    setUrlError(null); setLoading('preview'); setPdfPreview(null); setPreviewHtml(null); setPreviewId(null)
    setPreviewViewportW(null)
    blockMode.setIsBlockMode(false); setLogs([])
    try {
      const layout = calcPdfLayout(options)
      const id = await withSlowNotice('Preview loading', () =>
        sharedConvertService.streamPreview(result.url, layout.printableW, msg => setLogs(prev => [...prev, msg])),
      )
      if (id) {
        const html = await sharedConvertService.getPreviewHtml(id)
        setPreviewId(id); setPreviewHtml(html); setPreviewViewportW(layout.printableW); showToast('Edit PDF loaded')
      }
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Failed to load preview'), 'err')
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

      // Reuse existing preview cache if available — avoids reloading the page
      let activePreviewId = previewId
      const needsPreviewReload = !activePreviewId || previewViewportW !== layout.printableW
      if (needsPreviewReload) {
        const generatedPreviewId = await withSlowNotice('Preparing conversion', () =>
          sharedConvertService.streamPreview(
            safeUrl,
            layout.printableW,
            msg => setLogs(prev => [...prev, msg]),
          ),
        )
        if (!generatedPreviewId) throw new Error('Failed to prepare hidden preview')
        activePreviewId = generatedPreviewId
        setPreviewId(generatedPreviewId)
        setPreviewViewportW(layout.printableW)
      }

      const iframeDoc = iframeRef.current?.contentDocument
      const livePreviewHtml = iframeDoc?.documentElement?.outerHTML || undefined

      const blob = await withSlowNotice('PDF conversion', () =>
        pdfConvertService.convertPreview({
          previewId: activePreviewId ?? undefined,
          url: safeUrl,
          previewHtml: livePreviewHtml,
          options: safeOpts,
          blockedSelectors: blockMode.blockedSelectors,
          headerFooter,
        }),
      )
      setPdfPreview(URL.createObjectURL(blob)); setPreviewHtml(null); setPreviewId(null); setPreviewViewportW(null); showToast('PDF generated')
    } catch (error) {
      showToast(getConvertErrorMessage(error, 'Failed to generate PDF'), 'err')
    }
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
    url, urlError, loading, pdfPreview, previewHtml, logs,
    options, headerFooter, toast, iframeRef, settingsOpen,
    pdfLayout: calcPdfLayout(options),
    ...blockMode,
    handleUrlChange, handleLoadPreview, handleGeneratePdf,
    handleDownloadPdf, opt, setHeaderFooter, handleLogoUpload,
    setPdfPreview, setSettingsOpen,
  }
}
