# Quick Reference - Client-Side Utilities

Copy-paste examples để nhanh chóng sử dụng utilities.

## 1️⃣ Import Utilities

```typescript
// HTML processing
import {
  absolutifyUrls,
  sanitizeHtml,
  inlineFonts,
  applyBlockedSelectors,
} from "@/utils/htmlProcessing";

// PDF utilities
import {
  buildHeaderTemplate,
  buildFooterTemplate,
  applyPdfStyles,
  MOBILE_UA,
} from "@/utils/pdfUtils";

// Memory/Cache
import {
  getSavedSelectors,
  saveSelectors,
  toUrlPattern,
} from "@/utils/convertMemory";

// Preview processor
import { processHtmlForPreview } from "@/utils/previewProcessor";

// React hook
import { useClientSideSuggestions } from "@/hooks/useClientSideSuggestions";
```

---

## 2️⃣ Common Patterns

### Load Suggestions (Client-side, no API)
```typescript
// In component
const suggestions = useClientSideSuggestions(url);

// Or manually
const selectors = getSavedSelectors(sessionId, url);
const headerFooter = getSavedHeaderFooter(sessionId, url);
```

### Save User Config
```typescript
// Save selectors
saveSelectors(sessionId, url, ["#ad-banner", ".popup"]);

// Save header/footer
saveHeaderFooter(sessionId, url, {
  footerText: "© 2025",
  headerText: "My Company",
});
```

### Process HTML for Preview
```typescript
const preview = await processHtmlForPreview(htmlString, {
  url: "https://example.com",
  blockedSelectors: ["#ad", ".popup"],
  inlineFonts: true,
  mobile: true,
});
```

### Build PDF Templates
```typescript
const headerHtml = buildHeaderTemplate({
  headerText: "Document Title",
  logoBase64: "iVBORw0KGgo...",
  logoMime: "image/png",
});

const footerHtml = buildFooterTemplate({
  footerText: "Company Name",
});
```

---

## 3️⃣ Replace API Calls (Gradual)

### Before (API call)
```typescript
const { data } = await api.get("/convert/selectors/suggest", {
  params: { url },
});
setSuggestedSelectors(data.selectors);
```

### After (Client-side)
```typescript
const suggestions = useClientSideSuggestions(url);
useEffect(() => {
  if (suggestions.suggestedSelectors.length) {
    setSuggestedSelectors(suggestions.suggestedSelectors);
  }
}, [suggestions.suggestedSelectors]);
```

---

## 4️⃣ Full Example: useUrlToPdf Hook

```typescript
import { useClientSideSuggestions } from "@/hooks/useClientSideSuggestions";
import { cleanupBlockedSelectorStyles } from "@/utils/previewProcessor";

export function useUrlToPdfOptimized() {
  const [url, setUrl] = useState("");
  const [headerFooter, setHeaderFooter] = useState(HF_DEFAULT);
  const [blockedSelectors, setBlockedSelectors] = useState<string[]>([]);

  // ✅ Replace fetchSuggestions with this
  const suggestions = useClientSideSuggestions(url);

  useEffect(() => {
    if (suggestions.suggestedSelectors.length) {
      setBlockedSelectors(suggestions.suggestedSelectors);
    }
  }, [suggestions.suggestedSelectors]);

  useEffect(() => {
    if (suggestions.suggestedHeaderFooter) {
      setHeaderFooter(suggestions.suggestedHeaderFooter);
    }
  }, [suggestions.suggestedHeaderFooter]);

  // When user confirms config, save it
  const handleConfirmConfig = () => {
    suggestions.saveSuggestedSelectors(blockedSelectors);
    suggestions.saveSuggestedHeaderFooter(headerFooter);
  };

  // When generating PDF
  const handleGeneratePdf = async () => {
    // ... existing code ...
    
    // ✅ Clean up styles
    if (iframeRef.current?.contentDocument) {
      cleanupBlockedSelectorStyles(iframeRef.current.contentDocument);
    }
    
    // ... rest of PDF generation ...
  };

  return {
    url,
    setUrl,
    headerFooter,
    setHeaderFooter,
    blockedSelectors,
    setBlockedSelectors,
    handleConfirmConfig,
    handleGeneratePdf,
    // Stats
    isUsingClientSuggestions: suggestions.source === "client",
  };
}
```

---

## 5️⃣ Monitor API Usage

```typescript
// Add to component
useEffect(() => {
  const suggestions = useClientSideSuggestions(url);
  
  if (suggestions.source === "client") {
    console.log("✅ Using client-side cache - 0 API calls");
  } else if (suggestions.source === "api") {
    console.log("⚠️  Fallback to API (first visit)");
  }
}, [url]);
```

---

## 6️⃣ TypeScript Types

```typescript
// HeaderFooter config
interface HeaderFooterConfig {
  headerText?: string;
  footerText?: string;
  logoBase64?: string;
  logoMime?: string;
}

// PDF options
interface PdfOptions {
  format?: "A4" | "A3" | "Letter" | "Legal";
  landscape?: boolean;
  mobile?: boolean;
  pageBreak?: boolean;
}

// Preview options
interface PreviewOptions {
  url: string;
  blockedSelectors?: string[];
  inlineFonts?: boolean;
  mobile?: boolean;
}
```

---

## 7️⃣ Debugging

```typescript
// Check what's saved in memory
import { toUrlPattern } from "@/utils/convertMemory";

const pattern = toUrlPattern("https://example.com/page/123");
console.log("URL Pattern:", pattern);  // example.com/page/*

// Monitor suggestions loading
const suggestions = useClientSideSuggestions(url);
console.log("Suggested selectors:", suggestions.suggestedSelectors);
console.log("Suggested HF:", suggestions.suggestedHeaderFooter);
console.log("Source:", suggestions.source);  // "client" or "api"
```

---

## 8️⃣ Performance Tips

```typescript
// Debounce heavy operations
const processPreview = useMemo(
  () =>
    debounce(async (html: string) => {
      const result = await processHtmlForPreview(html, options);
      setProcessedHtml(result);
    }, 1000),
  [options]
);

// Use Web Worker for font inlining (large HTML)
const worker = new Worker("htmlProcessor.worker.ts");

// Cache inlined fonts
const fontCache = new Map<string, string>();
```

---

## ✨ Checklist

- [ ] Install utilities (already done!)
- [ ] Add `useClientSideSuggestions` to hook
- [ ] Replace suggestion API calls
- [ ] Test client-side cache works
- [ ] Verify API calls reduced
- [ ] Monitor performance improvement
- [ ] Add localStorage persistence (optional)
- [ ] Document in project README

---

## 🔗 Files Reference

- **Core Utilities**: `frontend/src/utils/`
- **React Hook**: `frontend/src/hooks/useClientSideSuggestions.ts`
- **Full Guide**: See `INTEGRATION_GUIDE.md`
- **Backend Code**: `backend/src/controllers/*.js` (for reference)
