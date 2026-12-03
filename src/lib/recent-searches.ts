export type RecentSearchKind = 'wallet' | 'market';

export interface RecentSearch {
  id: string;
  kind: RecentSearchKind;
  label: string;
  subtitle?: string;
  path: string;
  venue: string;
  ts: number;
}

export const RECENT_SEARCHES_STORAGE_KEY = 'hyperscan.recent-searches.v1';
export const MAX_RECENT_SEARCHES = 8;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isRecentSearch(value: unknown): value is RecentSearch {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    (value.kind === 'wallet' || value.kind === 'market') &&
    typeof value.label === 'string' &&
    (value.subtitle === undefined || typeof value.subtitle === 'string') &&
    typeof value.path === 'string' &&
    value.path.length > 0 &&
    typeof value.venue === 'string' &&
    typeof value.ts === 'number' &&
    Number.isFinite(value.ts)
  );
}

function parse(raw: string | null): RecentSearch[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isRecentSearch).slice(0, MAX_RECENT_SEARCHES);
  } catch {
    return [];
  }
}

function readRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY);
  } catch {
    return null;
  }
}

function write(entries: RecentSearch[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(
      RECENT_SEARCHES_STORAGE_KEY,
      JSON.stringify(entries.slice(0, MAX_RECENT_SEARCHES)),
    );
  } catch {
    // Storage unavailable or quota exceeded: keep the in-memory result only.
  }
}

export function getRecentSearches(): RecentSearch[] {
  return parse(readRaw());
}

export function addRecentSearch(entry: Omit<RecentSearch, 'ts'> & { ts?: number }): RecentSearch[] {
  const recent: RecentSearch = {
    ...entry,
    ts: entry.ts ?? Date.now(),
  };
  const rest = getRecentSearches().filter((item) => item.id !== recent.id);
  const next = [recent, ...rest].slice(0, MAX_RECENT_SEARCHES);
  write(next);
  return next;
}

export function clearRecentSearches(): RecentSearch[] {
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(RECENT_SEARCHES_STORAGE_KEY);
    } catch {
      // Ignore unavailable storage.
    }
  }
  return [];
}

export function removeRecentSearch(id: string): RecentSearch[] {
  const next = getRecentSearches().filter((item) => item.id !== id);
  write(next);
  return next;
}
