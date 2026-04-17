/**
 * Convert Memory - Copied from backend (no database logic)
 * In-memory cache for suggestions (selectors, header/footer configs)
 */

interface SessionMemory {
  selectors: Map<string, string[]>;
  headerFooter: Map<string, HeaderFooterConfig>;
}

interface HeaderFooterConfig {
  headerText?: string;
  footerText?: string;
  logoBase64?: string;
  logoMime?: string;
}

const memoryStore = new Map<string, SessionMemory>();

/**
 * Get or create session memory
 */
function getSessionMemory(sessionId: string): SessionMemory {
  if (!memoryStore.has(sessionId)) {
    memoryStore.set(sessionId, {
      selectors: new Map(),
      headerFooter: new Map(),
    });
  }
  return memoryStore.get(sessionId)!;
}

/**
 * Convert URL to pattern for matching
 */
export function toUrlPattern(rawUrl: string): string {
  try {
    const { hostname, pathname } = new URL(rawUrl);
    const segments = pathname.replace(/\/$/, "").split("/");

    const lastSegment = segments[segments.length - 1];
    const looksLikeId = /^\d+$/.test(lastSegment) || lastSegment.length > 8;
    if (looksLikeId) segments[segments.length - 1] = "*";

    return hostname + segments.join("/");
  } catch {
    return rawUrl;
  }
}

/**
 * Save selectors for a URL pattern
 */
export function saveSelectors(
  sessionId: string | null,
  url: string,
  selectors: string[]
): void {
  if (!sessionId || !selectors?.length) return;

  const pattern = toUrlPattern(url);
  const memory = getSessionMemory(sessionId);
  memory.selectors.set(pattern, [...selectors]);

  console.log(
    `[convertMemory] Saved ${selectors.length} selectors for [${sessionId}] → ${pattern}`
  );
}

/**
 * Get saved selectors for a URL
 */
export function getSavedSelectors(sessionId: string | null, url: string): string[] {
  if (!sessionId) return [];

  const pattern = toUrlPattern(url);
  const memory = getSessionMemory(sessionId);
  return memory.selectors.get(pattern) ?? [];
}

/**
 * Save header/footer config for a URL pattern
 */
export function saveHeaderFooter(
  sessionId: string | null,
  url: string,
  config: HeaderFooterConfig
): void {
  if (!sessionId) return;

  const pattern = toUrlPattern(url);
  const memory = getSessionMemory(sessionId);
  memory.headerFooter.set(pattern, config);

  console.log(
    `[convertMemory] Saved header/footer for [${sessionId}] → ${pattern}`
  );
}

/**
 * Get saved header/footer config for a URL
 */
export function getSavedHeaderFooter(
  sessionId: string | null,
  url: string
): HeaderFooterConfig | null {
  if (!sessionId) return null;

  const pattern = toUrlPattern(url);
  const memory = getSessionMemory(sessionId);
  return memory.headerFooter.get(pattern) ?? null;
}

/**
 * Clear old memory (for cleanup if needed)
 */
export function clearOldMemory(maxSessions: number = 100): void {
  if (memoryStore.size > maxSessions) {
    const entries = Array.from(memoryStore.entries());
    const toDelete = entries.slice(0, entries.length - maxSessions);
    toDelete.forEach(([key]) => memoryStore.delete(key));
  }
}
