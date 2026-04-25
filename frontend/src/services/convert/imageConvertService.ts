import api from '@/lib/axios'
import type { ImageSettings } from '@/types/convert'
import { CONVERT_TIMEOUT_MS } from './errorUtils'

export interface ConvertImagePayload {
  url: string
  html?: string
  previewId?: string
  options: ImageSettings
  blockedSelectors: string[]
}

export const imageConvertService = {
  async convertUrlToImage(payload: ConvertImagePayload): Promise<Blob> {
    const { data } = await api.post('/convert/url-to-image', payload, {
      responseType: 'blob',
      timeout: CONVERT_TIMEOUT_MS,
    })
    return new Blob([data], { type: `image/${payload.options.format}` })
  },
}
