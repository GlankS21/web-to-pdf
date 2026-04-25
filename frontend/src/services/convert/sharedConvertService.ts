import api from '@/lib/axios'
import { CONVERT_TIMEOUT_MESSAGE, CONVERT_TIMEOUT_MS } from './errorUtils'
import type { HeaderFooterConfig } from '@/types/convert'

export const sharedConvertService = {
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
    const timeoutId = setTimeout(() => controller.abort(), CONVERT_TIMEOUT_MS)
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
          const eventData = JSON.parse(part.slice(6))
          if (eventData.type === 'log') onLog(eventData.message)
          else if (eventData.type === 'done') previewId = eventData.previewId
          else if (eventData.type === 'error') throw new Error(eventData.message)
        }
      }

      return previewId
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error(CONVERT_TIMEOUT_MESSAGE)
      }
      throw error
    } finally {
      clearTimeout(timeoutId)
    }
  },

  async getPreviewHtml(previewId: string): Promise<string> {
    const { data } = await api.get(`/convert/preview/${previewId}`)
    return data
  },
}
