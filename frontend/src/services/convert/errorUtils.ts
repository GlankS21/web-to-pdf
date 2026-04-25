import axios from 'axios'

export const CONVERT_TIMEOUT_MS = 120_000
export const CONVERT_SLOW_WARNING_MS = 20_000
export const CONVERT_TIMEOUT_MESSAGE = 'Conversion is taking too long. Please try again or use a simpler page.'

export function getConvertErrorMessage(error: unknown, fallback = 'Conversion failed'): string {
  if (axios.isAxiosError(error)) {
    if (error.code === 'ECONNABORTED' || /timeout/i.test(error.message || '')) {
      return CONVERT_TIMEOUT_MESSAGE
    }

    const apiMessage =
      typeof error.response?.data === 'object' &&
      error.response?.data &&
      'message' in error.response.data &&
      typeof (error.response.data as { message?: unknown }).message === 'string'
        ? ((error.response.data as { message: string }).message)
        : null

    if (apiMessage) return apiMessage
    if (typeof error.message === 'string' && error.message.trim()) return error.message
  }

  if (error instanceof Error) {
    if (error.name === 'AbortError') return CONVERT_TIMEOUT_MESSAGE
    if (error.message?.trim()) return error.message
  }

  return fallback
}
