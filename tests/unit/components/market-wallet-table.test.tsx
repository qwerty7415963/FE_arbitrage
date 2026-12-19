import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import enMessages from '@/messages/en.json';
import { MarketWalletTable } from '@/app/[locale]/(protected)/traders/markets/[market]/_components/market-wallet-table';
import { useMarketWallets } from '@/hooks/use-market-wallets';
import { defaultUtcDayRange } from '@/lib/date-range';

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(
    'venue=hyperliquid&from=2026-01-01T00:00:00.000Z&to=2026-01-08T00:00:00.000Z',
  ),
  replace: vi.fn(),
}));
const openWindow = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({
  useSearchParams: () => nav.params,
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

vi.mock('@/hooks/use-market-wallets', () => ({ useMarketWallets: vi.fn() }));

vi.mock('@/components/shared/date-range-picker', () => ({
  DateRangePicker: ({ onChange }: { onChange: (r: { from: string; to: string }) => void }) => (
    <div>
      <button
        type="button"
        onClick={() =>
          onChange({ from: '2026-01-05T15:30:00.000Z', to: '2026-01-08T15:30:00.000Z' })
        }
      >
        pick-range
      </button>
      <button
        type="button"
        onClick={() =>
          onChange({ from: '2026-01-05T01:02:03.456Z', to: '2026-01-08T21:45:12.987Z' })
        }
      >
        pick-range-later
      </button>
    </div>
  ),
}));

function renderTable() {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <MarketWalletTable market="BTC" venue="hyperliquid" />
    </NextIntlClientProvider>,
  );
}

function lastReplaceParams(): URLSearchParams {
  const url = nav.replace.mock.calls.at(-1)?.[0];
  const value = typeof url === 'string' ? url : '';
  return new URLSearchParams(value.startsWith('?') ? value.slice(1) : value);
}

describe('MarketWalletTable date range', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    openWindow.mockReset();
    vi.stubGlobal('open', openWindow);
    nav.params = new URLSearchParams(
      'venue=hyperliquid&from=2026-01-01T00:00:00.000Z&to=2026-01-08T00:00:00.000Z',
    );
    vi.mocked(useMarketWallets).mockReturnValue({
      data: { data: [], meta: {} },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as never);
  });

  it('queries with UTC day boundaries for url-provided range', () => {
    renderTable();
    expect(useMarketWallets).toHaveBeenCalledWith(
      'BTC',
      expect.objectContaining({
        from: '2026-01-01T00:00:00.000Z',
        to: '2026-01-08T23:59:59.999Z',
      }),
    );
  });

  it('writes normalized UTC boundaries when the picker changes', async () => {
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getByRole('button', { name: 'pick-range' }));

    const params = lastReplaceParams();
    expect(params.get('from')).toBe('2026-01-05T00:00:00.000Z');
    expect(params.get('to')).toBe('2026-01-08T23:59:59.999Z');
  });

  it('keeps URL params stable for the same selected days', async () => {
    const user = userEvent.setup();
    renderTable();
    await user.click(screen.getByRole('button', { name: 'pick-range' }));
    const first = lastReplaceParams().toString();
    await user.click(screen.getByRole('button', { name: 'pick-range-later' }));

    expect(lastReplaceParams().toString()).toBe(first);
  });

  it('opens wallet detail in a new tab on row click', async () => {
    const user = userEvent.setup();
    vi.mocked(useMarketWallets).mockReturnValue({
      data: {
        data: [
          {
            address: '0x1111111111111111111111111111111111111111',
            display_name: 'Smart Wallet',
            cohort: 'whale',
            bias: 'bullish',
            volume: 1000,
            trades: 10,
            win_rate: 60,
            realized_pnl: 100,
            last_trade_at: null,
          },
        ],
        meta: {},
      },
      isLoading: false,
      isError: false,
      isFetching: false,
      refetch: vi.fn(),
    } as never);
    renderTable();
    await user.click(screen.getByText('Smart Wallet'));
    expect(openWindow).toHaveBeenCalledWith(
      '/en/traders/0x1111111111111111111111111111111111111111',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('reset writes a normalized default range to the URL', async () => {
    const user = userEvent.setup();
    const expected = defaultUtcDayRange();
    renderTable();
    await user.click(screen.getByRole('button', { name: 'Reset' }));

    const params = lastReplaceParams();
    expect(params.get('from')).toBe(expected.from);
    expect(params.get('to')).toBe(expected.to);
  });
});
