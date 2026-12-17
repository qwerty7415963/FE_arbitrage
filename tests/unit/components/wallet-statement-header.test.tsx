import { describe, it, expect, vi, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NextIntlClientProvider } from 'next-intl';
import { WalletStatementHeader } from '@/app/[locale]/(protected)/traders/[address]/_components/wallet-statement-header';
import type { OpenPosition, PeriodMetrics, PositionSummary, RegistryEntry } from '@/types/trader';
import enMessages from '@/messages/en.json';
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

const registry: RegistryEntry = {
  wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  venue: 'hyperliquid',
  venue_id: null,
  display_name: 'Smart Money',
  discovery_source: 'leaderboard',
  first_seen_at: '2024-01-01T00:00:00Z',
  last_seen_at: '2024-01-02T00:00:00Z',
  last_trade_at: '2024-01-02T00:00:00Z',
  leaderboard_seen_at: null,
  status: 'active',
};

const summary: PositionSummary = {
  account_value: 12345.6,
  total_ntl_pos: 5000,
  total_margin_used: 800,
  as_of: '2026-10-06T09:00:00Z',
};

const metrics: PeriodMetrics = {
  wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
  venue: 'hyperliquid',
  venue_id: null,
  period: '30D',
  display_name: 'Smart Money',
  pnl: 5000,
  realized_pnl: 5000,
  roi: 25,
  win_rate: 70,
  volume: 100000,
  trade_count: 50,
  profit_factor: 2.1,
  max_drawdown_pct: null,
  long_count: 30,
  long_wins: 24,
  short_count: 20,
  short_wins: 10,
  gross_profit: null,
  gross_loss: null,
  avg_trade_pnl: null,
  avg_holding_time_sec: null,
  last_trade_at: '2024-01-02T00:00:00Z',
  data_status: 'ready',
  is_partial: false,
  metrics_as_of: '2024-01-02T01:00:00Z',
  calculation_version: 1,
};

function position(
  coin: string,
  unrealized_pnl: number | null,
  overrides: Partial<OpenPosition> = {},
): OpenPosition {
  return {
    coin,
    side: 'LONG',
    size: 0.5,
    entry_price: 60000,
    mark_price: 63000,
    position_value: 31500,
    unrealized_pnl,
    return_on_equity: 0.05,
    liquidation_price: 55000,
    leverage: 3,
    max_leverage: 10,
    margin_used: 100,
    as_of: '2026-10-06T09:00:00Z',
    ...overrides,
  };
}

function stubMatchMedia(matches: boolean) {
  const mql = {
    matches,
    media: '(max-width: 1023px)',
    onchange: null,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mql),
  );
  return mql;
}

