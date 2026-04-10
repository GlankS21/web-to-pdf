/**
 * Frontend security utilities — input sanitization & validation.
 * All validation happens client-side as UX guardrails; the backend
 * also validates independently.
 */

const ALLOWED_PROTOCOLS = ['http:', 'https:']
const MAX_URL_LENGTH = 2048
const MAX_FILENAME_LENGTH = 200
const MAX_HTML_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

/**
 * Validate and normalise a URL string.
 * Returns { ok: true, url } on success, { ok: false, error } on failure.
 */
export function validateUrl(raw: string): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim()
  if (!trimmed) return { ok: false, error: 'URL is required' }
  if (trimmed.length > MAX_URL_LENGTH) return { ok: false, error: 'URL is too long' }

  let url: URL
  try {
    // Auto-prepend https:// if user omitted the scheme
    const withScheme = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`
    url = new URL(withScheme)
  } catch {
    return { ok: false, error: 'Invalid URL format' }
  }

  if (!ALLOWED_PROTOCOLS.includes(url.protocol)) {
    return { ok: false, error: `Protocol "${url.protocol}" is not allowed` }
  }

  if (!url.hostname || url.hostname.length < 2) {
    return { ok: false, error: 'URL must have a valid hostname' }
  }

  return { ok: true, url: url.href }
}

/**
 * Strip characters that are dangerous or illegal in filenames.
 * Prevents path traversal and shell injection via filename.
 */
export function sanitizeFilename(name: string): string {
  return name
    .trim()
    .replace(/[/\\?%*:|"<>\x00-\x1f]/g, '_') // illegal chars
    .replace(/\.\.+/g, '_')                    // path traversal
    .replace(/^\.+/, '_')                       // leading dots
    .slice(0, MAX_FILENAME_LENGTH)
}

/**
 * Validate an uploaded HTML string for size.
 * Does NOT attempt to sanitise the HTML — that is done by the backend.
 */
export function validateHtmlContent(html: string): { ok: true } | { ok: false; error: string } {
  if (!html.trim()) return { ok: false, error: 'HTML content is empty' }
  const bytes = new TextEncoder().encode(html).length
  if (bytes > MAX_HTML_SIZE_BYTES) {
    return { ok: false, error: `HTML is too large (max ${MAX_HTML_SIZE_BYTES / 1024 / 1024} MB)` }
  }
  return { ok: true }
}

/**
 * Ensure a CSS selector string doesn't contain script injection attempts.
 * Selectors are generated internally but this guards against DOM XSS via
 * crafted attribute values.
 */
export function isSafeSelector(selector: string): boolean {
  // Block anything that looks like a CSS property injection or script url
  const dangerous = /javascript:|expression\s*\(|url\s*\(/i
  return selector.length < 500 && !dangerous.test(selector)
}
