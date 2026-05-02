# Web-to-PDF Converter

Ứng dụng chuyển đổi URL/HTML sang PDF và ảnh screenshot, với tính năng preview trực tiếp, block mode (chọn element để ẩn khỏi PDF), và lịch sử chuyển đổi.

---

## Tech Stack

| Layer | Công nghệ |
|---|---|
| Backend | Node.js + Express 5, Puppeteer + Stealth plugin, MongoDB/Mongoose |
| Frontend | React 19 + TypeScript, Vite, Tailwind CSS v4, Zustand |
| Auth | JWT cookie, Refresh token, Google OAuth, email reset (Resend) |
| Deploy | Backend → Fly.io · Frontend → Vercel |

---

## Tính năng

- **URL → PDF**: Preview trước, block mode (click element để ẩn), header/footer tùy chỉnh
- **HTML → PDF**: Paste hoặc upload file `.html`, preview A4 live
- **URL → Screenshot**: Chụp ảnh trang web (PNG/JPEG/WebP)
- **History**: Lưu lịch sử convert cho user đã đăng nhập

---

## Chạy local

### Backend
```bash
cd backend
npm install
npm run dev        # nodemon, port 5001
```

Env vars cần có (`.env`):
```
MONGODB_URI=
JWT_SECRET=
REFRESH_TOKEN_SECRET=
GOOGLE_CLIENT_ID=
RESEND_API_KEY=
CLIENT_URL=http://localhost:5173
```

### Frontend
```bash
cd frontend
npm install
npm run dev        # Vite, port 5173
```

---

## Deploy

### Backend → Fly.io
```bash
cd backend
npm run deploy:fly
# tương đương: flyctl deploy --config fly.toml --remote-only
```

> **Nếu `fly.exe` báo lỗi "No application is associated..."**: symlink bị hỏng.
> Fix: `iwr https://fly.io/install.ps1 -useb | iex` rồi chạy `C:\Users\<user>\.fly\bin\flyctl.exe` trực tiếp.

### Frontend → Vercel
Push lên GitHub, Vercel tự deploy theo `vercel.json`.

---

## Cấu trúc thư mục

```
backend/src/
  controllers/
    convertController.js      ← URL→PDF pipeline chính
    htmltopdfController.js
    UrltoimageController.js
    authController.js
    historyController.js
  libs/
    puppeteerUtils.js         ← launch/close browser, request blocking
    pdfUtils.js               ← applyBlockedSelectors
    convertmemory.js          ← in-memory cache: preview HTML, page cache, selectors
    pdftemplates.js           ← header/footer HTML template
    fileutils.js              ← tạo filename, lưu history, cleanup cron
    db.js
  models/  routes/  middlewares/

frontend/src/
  pages/                      ← ConvertPage, HtmlToPdf, WebToImage, HistoryPage, Auth...
  hooks/
    useUrlToPdf.ts            ← SSE preview + convert flow
    useHtmlToPdf.ts
    useUrlToImage.ts
    useBlockMode.ts           ← click-to-block element trong iframe
  services/  stores/  lib/
```

---

## PDF Conversion Flow (URL→PDF)

### Bước 1 — Preview (`POST /api/convert/preview-website`)
```
User nhập URL
→ launchBrowser() + createPage()
→ gotoPage(url) chờ networkidle2
→ capturePageHtml() — inject <base>, lấy page.content()
→ setPreview(html) — lưu HTML → trả previewId
→ setPageCache(previewId, browser, page, url, vpW) — GIỮ browser sống
→ SSE stream "done" + previewId về frontend
```
Frontend hiển thị HTML trong iframe từ `GET /api/convert/preview/:id`.

> **Lưu ý quan trọng:** Browser Puppeteer vẫn sống trong RAM từ lúc preview đến lúc convert. Iframe chỉ dùng để xem, **convert dùng page Puppeteer thật**, không phải HTML của iframe.

