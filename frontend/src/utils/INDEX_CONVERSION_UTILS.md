# Conversion Utilities - Client-Side Processing

Các utilities này được sao chép từ backend để có thể xử lý dữ liệu **client-side** mà không cần gọi API.

## Lợi ích
- **Tốc độ**: Không cần gọi server
- **Offline**: Hoạt động mà không cần internet
- **Giảm tải server**: Giảm bandwidth

## Các Utilities

### 1. **htmlProcessing.ts** - Xử lý HTML
```typescript
// Chuyển URL tương đối thành tuyệt đối
await absolutifyUrls(html, baseUrl)

// Xoá scripts, disable forms, etc
sanitizeHtml(doc)

// Nhúng fonts vào CSS
await inlineFonts(doc, baseUrl)

// Ẩn các selectors CSS
applyBlockedSelectors(doc, ['#ad-banner', '.popup'])
```

### 2. **pdfUtils.ts** - PDF Constants & Templates
```typescript
// Paper sizes
PAPER_W, PAPER_H  // A4, A3, Letter, Legal

// Mobile viewport
MOBILE_UA, MOBILE_VP

// Builder functions
buildHeaderTemplate({ headerText, logoBase64, logoMime })
buildFooterTemplate({ footerText })

// CSS helpers
getPdfStylesCSS(doc)      // Hide UI elements
applyPdfStyles(doc)       // Apply hiding
getPageBreakCSS()         // Page break styles
```

### 3. **convertMemory.ts** - In-Memory Cache
```typescript
// Lưu suggestions vào bộ nhớ (session-based, không DB)
saveSelectors(sessionId, url, ['#ad', '.popup'])
getSavedSelectors(sessionId, url)

// Header/Footer configs
saveHeaderFooter(sessionId, url, { footerText: 'Page 1' })
getSavedHeaderFooter(sessionId, url)

// URL pattern matching
toUrlPattern(url)  // example.com/page/* (for pattern matching)
```

### 4. **previewProcessor.ts** - Preview Processing
```typescript
// Process HTML string thành preview
const html = await processHtmlForPreview(inputHtml, {
  url: 'https://example.com',
  blockedSelectors: ['#ad'],
  inlineFonts: true,
  mobile: true
})

// Hoặc process trong iframe (realistic rendering)
const doc = await processPreviewInIframe(inputHtml, options)

// Cleanup styling
cleanupBlockedSelectorStyles(doc)
```

## Use Cases

### Use Case 1: Client-side Preview Generation
```typescript
// Không cần API call - generate preview ngay trên client
const preview = await processHtmlForPreview(html, {
  url: baseUrl,
  blockedSelectors: userSelectedSelectors,
  inlineFonts: true
});
// Hiển thị preview HTML
```

### Use Case 2: Auto-suggest Selectors (Client-side)
```typescript
// Tìm common selectors client-side
const commonSelectors = ['#header', '#nav', '.ad', '.popup'];
// Đặt vào suggestions
```

### Use Case 3: Save User Preferences
```typescript
// User select selectors → save to client-side memory
const sessionId = getCookie('sessionId');
saveSelectors(sessionId, url, blockedSelectors);

// Next visit to same domain → auto-apply
const saved = getSavedSelectors(sessionId, url);
```

## Notes
- Tất cả logic là **pure JavaScript** - không phụ thuộc backend
- **SessionId** dùng từ cookies - không dùng database
- Có thể mở rộng để lưu vào **localStorage** hoặc **IndexedDB**
- Font inlining có thể mất thời gian với website lớn
- `DOMParser` có giới hạn với JavaScript (không thể load external resources như Puppeteer)

## Khi nào dùng Client-side vs API

| Tình huống | Client-side | API |
|-----------|-----------|-----|
| Preview từ HTML string | ✅ | ❌ |
| Preview từ URL (cần JS execution) | ❌ | ✅ (Puppeteer) |
| Absolutify URLs | ✅ | ✅ |
| Sanitize HTML | ✅ | ✅ |
| Inline fonts | ✅ | ✅ |
| Generate PDF | ❌ | ✅ (Puppeteer) |
| Generate Image | ❌ | ✅ (Puppeteer) |
| Save history | ❌ | ✅ (DB) |

## Future Optimization

Có thể optimize thêm:
1. Migrate `convertMemory` sang **localStorage** hoặc **IndexedDB** (persist across sessions)
2. Implement **Web Worker** cho heavy processing (font inlining, sanitization)
3. Cache inlined fonts client-side
