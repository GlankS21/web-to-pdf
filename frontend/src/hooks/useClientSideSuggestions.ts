/**
 * Hook for client-side suggestion memory
 * Replaces or supplements API calls to /selectors/suggest and /header-footer/suggest
 *
 * Benefits:
 * - No API call needed
 * - Instant suggestions from previous visits to same domain
 * - Works offline
 */

import { useCallback, useEffect, useState } from "react";
import {
  getSavedSelectors,
  getSavedHeaderFooter,
  saveSelectors,
  saveHeaderFooter,
  toUrlPattern,
} from "@/utils/convertMemory";

interface HeaderFooterConfig {
  headerText?: string;
  footerText?: string;
  logoBase64?: string;
  logoMime?: string;
}

export function useClientSideSuggestions(url: string) {
  const [suggestedSelectors, setSuggestedSelectors] = useState<string[]>([]);
  const [suggestedHeaderFooter, setSuggestedHeaderFooter] =
    useState<HeaderFooterConfig | null>(null);
  const [urlPattern, setUrlPattern] = useState<string>("");

  // Get session ID from cookies
  const getSessionId = useCallback(() => {
    const cookies = document.cookie.split(";").reduce(
      (acc: Record<string, string>, cookie) => {
        const [key, value] = cookie.trim().split("=");
        acc[key] = decodeURIComponent(value);
        return acc;
      },
      {}
    );
    return cookies["sessionId"] || null;
  }, []);

  // Fetch suggestions from client-side memory
  const fetchSuggestions = useCallback(
    (inputUrl: string) => {
      if (!inputUrl.startsWith("http")) {
        setSuggestedSelectors([]);
        setSuggestedHeaderFooter(null);
        return;
      }

      try {
        const sessionId = getSessionId();
        const pattern = toUrlPattern(inputUrl);
        setUrlPattern(pattern);

        // Get from client-side memory (not DB, not API)
        const selectors = getSavedSelectors(sessionId, inputUrl);
        const hf = getSavedHeaderFooter(sessionId, inputUrl);

        setSuggestedSelectors(selectors);
        setSuggestedHeaderFooter(hf);

        console.log(
          `[useClientSideSuggestions] Loaded for ${pattern}:`,
          { selectorsCount: selectors.length, hasHf: !!hf }
        );
      } catch (error) {
        console.error("[useClientSideSuggestions] Error:", error);
      }
    },
    [getSessionId]
  );

  // Auto-fetch when URL changes
  useEffect(() => {
    const timer = setTimeout(() => fetchSuggestions(url), 300);
    return () => clearTimeout(timer);
  }, [url, fetchSuggestions]);

  // Save selectors to client-side memory
  const saveSuggestedSelectors = useCallback(
    (selectors: string[]) => {
      const sessionId = getSessionId();
      if (!sessionId) {
        console.warn("[useClientSideSuggestions] No session ID");
        return;
      }
      saveSelectors(sessionId, url, selectors);
      setSuggestedSelectors(selectors);
    },
    [url, getSessionId]
  );

  // Save header/footer config to client-side memory
  const saveSuggestedHeaderFooter = useCallback(
    (config: HeaderFooterConfig) => {
      const sessionId = getSessionId();
      if (!sessionId) {
        console.warn("[useClientSideSuggestions] No session ID");
        return;
      }
      saveHeaderFooter(sessionId, url, config);
      setSuggestedHeaderFooter(config);
    },
    [url, getSessionId]
  );

  return {
    suggestedSelectors,
    suggestedHeaderFooter,
    urlPattern,
    // To manually save (e.g., when user modifies and confirms)
    saveSuggestedSelectors,
    saveSuggestedHeaderFooter,
    // To refresh
    fetchSuggestions,
  };
}

/**
 * Hybrid approach: Try client-side first, fallback to API
 * Useful for gradual migration
 */
export function useHybridSuggestions(
  url: string,
  apiCall?: (url: string) => Promise<{ selectors?: string[]; config?: HeaderFooterConfig }>
) {
  const client = useClientSideSuggestions(url);
  const [hasClientData, setHasClientData] = useState(false);

  // Check if we have client-side data
  useEffect(() => {
    const hasData = client.suggestedSelectors.length > 0 || !!client.suggestedHeaderFooter;
    setHasClientData(hasData);

    // If no client data and API provided, fetch from API
    if (!hasData && apiCall && url.startsWith("http")) {
      const timer = setTimeout(async () => {
        try {
          const result = await apiCall(url);
          if (result.selectors) client.saveSuggestedSelectors(result.selectors);
          if (result.config) client.saveSuggestedHeaderFooter(result.config);
        } catch (error) {
          console.error("[useHybridSuggestions] API call failed:", error);
        }
      }, 600);
      return () => clearTimeout(timer);
    }
  }, [url, apiCall, client, client.suggestedSelectors.length, client.suggestedHeaderFooter]);

  return {
    ...client,
    hasClientData,
    source: hasClientData ? "client" : "api",
  };
}
