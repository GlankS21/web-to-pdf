const previewCache = new Map();

const SESSION_STORE_TTL = 48 * 60 * 60_000;
const MAX_SESSION_STORES = 500;
const MAX_CACHED_PAGES = 10;

const selectorMemory = new Map();
const headerFooterMemory = new Map();

const domainKey = (rawUrl) => {
  const { hostname } = new URL(rawUrl);
  return `${hostname}/*`;
};

// ========== chuẩn hoá URL ==========
export const toUrlPattern = (rawUrl) => {
  const { hostname, pathname } = new URL(rawUrl);
  const segments = pathname.replace(/\/$/, '').split('/');

  const lastSegment = segments[segments.length - 1];
  const looksLikeId = /^\d+$/.test(lastSegment) || lastSegment.length > 8;
  if (looksLikeId) segments[segments.length - 1] = '*';

  return hostname + segments.join('/');
};

// ========== lưu selectors và header/footer vào memory ==========
export const setPreview = (html, ttlMs = 10 * 60_000) => {
  const previewId = Math.random().toString(36).substring(7);
  previewCache.set(previewId, html);
  setTimeout(() => previewCache.delete(previewId), ttlMs);
  return previewId;
};

export const getPreviewHtml = (previewId) => previewCache.get(previewId) ?? null;

const pageCache = new Map();
const PAGE_TTL  = 8 * 60_000;

// ========== lưu cache của page đã load  ==========
const getSessionStore = (memoryMap, sessionId) => {
  const now = Date.now();
  const existing = memoryMap.get(sessionId);
  if (existing && existing.expiresAt > now) {
    existing.expiresAt = now + SESSION_STORE_TTL;
    return existing.store;
  }

  if (existing) memoryMap.delete(sessionId);
  if (memoryMap.size >= MAX_SESSION_STORES) {
    let oldestKey = null;
    let oldestExp = Infinity;
    for (const [sid, entry] of memoryMap.entries()) {
      if (entry.expiresAt < oldestExp) {
        oldestExp = entry.expiresAt;
        oldestKey = sid;
      }
    }
    if (oldestKey) memoryMap.delete(oldestKey);
  }

  const store = new Map();
  memoryMap.set(sessionId, { store, expiresAt: now + SESSION_STORE_TTL });
  return store;
};

// ========== lấy cache nếu chưa hết hạn ==========
const peekSessionStore = (memoryMap, sessionId) => {
  const now = Date.now();
  const entry = memoryMap.get(sessionId);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    memoryMap.delete(sessionId);
    return null;
  }
  return entry.store;
};

// ========== quản lý cache của page đã load  ==========
const evictOldestPageCache = () => {
  if (pageCache.size < MAX_CACHED_PAGES) return;
  const oldestKey = pageCache.keys().next().value;
  if (!oldestKey) return;
  const oldest = pageCache.get(oldestKey);
  if (!oldest) return;
  clearTimeout(oldest.timer);
  oldest.browser?.close?.().catch(() => {});
  pageCache.delete(oldestKey);
};

// ========== lưu cache của page đã load  ==========
export const setPageCache = (previewId, browser, page, url, vpW) => {
  const existing = pageCache.get(previewId);
  if (existing) {
    clearTimeout(existing.timer);
    existing.browser?.close?.().catch(() => {});
  }

  evictOldestPageCache();

  const timer = setTimeout(() => {
    const entry = pageCache.get(previewId);
    if (entry) {
      entry.browser?.close?.().catch(() => {});
      pageCache.delete(previewId);
    }
  }, PAGE_TTL);
  pageCache.set(previewId, { browser, page, url, vpW, timer });
};

export const getPageCache = (previewId) => pageCache.get(previewId) ?? null;

export const removePageCache = async (previewId) => {
  const entry = pageCache.get(previewId);
  if (!entry) return;
  clearTimeout(entry.timer);
  try { await entry.browser?.close?.(); } catch {}
  pageCache.delete(previewId);
};

export const evictPageCacheIfNeeded = async (maxSize) => {
  if (pageCache.size < maxSize) return;
  const oldestKey = pageCache.keys().next().value;
  if (oldestKey) await removePageCache(oldestKey);
};

export const saveSelectors = (sessionId, url, selectors) => {
  if (!sessionId) return;

  const pattern = toUrlPattern(url);
  const hostPattern = domainKey(url);
  const store = getSessionStore(selectorMemory, sessionId);

  if (!selectors?.length) {
    // Xóa selectors đã lưu khi user bỏ hết block
    store.delete(pattern);
    return;
  }

  store.set(pattern, [...selectors]);

  const existingHostSelectors = store.get(hostPattern) ?? [];
  store.set(hostPattern, [...new Set([...existingHostSelectors, ...selectors])]);

  console.log(`Saved ${selectors.length} selectors for [${sessionId}] → ${pattern}`);
};

export const getSavedSelectors = (sessionId, url) => {
  const pattern = toUrlPattern(url);
  const hostPattern = domainKey(url);
  const store = peekSessionStore(selectorMemory, sessionId);
  if (!store) return [];

  const exact = store.get(pattern) ?? [];
  if (exact.length) return exact;

  return store.get(hostPattern) ?? [];
};

export const saveHeaderFooter = (sessionId, url, config) => {
  if (!sessionId) return;
  const pattern = toUrlPattern(url);
  const store = getSessionStore(headerFooterMemory, sessionId);
  store.set(pattern, config);
  console.log(`Saved header/footer for [${sessionId}] → ${pattern}`);
};

export const getSavedHeaderFooter = (sessionId, url) => {
  if (!sessionId) return null;
  const pattern = toUrlPattern(url);
  return peekSessionStore(headerFooterMemory, sessionId)?.get(pattern) ?? null;
};

// ========== Нормализация заблокированных селекторов ==========
export const resolveBlockedSelectors = (sessionId, url, blockedSelectors) => {
  const normalize = (sels) => [...new Set(
    (Array.isArray(sels) ? sels : [])
      .filter((s) => typeof s === 'string')
      .map((s) => s.trim())
      .filter(Boolean)
  )];
  // Nếu client gửi tường minh array (kể cả rỗng) → dùng đúng giá trị đó, không fallback
  if (Array.isArray(blockedSelectors)) return normalize(blockedSelectors);
  // Không gửi gì (null/undefined) → dùng selectors đã lưu
  if (!sessionId || !url) return [];
  return normalize(getSavedSelectors(sessionId, url));
};
