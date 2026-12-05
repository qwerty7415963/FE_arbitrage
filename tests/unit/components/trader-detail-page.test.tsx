import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/infrastructure/api-client';
import ClientDetailPage from '@/app/[locale]/(protected)/traders/[address]/_components/client-detail-page';
import {
  fetchTraderDetail,
  fetchTraderPositions,
  fetchTraderPerformance,
  listTraderGroups,
} from '@/services/traders';
import { useTraderActivity } from '@/hooks/use-trader-activity';
import { followWallet, unfollowWallet, updateFollowPreferences } from '@/services/follows';
import type { TraderDetail } from '@/types/trader';
import enMessages from '@/messages/en.json';

const nav = vi.hoisted(() => ({
  back: vi.fn(),
  push: vi.fn(),
  address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ locale: 'en', address: nav.address }),
  useRouter: () => ({ back: nav.back, push: nav.push, replace: vi.fn() }),
  usePathname: () => `/en/traders/${nav.address}`,
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/services/traders', () => ({
  fetchTraderDetail: vi.fn(),
  fetchTraderPositions: vi.fn(),
  fetchTraderPerformance: vi.fn(),
  fetchTraderActivity: vi.fn(),
  listTraderGroups: vi.fn(),
  addGroupMembers: vi.fn(),
  createTraderGroup: vi.fn(),
}));

