import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';
import { GlobalSearch } from '@/components/shared/search/global-search';
import { SearchPanel } from '@/components/shared/search/search-panel';
import { useSearchSuggest } from '@/hooks/use-search-suggest';
import {
  addRecentSearch,
  RECENT_SEARCHES_STORAGE_KEY,
  type RecentSearch,
} from '@/lib/recent-searches';

const nav = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('@/i18n/navigation', () => ({
  useRouter: () => ({ push: nav.push, replace: vi.fn(), back: vi.fn() }),
  Link: ({ children }: { children: React.ReactNode }) => children,
  usePathname: () => '/',
}));

vi.mock('@/hooks/use-search-suggest', () => ({
  SEARCH_MIN_QUERY_LENGTH: 2,
  useSearchSuggest: vi.fn(),
}));

const wallet = {
  address: '0x1234567890abcdef1234567890abcdef12345678',
  display_name: 'Smart Money',
  venue: 'hyperliquid',
  venues: [
    { code: 'hyperliquid', name: 'Hyperliquid' },
    { code: 'binance', name: 'Binance' },
  ],
  match: 'address_prefix' as const,
};

const market = {
  venue: 'hyperliquid',
  venue_name: 'Hyperliquid',
  market: 'BTC',
  base_asset: 'BTC',
  canonical_symbol: 'BTCUSD',
  instrument_type: 'PERP',
  watched: true,
  match: 'exact_symbol' as const,
};

function suggestResult(overrides: Record<string, unknown> = {}) {
  return {
    data: { query: 'bt', wallets: [wallet], markets: [market] },
    wallets: [wallet],
    markets: [market],
    isLoading: false,
    isFetching: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...overrides,
  };
}

function renderPanel() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <SearchPanel />
    </NextIntlClientProvider>,
  );
}

function renderGlobalSearch() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <GlobalSearch />
    </NextIntlClientProvider>,
  );
}

function recentEntry(overrides: Partial<RecentSearch> = {}): RecentSearch {
  return {
    id: 'wallet:0xabc',
    kind: 'wallet',
    label: 'Recent Wallet',
    subtitle: '0xabc',
    path: '/traders/0xabc',
    venue: 'hyperliquid',
    ts: 1,
    ...overrides,
  };
}

describe('GlobalSearch', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    window.localStorage.clear();
    nav.push.mockClear();
    vi.mocked(useSearchSuggest).mockReturnValue(suggestResult() as never);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces the query by 250ms before asking for suggestions', () => {
    vi.useFakeTimers();
    renderPanel();
    const input = screen.getByRole('combobox');

    fireEvent.change(input, { target: { value: 'bt' } });
    expect(useSearchSuggest).not.toHaveBeenCalledWith('bt', expect.anything());

    act(() => {
      vi.advanceTimersByTime(249);
    });
    expect(useSearchSuggest).not.toHaveBeenCalledWith('bt', expect.anything());

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(useSearchSuggest).toHaveBeenCalledWith('bt', { limit: 5 });
  });

  it('renders wallet and market groups with badges and navigates a wallet with venue', () => {
    renderPanel();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bt' } });

    expect(screen.getByText('Wallets')).toBeInTheDocument();
    expect(screen.getByText('Markets')).toBeInTheDocument();
    expect(screen.getByText('Watched')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('option', { name: /Smart Money/ }));

    expect(nav.push).toHaveBeenCalledWith(
      '/traders/0x1234567890abcdef1234567890abcdef12345678?venue=hyperliquid',
    );
    const stored = JSON.parse(
      window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY) ?? '[]',
    ) as RecentSearch[];
    expect(stored[0]).toMatchObject({
      id: 'wallet:0x1234567890abcdef1234567890abcdef12345678',
      kind: 'wallet',
      path: '/traders/0x1234567890abcdef1234567890abcdef12345678',
      venue: 'hyperliquid',
    });
  });

  it('navigates a market with encoded symbol and venue', () => {
    vi.mocked(useSearchSuggest).mockReturnValue(
      suggestResult({
        data: { query: 'btc', wallets: [], markets: [market] },
        wallets: [],
        markets: [market],
      }) as never,
    );
    renderPanel();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'btc' } });

    fireEvent.click(screen.getByRole('option', { name: /BTC/ }));
    expect(nav.push).toHaveBeenCalledWith('/traders/markets/BTC?venue=hyperliquid');
  });

  it('supports ArrowDown/Enter keyboard navigation and Escape', () => {
    renderPanel();
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'bt' } });

    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });

    expect(nav.push).toHaveBeenCalledWith('/traders/markets/BTC?venue=hyperliquid');

    fireEvent.change(input, { target: { value: 'bt' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('option', { name: /Smart Money/ })).not.toBeInTheDocument();
  });

  it('shows recent searches for an empty query, navigates, and clears them', () => {
    const recent = addRecentSearch(recentEntry());
    expect(recent).toHaveLength(1);

    renderPanel();
    const input = screen.getByRole('combobox');
    fireEvent.focus(input);

    expect(screen.getByText('Recent searches')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('option', { name: /Recent Wallet/ }));
    expect(nav.push).toHaveBeenCalledWith('/traders/0xabc?venue=hyperliquid');

    fireEvent.focus(screen.getByRole('combobox'));
    fireEvent.click(screen.getByRole('button', { name: 'Clear' }));
    expect(window.localStorage.getItem(RECENT_SEARCHES_STORAGE_KEY)).toBeNull();
    expect(screen.getByText('Search wallets and markets.')).toBeInTheDocument();
  });

  it('renders empty and error states with retry', () => {
    vi.useFakeTimers();
    const refetch = vi.fn();
    vi.mocked(useSearchSuggest).mockReturnValue(
      suggestResult({
        data: { query: 'zzz', wallets: [], markets: [] },
        wallets: [],
        markets: [],
        refetch,
      }) as never,
    );
    const { unmount } = renderPanel();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'zzz' } });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getAllByText('No results for "zzz"').length).toBeGreaterThan(0);
    unmount();

    vi.mocked(useSearchSuggest).mockReturnValue(
      suggestResult({
        data: undefined,
        wallets: [],
        markets: [],
        isError: true,
        error: new Error('boom'),
        refetch,
      }) as never,
    );
    renderPanel();
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bt' } });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    expect(screen.getAllByText('Search failed. Please try again.').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('shows the platform keyboard shortcut while the inline search is empty', async () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)',
    );
    renderPanel();

    expect(await screen.findByText('⌘')).toBeInTheDocument();
    expect(screen.getByText('K')).toBeInTheDocument();

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'bt' } });
    expect(screen.queryByText('⌘')).not.toBeInTheDocument();
  });

  it('opens the search dialog with Ctrl+K', async () => {
    renderGlobalSearch();
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByPlaceholderText('Search wallets and markets...'),
    ).toBeInTheDocument();
  });

  it('opens the search dialog from the mobile search icon', async () => {
    renderGlobalSearch();
    fireEvent.click(screen.getByRole('button', { name: 'Open search' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByPlaceholderText('Search wallets and markets...'),
    ).toBeInTheDocument();
  });

  it('does not render an inline search input before opening the dialog', () => {
    renderGlobalSearch();
    expect(screen.queryByRole('combobox')).toBeNull();
  });

  it('opens the search dialog from the labelled desktop trigger', async () => {
    renderGlobalSearch();
    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByPlaceholderText('Search wallets and markets...'),
    ).toBeInTheDocument();
  });
});
