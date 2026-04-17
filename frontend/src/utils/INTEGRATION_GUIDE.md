# Integration Guide - Sử dụng Client-Side Utilities

Hướng dẫn tích hợp các conversion utilities vào components/hooks hiện tại.

## 🎯 Mục tiêu
- Giảm API calls (không cần gọi `/selectors/suggest` và `/header-footer/suggest`)
- Xử lý HTML client-side khi có thể
- Giữ nguyên backend API để tương thích

## 📋 Các bước tích hợp

### 1️⃣ Replace Suggestions API Calls (Không thay đổi backend)

**Hiện tại** (`useUrlToPdf.ts` lines 66-76):
```typescript
const fetchSuggestions = useCallback(async (inputUrl: string) => {
  try {
    const { data } = await api.get(`${API}/selectors/suggest`, ...)  // ❌ API call
    if (data.selectors?.length) setSuggestedSelectors(data.selectors)
  } catch {}
  try {
    const { data } = await api.get(`${API}/header-footer/suggest`, ...) // ❌ API call
    if (data.config) setHeaderFooter(data.config)
  } catch {}
}, [])
```

**Tối ưu hóa với client-side**:
```typescript
import { useClientSideSuggestions } from '@/hooks/useClientSideSuggestions'

// Thay fetchSuggestions với:
const clientSuggestions = useClientSideSuggestions(url)
const { suggestedSelectors, suggestedHeaderFooter } = clientSuggestions

useEffect(() => {
  if (suggestedSelectors.length) setSuggestedSelectors(suggestedSelectors)
}, [suggestedSelectors])

useEffect(() => {
  if (suggestedHeaderFooter) setHeaderFooter(suggestedHeaderFooter)
}, [suggestedHeaderFooter])

// Optional: Save when user confirms
const handleApplyConfig = () => {
  clientSuggestions.saveSuggestedHeaderFooter(headerFooter)
}
```

---

### 2️⃣ Process HTML Client-side (Preview)

**Hiện tại** (`useUrlToPdf.ts` lines 100-125):
```typescript
const response = await fetch(`${BASE}/convert/preview`, {  // ❌ API call
  method: 'POST',
  body: JSON.stringify({ url: result.url, mobile: true }),
})
// Process SSE ...
```

**Tối ưu hóa** (client-side):
```typescript
import { processHtmlForPreview } from '@/utils/previewProcessor'

// Option A: Generate preview from HTML string (if available)
const preview = await processHtmlForPreview(htmlContent, {
  url: baseUrl,
  blockedSelectors: blockMode.blockedSelectors,
  inlineFonts: true,
  mobile: true
})

// Option B: Still use API but save results client-side
const response = await fetch(`${BASE}/convert/preview`, ...)
// ... then ...
const previewId = ev.previewId
clientSuggestions.saveSuggestedSelectors(blockMode.blockedSelectors)
```

---

### 3️⃣ Apply Blocked Selectors Client-side

**Hiện tại** (`useUrlToPdf.ts` lines 134-141):
```typescript
if (previewHtml && iframeRef.current?.contentDocument) {
  const iframeDoc = iframeRef.current.contentDocument
  // Manual cleanup ...
}
```

**Tối ưu hóa**:
```typescript
import { cleanupBlockedSelectorStyles } from '@/utils/previewProcessor'

if (previewHtml && iframeRef.current?.contentDocument) {
  const iframeDoc = iframeRef.current.contentDocument
  cleanupBlockedSelectorStyles(iframeDoc)  // ✅ Centralized
}
```

---

### 4️⃣ Save User Preferences

**Thêm logic để tự động lưu**:
```typescript
// When user finishes editing selectors/header-footer
useEffect(() => {
  const timer = setTimeout(() => {
    clientSuggestions.saveSuggestedSelectors(blockMode.blockedSelectors)
    if (headerFooter.footerText || headerFooter.headerText) {
      clientSuggestions.saveSuggestedHeaderFooter(headerFooter)
    }
  }, 2000)  // Debounce
  return () => clearTimeout(timer)
}, [blockMode.blockedSelectors, headerFooter])
```