vi.mock('@/hooks/use-trader-activity', () => ({
  useTraderActivity: vi.fn(),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

vi.mock('@/services/follows', () => ({
  getFollowStatus: vi.fn().mockResolvedValue({
    is_followed: false,
    notify_enabled: false,
    alias: null,
    display_name: 'Smart Money',
    in_groups: [],
  }),
  getFollowKeys: vi.fn().mockResolvedValue([]),
  followWallet: vi.fn(),
  unfollowWallet: vi.fn(),
  updateFollowPreferences: vi.fn(),
  unfollowWallets: vi.fn(),
  updateFollow: vi.fn(),
  setFollowNotify: vi.fn(),
  getFollowOverview: vi.fn(),
  listFollowedWallets: vi.fn(),
}));

vi.mock('@/lib/stores/auth', () => {
  const state = { requireAuth: () => true, isAuthenticated: true };
  const useAuthStore = (selector: (s: typeof state) => unknown) => selector(state);
  return { useAuthStore: Object.assign(useAuthStore, { getState: () => state }) };
});

const detail: TraderDetail = {
  registry: {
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
  },
  metrics: {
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
  },
  period: '30D',
};

function renderPage(props: Partial<React.ComponentProps<typeof ClientDetailPage>> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <ClientDetailPage {...props} />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('TraderDetailPage (contract v1.2 live, no sync)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal(
      'WebSocket',
      class {
        static OPEN = 1;
        readyState = 0;
        onopen = null;
        onmessage = null;
        onclose = null;
        onerror = null;
        send() {}
        close() {}
      },
    );
    nav.address = '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
    vi.mocked(fetchTraderDetail).mockResolvedValue(detail);
    vi.mocked(listTraderGroups).mockResolvedValue([
      {
        id: 'g1',
        user_id: 'u1',
        name: 'Main',
        description: null,
        member_count: 0,
        notify_enabled: false,
      },
    ]);
    vi.mocked(fetchTraderPositions).mockResolvedValue({
      summary: null,
      positions: [],
      data_status: 'ready',
      as_of: null,
    });
    vi.mocked(fetchTraderPerformance).mockResolvedValue({
      period: '30D',
      metrics: null,
      equity: [],
    });
    vi.mocked(useTraderActivity).mockReturnValue({
      items: [],
      live: 'disconnected',
      connection: null,
      isLoading: true,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('blocks invalid addresses without fetching', () => {
    nav.address = 'not-an-address';
    renderPage();
    expect(screen.getByText('Invalid wallet address')).toBeInTheDocument();
    expect(fetchTraderDetail).not.toHaveBeenCalled();
  });

  it('renders the statement header, performance strip, tabs and activity feed', async () => {
    renderPage();
    expect(await screen.findByRole('heading', { name: 'Smart Money' })).toBeInTheDocument();
    expect(screen.getByText('Wallet Detail')).toBeInTheDocument();
    expect(screen.getByText('+25.00%')).toBeInTheDocument();
    expect(screen.getByText('70.00%')).toBeInTheDocument();
    expect(screen.getByText('$100.00K')).toBeInTheDocument();
    expect(screen.getAllByText('Leaderboard').length).toBeGreaterThan(0);
    expect(screen.getByRole('group', { name: 'Period' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7D' })).toBeInTheDocument();
    expect(screen.queryByText('Equity curve')).not.toBeInTheDocument();
    expect(screen.queryByText('Top Positions')).not.toBeInTheDocument();
    expect(screen.getAllByText('Account value')).toHaveLength(1);
    expect(screen.getAllByText('Total notional')).toHaveLength(1);
    expect(screen.getByText('Margin usage')).toBeInTheDocument();
    expect(screen.getByText('Account leverage')).toBeInTheDocument();
    expect(screen.getByText('Recent Activity')).toBeInTheDocument();
    const card = screen.getByRole('region', { name: 'Smart Money' });
    expect(within(card).getByText(/Ready/)).toBeInTheDocument();
    expect(within(card).getByText(/Metrics as of/)).toBeInTheDocument();
    expect(fetchTraderDetail).toHaveBeenCalledWith(
      '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      expect.objectContaining({ period: '30D' }),
    );
  });

  it('passes the requested venue to detail and activity queries', async () => {
    renderPage({ venue: 'binance' });
    await screen.findByRole('heading', { name: 'Smart Money' });
    expect(fetchTraderDetail).toHaveBeenCalledWith(
      '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      expect.objectContaining({ period: '30D', venue: 'binance' }),
    );
    expect(useTraderActivity).toHaveBeenCalledWith('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', {
      venue: 'binance',
    });
  });

  it('refetches on period switch', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    await user.click(await screen.findByRole('button', { name: '7D' }));
    expect(fetchTraderDetail).toHaveBeenLastCalledWith(
      '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      expect.objectContaining({ period: '7D' }),
    );
  });

  it('shows dashes when metrics are null', async () => {
    vi.mocked(fetchTraderDetail).mockResolvedValue({ ...detail, metrics: null });
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    expect(screen.getAllByText('—').length).toBeGreaterThan(0);
  });

  it('shows partial markers while keeping data visible', async () => {
    vi.mocked(fetchTraderDetail).mockResolvedValue({
      ...detail,
      metrics: { ...detail.metrics!, is_partial: true },
    });
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    const card = screen.getByRole('region', { name: 'Smart Money' });
    expect(within(card).getByText(/Partial data/)).toBeInTheDocument();
    expect(screen.getByText('+25.00%')).toBeInTheDocument();
  });

  it('shows not found on 404 with retry recovery', async () => {
    const user = userEvent.setup();
    vi.mocked(fetchTraderDetail)
      .mockRejectedValueOnce(new ApiError(404, 'COMMON-903', 'not found'))
      .mockResolvedValueOnce(detail);
    renderPage();
    expect(await screen.findByText('Trader not found')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    expect(await screen.findByRole('heading', { name: 'Smart Money' })).toBeInTheDocument();
  });

  it('rolls back the follow button when follow fails', async () => {
    const user = userEvent.setup();
    let rejectFollow: (reason?: unknown) => void = () => {};
    vi.mocked(followWallet).mockImplementationOnce(
      () =>
        new Promise((_resolve, reject) => {
          rejectFollow = reject;
        }),
    );
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    const follow = await screen.findByRole('button', { name: 'Follow' });
    await user.click(follow);
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));
    rejectFollow(new ApiError(500, 'COMMON-901', 'failed'));
    expect(await screen.findByText(/Internal server error/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Follow' })).toBeInTheDocument());
  });

  it('goes back and follows the wallet', async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    await user.click(screen.getByRole('button', { name: 'Back to scanner' }));
    expect(nav.back).toHaveBeenCalled();
    await user.click(screen.getByRole('button', { name: 'Follow' }));
    await user.click(await screen.findByRole('button', { name: 'Confirm' }));
    expect(followWallet).toHaveBeenCalledTimes(1);
  });

  it('pushes the stored scan when going back', async () => {
    const user = userEvent.setup();
    window.sessionStorage.setItem('trader.last-scan.v1', 'period=7D&roi_min=25');
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    await user.click(screen.getByRole('button', { name: 'Back to scanner' }));
    expect(nav.push).toHaveBeenCalledWith('/en/traders?period=7D&roi_min=25');
    expect(nav.back).not.toHaveBeenCalled();
    window.sessionStorage.clear();
  });

  it('never shows Sync now (sync machinery removed)', async () => {
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    expect(screen.queryByRole('button', { name: 'Sync now' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Syncing/)).not.toBeInTheDocument();
  });

  it('renders sidebar 3-event rows (limit/fill/close)', async () => {
    vi.mocked(useTraderActivity).mockReturnValue({
      items: [
        {
          kind: 'close',
          time: '2026-10-06T08:30:00Z',
          trade: {
            market: 'BTC',
            side: 'LONG',
            opened_at: '2026-10-06T08:00:00Z',
            closed_at: '2026-10-06T08:30:00Z',
            duration_sec: 1800,
            volume: 30000,
            entry_price: 60000,
            exit_price: 62000,
            pnl: 1500,
            fees: 30,
            funding: -12.5,
            net_pnl: 1470,
            fills: 3,
          },
        },
      ],
      live: 'connected',
      connection: 'LIVE',
      isLoading: false,
    });
    renderPage();
    await screen.findByRole('heading', { name: 'Smart Money' });
    expect(screen.getByText('BTC')).toBeInTheDocument();
  });
});
