import { describe, it, expect, beforeEach } from 'vitest';
import {
  MAX_RECENT_SEARCHES,
  RECENT_SEARCHES_STORAGE_KEY,
  addRecentSearch,
  clearRecentSearches,
  getRecentSearches,
  removeRecentSearch,
  type RecentSearch,
} from '@/lib/recent-searches';

function entry(overrides: Partial<RecentSearch> = {}): Omit<RecentSearch, 'ts'> & { ts?: number } {
  return {
    id: 'wallet:0xabc',
    kind: 'wallet',
    label: 'Wallet ABC',
    subtitle: '0xabc',
    path: '/traders/0xabc',
    venue: 'hyperliquid',
    ts: 1,
    ...overrides,
  };
}

describe('recent searches', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('stores the exact contract shape and returns newest first', () => {
    const first = addRecentSearch(entry({ id: 'wallet:a', ts: 10 }));
    expect(first[0]).toEqual({
      id: 'wallet:a',
      kind: 'wallet',
      label: 'Wallet ABC',
      subtitle: '0xabc',
      path: '/traders/0xabc',
      venue: 'hyperliquid',
      ts: 10,
    });

    const second = addRecentSearch(
      entry({ id: 'market:hyperliquid:BTC', kind: 'market', label: 'BTC', ts: 20 }),
    );
    expect(second.map((item) => item.id)).toEqual(['market:hyperliquid:BTC', 'wallet:a']);
    expect(getRecentSearches()).toEqual(second);
  });

  it('dedupes by id and moves the newest entry to the front', () => {
    addRecentSearch(entry({ id: 'wallet:a', label: 'Old', ts: 1 }));
    addRecentSearch(entry({ id: 'wallet:b', label: 'B', ts: 2 }));
    const next = addRecentSearch(entry({ id: 'wallet:a', label: 'New', ts: 3 }));

    expect(next).toHaveLength(2);
    expect(next[0]).toMatchObject({ id: 'wallet:a', label: 'New', ts: 3 });
    expect(next[1].id).toBe('wallet:b');
  });

  it(`caps the list at ${MAX_RECENT_SEARCHES} entries`, () => {
    for (let i = 0; i < 12; i += 1) {
      addRecentSearch(entry({ id: `wallet:${i}`, ts: i }));
    }
    const recent = getRecentSearches();
    expect(recent).toHaveLength(MAX_RECENT_SEARCHES);
    expect(recent[0].id).toBe('wallet:11');
    expect(recent.at(-1)?.id).toBe('wallet:4');
  });

  it('ignores corrupt JSON, non-arrays and invalid entries safely', () => {
    window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, '{not-json');
    expect(getRecentSearches()).toEqual([]);

    window.localStorage.setItem(RECENT_SEARCHES_STORAGE_KEY, JSON.stringify({ id: 'x' }));
    expect(getRecentSearches()).toEqual([]);

    window.localStorage.setItem(
      RECENT_SEARCHES_STORAGE_KEY,
      JSON.stringify([
        entry(),
        { id: 'bad', kind: 'other', label: 'Bad', path: '/x', venue: 'x', ts: 1 },
        null,
      ]),
    );
    expect(getRecentSearches()).toHaveLength(1);
  });

  it('removes a single entry and clears all entries', () => {
    addRecentSearch(entry({ id: 'wallet:a' }));
    addRecentSearch(entry({ id: 'wallet:b' }));
    expect(removeRecentSearch('wallet:a').map((item) => item.id)).toEqual(['wallet:b']);
    expect(clearRecentSearches()).toEqual([]);
    expect(window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)).toBeNull();
  });
});
