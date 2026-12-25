import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import StrategyWorkspacePage from '@/app/[locale]/(protected)/strategy-bot/workspace/page';
import enMessages from '@/messages/en.json';

const PAIRS = [
  { venueCode: 'binance', venueName: 'Binance', symbol: 'BTCUSDT' },
  { venueCode: 'binance', venueName: 'Binance', symbol: 'ETHUSDT' },
  { venueCode: 'hyperliquid', venueName: 'Hyperliquid', symbol: 'BTC' },
  { venueCode: 'hyperliquid', venueName: 'Hyperliquid', symbol: 'ETH' },
  { venueCode: 'extended', venueName: 'Extended', symbol: 'BTC-USD' },
  { venueCode: 'extended', venueName: 'Extended', symbol: 'ETH-USD' },
];

const state = vi.hoisted(() => ({
  venues: {
    data: [
      { id: '1', code: 'binance', name: 'Binance', venue_type: 'CEX' as const },
      { id: '2', code: 'hyperliquid', name: 'Hyperliquid', venue_type: 'PERP_DEX' as const },
      { id: '3', code: 'extended', name: 'Extended', venue_type: 'PERP_DEX' as const },
    ],
    isLoading: false,
    error: null as unknown,
    isFetching: false,
    refetch: vi.fn(),
  },
  pairs: {
    pairs: [] as Array<{ venueCode: string; venueName: string; symbol: string }>,
    isLoading: false,
    isFetching: false,
    allFailed: false,
    refetch: vi.fn(),
  },
  klines: {
    data: [
      { time: 1700000000, open: 100, high: 102, low: 99, close: 101, volume: 10 },
      { time: 1700003600, open: 101, high: 103, low: 100, close: 102, volume: 12 },
    ],
    isLoading: false,
    error: null as unknown,
    isFetching: false,
    refetch: vi.fn(),
  },
  calls: {
    klinesArgs: null as unknown,
  },
}));

vi.mock('@/hooks/use-market-chart', () => ({
  useMarketVenues: () => state.venues,
  useMarketPairs: () => state.pairs,
  useMarketKlines: (venue: string, symbol: string, timeframe: string, options: unknown) => {
    state.calls.klinesArgs = { venue, symbol, timeframe, options };
    return state.klines;
  },
}));

vi.mock('next/dynamic', () => ({
  default: (loader: () => unknown) => {
    const src = typeof loader === 'function' ? loader.toString() : '';
    if (src.includes('workspace-grid')) {
      function WorkspaceGridMock({ chartContent }: { chartContent: React.ReactNode }) {
        return <div data-testid="workspace-grid">{chartContent}</div>;
      }
      WorkspaceGridMock.displayName = 'WorkspaceGridMock';
      return WorkspaceGridMock;
    }
    function PriceChartMock() {
      return <div data-testid="price-chart" />;
    }
    PriceChartMock.displayName = 'PriceChartMock';
    return PriceChartMock;
  },
}));

vi.mock('@/app/[locale]/(protected)/strategy-bot/workspace/_components/workspace-grid', () => ({
  WorkspaceGrid: ({ chartContent }: { chartContent: React.ReactNode }) => (
    <div data-testid="workspace-grid">{chartContent}</div>
  ),
}));

function renderPage() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <StrategyWorkspacePage />
    </NextIntlClientProvider>,
  );
}

function getSearch() {
  return screen.getByRole('combobox', { name: 'Search venue or pair' });
}

