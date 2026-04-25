import api from '@/lib/axios'
import type { HeaderFooterConfig, PdfSettings } from '@/types/convert'
import { CONVERT_TIMEOUT_MS } from './errorUtils'

export interface ConvertPreviewPayload {
  previewId?: string
  url: string
  previewHtml?: string
  options: PdfSettings
  blockedSelectors: string[]
  headerFooter: HeaderFooterConfig
}

export const pdfConvertService = {
  async convertUrlToPdf(payload: {
    url: string
    options: PdfSettings
    blockedSelectors: string[]
    headerFooter: HeaderFooterConfig
  }): Promise<Blob> {
    const { data } = await api.post('/convert/url-to-pdf', payload, {
      responseType: 'blob',
      timeout: CONVERT_TIMEOUT_MS,
    })
    return new Blob([data], { type: 'application/pdf' })
  },

  async convertPreview(payload: ConvertPreviewPayload): Promise<Blob> {
    const { data } = await api.post('/convert/convert-preview', payload, {
      responseType: 'blob',
      timeout: CONVERT_TIMEOUT_MS,
    })
    return new Blob([data], { type: 'application/pdf' })
  },

  async convertHtmlToPdf(payload: {
    html: string
    options: PdfSettings
    headerFooter: HeaderFooterConfig
  }): Promise<Blob> {
    const { data } = await api.post('/convert/html-to-pdf', payload, {
      responseType: 'blob',
      timeout: CONVERT_TIMEOUT_MS,
    })
    return new Blob([data], { type: 'application/pdf' })
  },
}