### Bước 2 — Convert (`POST /api/convert/convert-preview`)
```
→ getPageCache(previewId) — lấy browser + page gốc
→ prepareLivePageForPdf(page)
    ├─ setViewport, emulateMediaType
    ├─ autoScroll() — trigger lazy-load
    ├─ waitForImages(), cleanupInactiveUi()
    ├─ disable animations (addStyleTag)
    └─ applyBlockedSelectors() — hide element user đã chọn block
→ extractStableHtml(page)
    ├─ markPruneCandidates() — tag hidden elements
    ├─ cloneNode(documentElement)
    ├─ xóa script/noscript/iframe/template
    ├─ force inline style cho hidden elements
    ├─ strip on* event attributes
    ├─ inject <base href> + layout fix CSS
    └─ trả về clean HTML string
→ renderPdfFromCleanHtml(browser, cleanHtml)
    ├─ createPage(browser) — page MỚI, sạch
    ├─ setContent(cleanHtml) — load HTML tĩnh
    ├─ waitForImages() + fonts.ready
    ├─ await page.pdf() ← phải await, không return trực tiếp
    └─ page.close()
→ removePageCache(previewId) — đóng browser gốc
→ saveSelectors(), saveHistory()
→ res.send(pdfBuffer)
```

---

## Các bug quan trọng đã gặp — ĐỌC TRƯỚC KHI SỬA PDF CODE

### 1. Không chỉ dùng `getComputedStyle().display === 'none'`
Rất nhiều kỹ thuật CSS ẩn element mà KHÔNG set `display:none`:

| Kỹ thuật | `display` value | Cách detect đúng |
|---|---|---|
| `grid-template-rows: 0fr` | `'grid'` | `rect.height === 0` |
| `max-height: 0 + overflow: hidden` | `'block'` | `rect.height === 0` |
| `.question:not(.opened) .answer` | `'grid'/'block'` | `rect.height === 0` |
| Checkbox toggle ẩn submenu | `'block'` | `rect.height === 0` |

**→ Cách đúng: `getBoundingClientRect().height === 0`**
```js
if (
  rect.height === 0          // ← chỉ height, KHÔNG phải width && height
  && node.childElementCount > 0
  && !style.display.startsWith('inline')
  && style.position !== 'absolute'
  && style.position !== 'fixed'
) { /* collapsed, mark để ẩn */ }
```

### 2. `visibility:hidden` / `opacity:0` — KHÔNG xóa khỏi DOM
Những element này **vẫn chiếm layout space**. Xóa → layout collapse → element xung quanh đè nhau.

- ❌ Sai: `node.remove()`
- ✅ Đúng: giữ trong DOM, force inline:
  ```js
  node.style.setProperty('visibility', 'hidden', 'important');
  node.style.setProperty('opacity', '0', 'important');
  ```

### 3. `return page.pdf()` KHÔNG await trong try/finally → crash Node.js
```js
// ❌ SAI — finally chạy ngay, đóng page trước khi pdf() xong
return cleanPage.pdf(pdfOptions);

// ✅ ĐÚNG
const buf = await cleanPage.pdf(pdfOptions);
return buf;
```

### 4. `<style>` / `<link>` có `getComputedStyle().display === 'none'`
Browser trả về `display:none` cho các tag này → bị mark → bị xóa → **PDF không có CSS gì cả**.

```js
const SKIP_TAGS = new Set(['style', 'link', 'meta', 'base', 'title', 'head', 'script', 'noscript', 'template']);
// Luôn skip các tag này trước khi check computed style
```

### 5. `maxScan = 5000` — sai với trang phức tạp
Trang bất động sản có >5000 element → element ở cuối không được scan → không mark → hiện ra trong PDF.

```js
// ❌ Sai
if (scanned >= maxScan) return;

// ✅ Đúng: bỏ limit, dùng closest() để skip children đã xử lý
if (node.closest('[data-pdf-prune]')) return; // parent đã mark → con skip
```

### 6. `cloneDoc.head` có thể là `null`
Một số trang HTML bất thường → sau `replaceChild` thì `cloneDoc.head = null` → crash `insertBefore`.

```js
if (!cloneDoc.head) {
  const head = cloneDoc.createElement('head');
  cloneDoc.documentElement.insertBefore(head, cloneDoc.documentElement.firstChild);
}
```

### 7. Overlay/popup: xóa hẳn. Hidden layout element: force inline style
- `[data-pdf-cleanup]`, `[data-pdf-blocked]` (overlay, position:fixed) → `.remove()` (không ảnh hưởng flow layout)
- `[data-pdf-prune]` (hidden/collapsed element trong flow) → `display:none !important` inline, KHÔNG xóa

---

## Block Mode (ẩn element khỏi PDF)

User click vào element trong iframe preview → `useBlockMode.ts` ghi lại CSS selector → khi convert, selector được truyền vào `applyBlockedSelectors()` → Puppeteer hide element trên live page trước khi extract HTML.

Selectors được lưu theo URL pattern (session cookie) để gợi ý lại lần sau.