function renderHeader(props: Partial<React.ComponentProps<typeof WalletStatementHeader>> = {}) {
  return render(
    <NextIntlClientProvider locale="en" messages={enMessages}>
      <WalletStatementHeader
        registry={registry}
        summary={summary}
        positions={[position('BTC', 1500), position('ETH', -200)]}
        metrics={metrics}
        lastUpdated="2024-01-02T01:00:00Z"
        {...props}
      />
    </NextIntlClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('WalletStatementHeader', () => {
  it('renders the spot total hero and identity', () => {
    stubMatchMedia(false);
    renderHeader({
      balances: {
        perp: null,
        spot: {
          balances: [],
          as_of: '2026-12-08T00:00:00Z',
          total_usd: 12345.67,
          available_usd: 11000,
        },
        data_status: 'ready',
      },
    });
    expect(screen.getByRole('heading', { name: 'Smart Money' })).toBeInTheDocument();
    expect(screen.getByText('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa')).toBeInTheDocument();
    expect(screen.getByText('hyperliquid')).toBeInTheDocument();
    expect(screen.getByText('Spot total')).toBeInTheDocument();
    expect(screen.getByText('$12.35K')).toBeInTheDocument();
    expect(screen.queryByText('Total account value')).not.toBeInTheDocument();
  });

  it('renders spot-only balances with the spot available subline and synced badge', () => {
    stubMatchMedia(false);
    renderHeader({
      metricsSource: 'synced',
      balances: {
        perp: {
          account_value: 31538.7,
          total_ntl_pos: 626032.4,
          total_margin_used: 31538.7,
          withdrawable: 0,
          cross_account_value: 0,
          cross_total_ntl_pos: 0,
          cross_total_margin_used: 0,
          asset_positions_value: null,
          as_of: '2026-12-08T00:00:00Z',
        },
        spot: {
          balances: [
            {
              coin: 'USDC',
              token: '0',
              total: 164848.6,
              hold: 31538.7,
              entry_ntl: 0,
              value_usd: 164848.6,
            },
          ],
          as_of: '2026-12-08T00:00:00Z',
          total_usd: 164848.6,
          available_usd: 133309.9,
        },
        data_status: 'ready',
        total_account_value: 164848.6,
      },
    });

    expect(screen.getByText('Spot total')).toBeInTheDocument();
    expect(screen.getByText('$164.85K')).toBeInTheDocument();
    expect(screen.getByText(/Spot available: \$133\.31K/)).toBeInTheDocument();
    expect(screen.queryByText(/Perp:/)).not.toBeInTheDocument();
    expect(screen.queryByText('Total account value')).not.toBeInTheDocument();
    expect(screen.getByText(/Synced/)).toBeInTheDocument();
  });

  it('renders derived available margin, margin usage, leverage and summed uPnL', () => {
    stubMatchMedia(false);
    renderHeader({
      balances: {
        perp: null,
        spot: {
          balances: [],
          as_of: '2026-12-08T00:00:00Z',
          total_usd: 12345.6,
          available_usd: 11556.6,
        },
        data_status: 'ready',
      },
    });
    expect(screen.getByText('Available margin')).toBeInTheDocument();
    expect(screen.getByText('$11.56K')).toBeInTheDocument();
    expect(screen.getByText('uPnL')).toBeInTheDocument();
    expect(screen.getByText('+$1,300')).toBeInTheDocument();
    expect(screen.getByText('$5.00K')).toBeInTheDocument();
    expect(screen.getByText('$800.00')).toBeInTheDocument();
    expect(screen.getByText('6.5%')).toBeInTheDocument();
    expect(screen.getByText('0.41×')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '6.5');
  });

  it('uses summary account value for ratios, never the perp balance account value', () => {
    stubMatchMedia(false);
    renderHeader({
      balances: {
        perp: {
          account_value: 999999,
          total_ntl_pos: 0,
          total_margin_used: 0,
          withdrawable: 0,
          cross_account_value: 0,
          cross_total_ntl_pos: 0,
          cross_total_margin_used: 0,
          asset_positions_value: null,
          as_of: '2026-12-08T00:00:00Z',
        },
        spot: {
          balances: [],
          as_of: '2026-12-08T00:00:00Z',
          total_usd: 1,
          available_usd: 1,
        },
        data_status: 'ready',
      },
    });
    expect(screen.getByText('6.5%')).toBeInTheDocument();
    expect(screen.getByText('0.41×')).toBeInTheDocument();
  });

  it('renders a dash for available margin without a spot snapshot', () => {
    stubMatchMedia(false);
    renderHeader();
    expect(screen.getByText('Available margin')).toBeInTheDocument();
    expect(screen.queryByText('$11.55K')).not.toBeInTheDocument();
  });

  it('sums negative-only uPnL', () => {
    stubMatchMedia(false);
    renderHeader({ positions: [position('BTC', -200), position('ETH', null)] });
    expect(screen.getByText('-$200')).toBeInTheDocument();
  });

  it('renders dashes when summary and positions are null/empty', () => {
    stubMatchMedia(false);
    renderHeader({ summary: null, positions: [] });
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(6);
  });

  it('guards margin usage and leverage when account value is not positive', () => {
    stubMatchMedia(false);
    renderHeader({ summary: { ...summary, account_value: 0 } });
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.getAllByText('—').length).toBeGreaterThanOrEqual(2);
  });

  it('keeps details closed by default on desktop', () => {
    stubMatchMedia(false);
    const { container } = renderHeader();
    const details = container.querySelector('details');
    expect(details).not.toHaveAttribute('open');
    expect(screen.getByText('Details')).toBeInTheDocument();
    expect(screen.getByText('First seen')).toBeInTheDocument();
  });

  it('opens details by default on mobile via matchMedia', () => {
    stubMatchMedia(true);
    const { container } = renderHeader();
    expect(container.querySelector('details')).toHaveAttribute('open');
  });

  it('shows Follow and calls onToggleFollow when not followed', () => {
    stubMatchMedia(false);
    const onToggleFollow = vi.fn();
    renderHeader({ onToggleFollow });
    const button = screen.getByRole('button', { name: 'Follow' });
    fireEvent.click(button);
    expect(onToggleFollow).toHaveBeenCalledTimes(1);
  });

  it('shows Unfollow, alias, group chips and rename when followed', () => {
    stubMatchMedia(false);
    const onToggleFollow = vi.fn();
    const onRename = vi.fn();
    renderHeader({
      isFollowed: true,
      notifyEnabled: true,
      alias: 'Alpha Wallet',
      inGroups: [{ id: 'g1', name: 'Main' }],
      onToggleFollow,
      onRename,
    });
    expect(screen.getByRole('heading', { name: 'Alpha Wallet' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Unfollow' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Main' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Rename wallet' }));
    const input = screen.getByRole('textbox', { name: 'Rename wallet' });
    fireEvent.change(input, { target: { value: 'Beta' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onRename).toHaveBeenCalledWith('Beta');
  });

  it('renders the wallet address as the heading with one copy button when there is no name', () => {
    stubMatchMedia(false);
    renderHeader({ registry: { ...registry, display_name: null } });
    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent(registry.wallet_address);
    expect(heading).toHaveTextContent('0xaaaa...aaaa');
    expect(screen.getAllByRole('button', { name: 'Copy address' })).toHaveLength(1);
    expect(screen.queryByText('Smart Money')).not.toBeInTheDocument();
  });

  it('treats a display name that is just the address as missing', () => {
    stubMatchMedia(false);
    renderHeader({ registry: { ...registry, display_name: '0xaaaa...aaaa' } });
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(registry.wallet_address);
    expect(screen.getAllByRole('button', { name: 'Copy address' })).toHaveLength(1);
  });

  it('keeps the address below the alias heading and copies it', () => {
    stubMatchMedia(false);
    renderHeader({ isFollowed: true, alias: 'Alpha Wallet', onToggleFollow: vi.fn() });
    expect(screen.getByRole('heading', { name: 'Alpha Wallet' })).toBeInTheDocument();
    expect(screen.getByText(registry.wallet_address)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Copy address' })).toBeInTheDocument();
  });

  it('renders the ready status line with last updated, as-of and partial marker', () => {
    stubMatchMedia(false);
    renderHeader({ metrics: { ...metrics, is_partial: true } });
    expect(screen.getByText(/Ready/)).toBeInTheDocument();
    expect(screen.getByText(/Last updated/)).toBeInTheDocument();
    expect(screen.getByText(/Metrics as of/)).toBeInTheDocument();
    expect(screen.getByText(/Partial data/)).toBeInTheDocument();
  });

  it('renders the error status line from metrics data_status', () => {
    stubMatchMedia(false);
    renderHeader({ metrics: { ...metrics, data_status: 'error' } });
    expect(screen.getByText(/Error/)).toBeInTheDocument();
  });
});
