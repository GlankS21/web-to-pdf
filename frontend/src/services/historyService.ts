import api from '@/lib/axios'
import type { HistoryItem } from '@/types/convert'

export const historyService = {
  async getHistory(): Promise<HistoryItem[]> {
    const { data } = await api.get<HistoryItem[]>('/history')
    return data
  },

  async downloadItem(id: string, filename: string): Promise<void> {
    const response = await api.get(`/history/${id}/download`, { responseType: 'blob' })
    const blob = new Blob([response.data])
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = filename
    a.click()
  },
}
