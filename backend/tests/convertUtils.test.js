import { describe, it, expect } from 'vitest'
import { validateHttpUrl, classifyConvertError } from '../src/libs/convertUtils.js'

describe('проверить HTTP-адрес', () => {
  it('принимает URL-адреса HTTPS', () => {
    const res = validateHttpUrl('https://example.com')
    expect(res.ok).toBe(true)
  })

  it('принимает URL-адреса HTTP', () => {
    const res = validateHttpUrl('http://example.com')
    expect(res.ok).toBe(true)
  })

  it('отклоняет протокол FTP', () => {
    const res = validateHttpUrl('ftp://example.com')
    expect(res.ok).toBe(false)
    expect(res.message).toContain('http:// or https://')
  })

  it('отклоняет недопустимый формат URL-адреса', () => {
    const res = validateHttpUrl('not-a-valid-url')
    expect(res.ok).toBe(false)
    expect(res.message).toBe('Invalid URL format')
  })

  it('отклоняет слишком длинные URL-адреса', () => {
    const long = 'http://' + 'a'.repeat(2050) + '.com'
    const res = validateHttpUrl(long)
    expect(res.ok).toBe(false)
    expect(res.message).toBe('URL is too long')
  })

  it('отклоняет URL-адреса без допустимого имени хоста', () => {
    const res = validateHttpUrl('http://.com')
    expect(res.ok).toBe(false)
    expect(res.message).toBe('URL must have a valid hostname')
  })
})

describe('классификация ошибок конвертации', () => {
  it('классифицирует сообщения Cloudflare и Anti-bot как SITE_BLOCKED', () => {
    const payload = classifyConvertError(new Error('Cloudflare protection blocked access'))
    expect(payload.body.code).toBe('SITE_BLOCKED')
    expect(payload.status).toBe(403)
    expect(payload.body.retryable).toBe(false)
  })

  it('классифицирует отключение браузера как PREVIEW_EXPIRED', () => {
    const payload = classifyConvertError(new Error('browser has disconnected while rendering'))
    expect(payload.body.code).toBe('PREVIEW_EXPIRED')
    expect(payload.status).toBe(410)
  })

  it('классифицирует ошибки тайм-аута как CONVERSION_TIMEOUT', () => {
    const payload = classifyConvertError(new Error('Navigation timeout of 30000 ms exceeded'))
    expect(payload.body.code).toBe('CONVERSION_TIMEOUT')
    expect(payload.status).toBe(504)
    expect(payload.body.retryable).toBe(true)
  })

  it('возвращается к CONVERSION_FAILED для неизвестных ошибок', () => {
    const payload = classifyConvertError(new Error('Unexpected failure'))
    expect(payload.body.code).toBe('CONVERSION_FAILED')
    expect(payload.status).toBe(500)
  })
})