describe('StrategyWorkspacePage', () => {
  beforeEach(() => {
    state.venues.data = [
      { id: '1', code: 'binance', name: 'Binance', venue_type: 'CEX' },
      { id: '2', code: 'hyperliquid', name: 'Hyperliquid', venue_type: 'PERP_DEX' },
      { id: '3', code: 'extended', name: 'Extended', venue_type: 'PERP_DEX' },
    ];
    state.venues.isLoading = false;
    state.venues.error = null;
    state.pairs.pairs = PAIRS;
    state.pairs.isLoading = false;
    state.pairs.isFetching = false;
    state.pairs.allFailed = false;
    state.klines.data = [
      { time: 1700000000, open: 100, high: 102, low: 99, close: 101, volume: 10 },
      { time: 1700003600, open: 101, high: 103, low: 100, close: 102, volume: 12 },
    ];
    state.klines.isLoading = false;
    state.klines.error = null;
    state.klines.isFetching = false;
    state.calls.klinesArgs = null;
  });

  it('renders the workspace grid with the search bar and chart', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: 'Strategy workspace' })).toBeInTheDocument();
    expect(screen.getByTestId('workspace-grid')).toBeInTheDocument();
    expect(getSearch()).toHaveValue('BTCUSDT');
    expect(getSearch()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByTestId('price-chart')).toBeInTheDocument();
  });

  it('defaults to the first supported venue pair and the 1h timeframe', () => {
    renderPage();
    expect(screen.getByRole('button', { name: '1h' })).toHaveAttribute('aria-pressed', 'true');
    expect(state.calls.klinesArgs).toEqual({
      venue: 'binance',
      symbol: 'BTCUSDT',
      timeframe: '1h',
      options: { enabled: true },
    });
  });

  it('opens a dropdown with venue icons and pair symbols', () => {
    renderPage();
    fireEvent.focus(getSearch());
    const listbox = screen.getByRole('listbox', { name: 'Search venue or pair' });
    expect(within(listbox).getAllByRole('option')).toHaveLength(PAIRS.length);
    expect(listbox.querySelectorAll('img')).toHaveLength(PAIRS.length);
    expect(within(listbox).getAllByText('Hyperliquid')).toHaveLength(2);
    expect(within(listbox).getByText('BTC')).toBeInTheDocument();
    expect(getSearch()).toHaveAttribute('aria-expanded', 'true');
  });

  it('filters across venues while typing and selects a pair', () => {
    renderPage();
    const input = getSearch();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'eth' } });

    const listbox = screen.getByRole('listbox');
    const options = within(listbox).getAllByRole('option');
    expect(options).toHaveLength(3);
    expect(within(listbox).queryByText('BTCUSDT')).not.toBeInTheDocument();

    fireEvent.click(within(listbox).getByText('ETH-USD'));
    expect(getSearch()).toHaveValue('ETH-USD');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(state.calls.klinesArgs).toMatchObject({
      venue: 'extended',
      symbol: 'ETH-USD',
      options: { enabled: true },
    });
  });

  it('shows a no-results message for unknown queries', () => {
    renderPage();
    const input = getSearch();
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'variational' } });
    expect(screen.getByText('No matching pairs.')).toBeInTheDocument();
  });

  it('supports keyboard navigation and Enter to select', () => {
    renderPage();
    const input = getSearch();
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(getSearch()).toHaveValue('BTC-USD');
    expect(state.calls.klinesArgs).toMatchObject({ venue: 'extended', symbol: 'BTC-USD' });
  });

  it('closes the dropdown on Escape without changing the pair', () => {
    renderPage();
    const input = getSearch();
    fireEvent.focus(input);
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(getSearch()).toHaveValue('BTCUSDT');
  });

  it('switches timeframe and refetches candles', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: '4h' }));
    expect(screen.getByRole('button', { name: '4h' })).toHaveAttribute('aria-pressed', 'true');
    expect(state.calls.klinesArgs).toMatchObject({ timeframe: '4h' });
  });

  it('shows error state with retry when pair loading fails', () => {
    state.pairs.pairs = [];
    state.pairs.allFailed = true;
    renderPage();
    expect(screen.getByText('Could not load pairs.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.pairs.refetch).toHaveBeenCalled();
  });

  it('shows error state with retry when candle fetch fails', () => {
    state.klines.data = [];
    state.klines.error = { code: 'upstream_error' };
    renderPage();
    expect(screen.getByText('Could not load candle data.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.klines.refetch).toHaveBeenCalled();
  });

  it('shows empty state when no candles are returned', () => {
    state.klines.data = [];
    renderPage();
    expect(screen.getByText('No candle data.')).toBeInTheDocument();
  });

  it('refreshes candles from the refresh button', () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));
    expect(state.klines.refetch).toHaveBeenCalled();
  });
});
