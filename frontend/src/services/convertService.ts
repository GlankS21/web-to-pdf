import api from '@/lib/axios'
import type { PdfSettings, ImageSettings, HeaderFooterConfig } from '@/types/convert'

export const convertService = {
  async getSelectors(url: string): Promise<string[]> {
    const { data } = await api.get('/convert/selectors/suggest', { params: { url } })
    return data.selectors ?? []
  },

  async getHeaderFooterSuggestion(url: string): Promise<HeaderFooterConfig | null> {
    const { data } = await api.get('/convert/header-footer/suggest', { params: { url } })
    return data.config ?? null
  },

  async streamPreview(url: string, viewportWidth: number, onLog: (msg: string) => void): Promise<string> {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 120_000)
    const response = await fetch(`${api.defaults.baseURL}/convert/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ url, viewportWidth }),
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`Preview request failed (${response.status})`)
    if (!response.body) throw new Error('Preview stream missing response body')

    try {
      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''; let previewId = ''
      while (true) {
        const { done, value } = await reader.read(); if (done) break
        buffer += decoder.decode(value, { stream: true })
        const parts = buffer.split('\n\n'); buffer = parts.pop() || ''
        for (const part of parts) {
          if (!part.startsWith('data: ')) continue
          const ev = JSON.parse(part.slice(6))
          if (ev.type === 'log')        onLog(ev.message)
          else if (ev.type === 'done')  previewId = ev.previewId
          else if (ev.type === 'error') throw new Error(ev.message)
        }
      }
      return previewId
    } catch (e: any) {
      if (e?.name === 'AbortError') throw new Error('Preview timeout after 120s')
      throw e
    } finally {
      clearTimeout(timeoutId)
    }
  },

  async getPreviewHtml(previewId: string): Promise<string> {
    const { data } = await api.get(`/convert/preview/${previewId}`)
    return data
  },

  async convertUrlToPdf(payload: {
    url: string
    options: PdfSettings
    blockedSelectors: string[]
    headerFooter: HeaderFooterConfig
  }): Promise<Blob> {
    const { data } = await api.post('/convert/url-to-pdf', payload, { responseType: 'blob', timeout: 120_000 })
    return new Blob([data], { type: 'application/pdf' })
  },

  async convertPreview(payload: {
    previewId?: string
    url: string
    previewHtml?: string
    options: PdfSettings
    blockedSelectors: string[]
    headerFooter: HeaderFooterConfig
  }): Promise<Blob> {
    const { data } = await api.post('/convert/convert-preview', payload, { responseType: 'blob', timeout: 120_000 })
    return new Blob([data], { type: 'application/pdf' })
  },

  async convertHtmlToPdf(payload: {
    html: string
    options: PdfSettings
    headerFooter: HeaderFooterConfig
  }): Promise<Blob> {
    const { data } = await api.post('/convert/html-to-pdf', payload, { responseType: 'blob' })
    return new Blob([data], { type: 'application/pdf' })
  },

  async convertUrlToImage(payload: {
    url: string
    html?: string
    previewId?: string
    options: ImageSettings
    blockedSelectors: string[]
  }): Promise<Blob> {
    const { data } = await api.post('/convert/url-to-image', payload, { responseType: 'blob', timeout: 120_000 })
    return new Blob([data], { type: `image/${payload.options.format}` })
  },
}
