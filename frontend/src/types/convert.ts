/* ─────────────────────────────────────────────────────
   Primitive / shared value types
───────────────────────────────────────────────────── */

export type PdfFormat = 'A4' | 'A3' | 'A5' | 'Letter' | 'Legal'

export type ImageFormat = 'png' | 'jpeg' | 'webp'

export type ConvertLoading = 'preview' | 'pdf' | 'capture' | null

export type NotificationType = 'success' | 'error' | 'info' | 'warning'

export type ConversionType = 'url-to-pdf' | 'html-to-pdf' | 'url-to-image'

/** @deprecated use ConversionType */
export type ConversionTab = ConversionType | 'screenshot'

/* ─────────────────────────────────────────────────────
   Domain models
───────────────────────────────────────────────────── */

export interface Viewport {
  width?: number
  height?: number
  deviceScaleFactor?: number
  isMobile?: boolean
  hasTouch?: boolean
  isLandscape?: boolean
}

export interface HeaderFooterConfig {
  headerText: string
  footerText: string
  logoBase64: string
  logoMime: string
}

export interface PdfOptions {
  format?: PdfFormat
  landscape?: boolean
  printBackground?: boolean
  scale?: number
  pageRanges?: string
  marginTop?: string
  marginRight?: string
  marginBottom?: string
  marginLeft?: string
  viewport?: Viewport
  displayHeaderFooter?: boolean
  headerTemplate?: string
  footerTemplate?: string
  width?: string
  height?: string
}

export interface PdfSettings {
  filename: string
  format: PdfFormat
  landscape: boolean
  scale: number
  printBackground: boolean
  marginTop: string
  marginRight: string
  marginBottom: string
  marginLeft: string
  displayHeaderFooter: boolean
  acceptCookies: boolean
}

export interface ImageSettings {
  filename: string
  format: ImageFormat
  quality: number
  fullPage: boolean
  width: number
  height: number
}

/* ─────────────────────────────────────────────────────
   SSE / streaming
───────────────────────────────────────────────────── */

export type ConvertLogLevel = 'info' | 'warn' | 'error'

export interface ConvertLog {
  message: string
  level?: ConvertLogLevel
  ts?: number
}

/* ─────────────────────────────────────────────────────
   API request / response shapes
───────────────────────────────────────────────────── */

export interface UrlToPdfData {
  url: string
  filename?: string
  options?: PdfOptions
}

export interface HtmlToPdfData {
  html: string
  filename?: string
  options?: Omit<PdfOptions, 'styleTemplate' | 'cleanMode' | 'mainContentOnly' | 'removeElements'>
}

export interface ScreenshotData {
  url: string
  filename?: string
  fullPage?: boolean
  type?: ImageFormat
  viewport?: Viewport
}

export interface HistoryItem {
  _id: string
  type: ConversionType
  filename: string
  sourceUrl?: string
  createdAt: string
  downloadUrl: string
}

/* ─────────────────────────────────────────────────────
   UI / store shapes
───────────────────────────────────────────────────── */

export interface Notification {
  message: string
  type: NotificationType
}

export interface ConversionHistory {
  id: string
  type: ConversionTab
  timestamp: Date
  filename: string
  status: 'success' | 'error'
}

export interface PreviewData {
  url: string
  blob: Blob
  filename: string
  timestamp: Date
}