---

## 📊 Before & After

### API Calls Trước
```
User visits website A → 2 API calls (selectors, header-footer)
User revisits website A → 2 API calls again ❌
```

### API Calls Sau
```
User visits website A → 0 API calls (loaded from client memory) ✅
User revisits website A → 0 API calls (instant from cache) ✅
```

### Network Impact
- **Trước**: ~50 requests/day = ~50 API calls
- **Sau**: ~0-5 API calls (chỉ new websites)
- **Tiết kiệm**: ~90-99% calls đến `/selectors/suggest` và `/header-footer/suggest`

---

## 🔄 Hybrid Approach (Recommended)

Có thể dùng `useHybridSuggestions` để:
1. Try client-side memory first (instant)
2. Fallback to API nếu không có (first visit)
3. Save result từ API vào client memory (next visit)

```typescript
const suggestions = useHybridSuggestions(
  url,
  async (inputUrl) => {
    const { data: selectors } = await api.get(`${API}/selectors/suggest`, ...)
    const { data: config } = await api.get(`${API}/header-footer/suggest`, ...)
    return { selectors: selectors.selectors, config: config.config }
  }
)

console.log(suggestions.source)  // "client" or "api"
```

---

## ⚙️ Advanced Optimizations

### Persist to LocalStorage (Optional)
```typescript
// convertMemory.ts
export function saveSelectorsToStorage(sessionId: string, url: string, selectors: string[]) {
  const key = `convert:${sessionId}:${url}`
  localStorage.setItem(key, JSON.stringify(selectors))
}
```

### Use Web Worker for Heavy Processing
```typescript
// For large HTML with many fonts
const worker = new Worker('htmlProcessor.worker.ts')
worker.postMessage({ html, baseUrl })
worker.onmessage = (e) => setProcessedHtml(e.data)
```

### IndexedDB for Large Cache
```typescript
// For websites with many saved configs
const db = await openDB('convertDB')
const store = db.createObjectStore('suggestions')
await store.put({ url, selectors, headerFooter })
```

---

## 🚀 Migration Path

### Phase 1: Zero-breaking changes
- Add new utilities & hooks
- Backend API remains unchanged
- No changes to existing components

### Phase 2: Optional integration
- Add `useClientSideSuggestions` to `useUrlToPdf`
- Keep API as fallback

### Phase 3: Full optimization
- Deprecate API endpoints for suggestions
- Migrate all to client-side memory
- Keep API for actual PDF/Image generation (still needs Puppeteer)

---

## 📝 Implementation Checklist

- [ ] Add `useClientSideSuggestions` to `useUrlToPdf` hook
- [ ] Test suggestions load from client memory
- [ ] Test fallback to API if no client memory
- [ ] Verify selectors auto-apply on revisit
- [ ] Save header/footer config on user confirm
- [ ] Monitor API call reduction
- [ ] Add localStorage persistence (optional)
- [ ] Document in code comments

---

## 🔗 Files to Modify

1. `hooks/useUrlToPdf.ts` - Main hook (optional, use client suggestions)
2. `hooks/useHtmlToPdf.ts` - HTML-to-PDF hook (similar approach)
3. `hooks/useUrlToImage.ts` - URL-to-image hook (similar approach)
4. `components/converter/ConvertPage.tsx` - If needed

---

## ✅ What Works Without Backend Changes
- ✅ Suggestions caching (client-side)
- ✅ HTML sanitization (client-side)
- ✅ URL absolutification (client-side)
- ✅ Font inlining (client-side)
- ✅ Blocked selectors management (client-side)

## ❌ Still Requires Backend/Puppeteer
- ❌ PDF generation (needs Puppeteer)
- ❌ Image generation (needs Puppeteer)
- ❌ URL preview with JS execution (needs Puppeteer)
- ❌ History saving (needs database)
