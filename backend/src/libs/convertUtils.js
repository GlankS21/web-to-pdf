// ========== Error catalog ==========
export const ERROR_CATALOG = {
  INVALID_INPUT:      { status: 400, code: 'INVALID_INPUT',      retryable: false },
  INVALID_URL:        { status: 400, code: 'INVALID_URL',        retryable: false },
  PREVIEW_EXPIRED:    { status: 410, code: 'PREVIEW_EXPIRED',    retryable: false },
  SITE_BLOCKED:       { status: 403, code: 'SITE_BLOCKED',       retryable: false },
  CONVERSION_TIMEOUT: { status: 504, code: 'CONVERSION_TIMEOUT', retryable: true, retryAfterMs: 2000 },
  CONVERSION_FAILED:  { status: 500, code: 'CONVERSION_FAILED',  retryable: false },
};

// ========== Chuẩn hóa lỗi thành API response ==========
export const toApiErrorPayload = (type, message, fallbackError = 'Conversion failed') => {
  const spec = ERROR_CATALOG[type] ?? ERROR_CATALOG.CONVERSION_FAILED;
  return {
    status: spec.status,
    body: {
      error: fallbackError,
      code: spec.code,
      message,
      retryable: spec.retryable,
      ...(spec.retryAfterMs ? { retryAfterMs: spec.retryAfterMs } : {}),
    },
  };
};

// ========== Phân loại lỗi convert ==========
export const classifyConvertError = (error, fallbackMessage = 'Unexpected conversion error') => {
  const message = error?.message || fallbackMessage;
  const lower = String(message).toLowerCase();

  if (lower.includes('site_blocked') || lower.includes('anti-bot') || lower.includes('cloudflare protection')) {
    return toApiErrorPayload('SITE_BLOCKED', 'The target website blocked access from this server (Cloudflare / anti-bot protection)');
  }

  if (
    lower.includes('preview expired')
    || lower.includes('target closed')
    || lower.includes('session closed')
    || lower.includes('connection closed')
    || lower.includes('browser has disconnected')
    || lower.includes('browser disconnected')
    || lower.includes('protocol error')
    || lower.includes('target.detached')
  ) {
    return toApiErrorPayload('PREVIEW_EXPIRED', 'Preview expired, please reload preview');
  }

  if (lower.includes('timeout') || lower.includes('timed out')) {
    return toApiErrorPayload('CONVERSION_TIMEOUT', message);
  }

  return toApiErrorPayload('CONVERSION_FAILED', message);
};

// ========== Validate URL đầu vào ==========
export const validateHttpUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, message: 'URL is required' };
  }
  try {
    const parsed = new URL(rawUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return { ok: false, message: 'URL must start with http:// or https://' };
    }
    if (!parsed.hostname || parsed.hostname.length < 2 || parsed.hostname.startsWith('.') || parsed.hostname.endsWith('.')) {
      return { ok: false, message: 'URL must have a valid hostname' };
    }
    if (rawUrl.length > 2048) {
      return { ok: false, message: 'URL is too long' };
    }
    return { ok: true, value: parsed.toString() };
  } catch {
    return { ok: false, message: 'Invalid URL format' };
  }
};
