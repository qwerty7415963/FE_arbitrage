import { describe, it, expect, vi, beforeEach, type Mock } from 'vitest';
import { Suspense, act } from 'react';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiError } from '@/infrastructure/api-client';
import GroupDetailPage from '@/app/[locale]/(protected)/groups/[groupId]/page';
import {
  getTraderGroup,
  listGroupMembers,
  removeGroupMembers,
  updateGroupMembers,
  getGroupStats,
  getGroupPerformance,
  listTraderGroups,
} from '@/services/traders';
import { getStatus } from '@/services/telegram';
import enMessages from '@/messages/en.json';

vi.mock('@/services/traders', () => ({
  getTraderGroup: vi.fn(),
  listGroupMembers: vi.fn(),
  removeGroupMembers: vi.fn(),
  updateGroupMembers: vi.fn(),
  updateTraderGroup: vi.fn(),
  listTraderGroups: vi.fn(),
  getGroupStats: vi.fn(),
  getGroupPerformance: vi.fn(),
}));
vi.mock('@/services/telegram', () => ({
  getStatus: vi.fn(),
  createLink: vi.fn(),
  unlink: vi.fn(),
}));

const push = vi.hoisted(() => vi.fn());
const openWindow = vi.hoisted(() => vi.fn());

vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push, replace: vi.fn() }),
}));
const nav = vi.hoisted(() => ({ tab: 'members' }));

vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(`tab=${nav.tab}`),
}));

vi.mock('@/lib/stores/auth', () => {
  const state = {
    isAuthenticated: true,
    setConnectModalOpen: vi.fn(),
    requireAuth: () => true,
  };
  const useAuthStore = (selector: (s: typeof state) => unknown) => selector(state);
  return { useAuthStore: Object.assign(useAuthStore, { getState: () => state }) };
});

vi.mock('@/components/shared/auth/connect-wallet-button', () => ({
  ConnectWalletButton: () => <button type="button">Connect stub</button>,
}));

const group = {
  id: 'g1',
  user_id: 'u1',
  name: 'Main',
  description: null,
  member_count: 2,
  notify_enabled: false,
};
const metricsBase = {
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
  last_trade_at: null,
  data_status: 'ready',
  is_partial: false,
  metrics_as_of: null,
  calculation_version: 1,
} as const;

const groupStats = {
  period: '30D',
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-31T00:00:00Z',
  as_of: '2026-01-31T00:00:00Z',
  evaluated_at: '2026-01-31T00:00:00Z',
  data_status: 'ready',
  partial: false,
  members_total: 2,
  members_with_data: 2,
  missing_wallets: 0,
  account_value: 10000,
  total_notional: 5000,
  unrealized_pnl: 120,
  realized_pnl: 480,
  funding: -10,
  roi: 0.048,
  win_count: 4,
  loss_count: 2,
  breakeven_count: 0,
  trade_count: 12,
  win_rate: 0.667,
  volume: 250000,
  profit_factor: 1.8,
  max_drawdown_pct: 6.5,
  open_positions: 3,
  definitions_version: 1,
  roi_coverage: { with_data: 2, total: 2 },
  window_days: 30,
};

const performanceBase = {
  period: '30D',
  granularity: 'daily',
  from: '2026-01-01T00:00:00Z',
  to: '2026-01-02T00:00:00Z',
  partial: false,
  missing_wallets: 0,
  insufficient_data: false,
  metric_availability: { account_value: true, cumulative_realized_pnl: true, roi: true },
  points: [],
};

const members = [
  {
    group_id: 'g1',
    venue_id: null,
    venue: 'hyperliquid',
    wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    display_name: 'Smart Money',
    note: 'watch',
    metrics: { ...metricsBase, wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
  },
  {
    group_id: 'g1',
    venue_id: null,
    venue: 'hyperliquid',
    wallet_address: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb',
    display_name: null,
    note: null,
    metrics: null,
  },
];

async function renderDetail() {
  let tree!: ReturnType<typeof render>;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    tree = render(
      <QueryClientProvider client={client}>
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <Suspense fallback={<div>loading</div>}>
            <GroupDetailPage params={Promise.resolve({ groupId: 'g1' })} />
          </Suspense>
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );
  });
  return tree;
}

describe('GroupDetailPage', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    push.mockReset();
    openWindow.mockReset();
    vi.stubGlobal('open', openWindow);
    nav.tab = 'members';
    vi.mocked(getTraderGroup).mockResolvedValue(group);
    vi.mocked(listTraderGroups).mockResolvedValue([group]);
    vi.mocked(listGroupMembers).mockResolvedValue(members);
    vi.mocked(getGroupStats).mockResolvedValue(groupStats as never);
    vi.mocked(getGroupPerformance).mockImplementation(
      async (_id, period) => ({ ...performanceBase, period: period ?? '30D' }) as never,
    );
    vi.mocked(getStatus).mockResolvedValue({
      connected: false,
      tg_username: null,
      locale: 'vi',
      status: 'disconnected',
      groups_enabled: 0,
    } as never);
  });

  it('renders one unified page with Overview and Members together, no tabs or exposure', async () => {
    nav.tab = 'overview';
    await renderDetail();

    expect(await screen.findByRole('heading', { name: 'Main' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Positions' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Activity' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Alerts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /Exposure/i })).not.toBeInTheDocument();
    expect(screen.queryByText('Exposure')).not.toBeInTheDocument();

    expect(screen.getByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Members/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '1D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '7D' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '30D' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '90D' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'ALL' })).not.toBeInTheDocument();
    expect(screen.getByText('Performance')).toBeInTheDocument();
    expect(screen.getAllByText('Account Value').length).toBeGreaterThan(0);
    expect(screen.getByText('0xaaaa...aaaa')).toBeInTheDocument();
    expect(listGroupMembers).toHaveBeenCalledWith('g1', '30D');
  });

  it('renders the same unified page for legacy ?tab=members', async () => {
    nav.tab = 'members';
    await renderDetail();

    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Members/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '30D' })).toBeInTheDocument();
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    expect(screen.getByText('0xaaaa...aaaa')).toBeInTheDocument();
  });

  it('range change 7D refetches stats, chart, and members with 7D', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await waitFor(() => expect(listGroupMembers).toHaveBeenCalledWith('g1', '30D'));
    vi.mocked(getGroupStats).mockClear();
    vi.mocked(getGroupPerformance).mockClear();
    vi.mocked(listGroupMembers).mockClear();

    await user.click(screen.getByRole('button', { name: '7D' }));

    await waitFor(() => expect(getGroupStats).toHaveBeenCalledWith('g1', '7D'));
    await waitFor(() => expect(getGroupPerformance).toHaveBeenCalledWith('g1', '7D'));
    await waitFor(() => expect(listGroupMembers).toHaveBeenCalledWith('g1', '7D'));
  });

  it('renders group header and member rows', async () => {
    await renderDetail();
    expect(await screen.findByRole('heading', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByText('0xaaaa...aaaa')).toBeInTheDocument();
    expect(screen.getByText('watch')).toBeInTheDocument();
    expect(screen.getByText('0xbbbb...bbbb')).toBeInTheDocument();
    expect(listGroupMembers).toHaveBeenCalledWith('g1', '30D');
  });

  it('renders member metrics with dashes for missing data', async () => {
    await renderDetail();
    await screen.findByRole('heading', { name: 'Main' });
    expect(screen.getByText('+25.00%')).toBeInTheDocument();
    expect(screen.getByText('+$5.00K')).toBeInTheDocument();
    const dashes = screen.getAllByText('—');
    expect(dashes.length).toBeGreaterThan(0);
  });

  it('members section has no follow filter and exposes notify + add-to-group', async () => {
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');

    expect(screen.queryByLabelText('Follow filter')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Follow' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Unfollow' })).not.toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /Telegram alerts/ }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('button', { name: 'Add wallets to group' }).length).toBeGreaterThan(
      0,
    );
  });

  it('filters members by local search', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await user.type(screen.getByPlaceholderText('Search address or tag'), 'watch');
    expect(screen.getByText('0xaaaa...aaaa')).toBeInTheDocument();
    expect(screen.queryByText('0xbbbb...bbbb')).not.toBeInTheDocument();
  });

  it('opens wallet detail in a new tab when a member row is clicked', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await user.click(screen.getByText('0xaaaa...aaaa'));
    expect(openWindow).toHaveBeenCalledWith(
      '/en/traders/0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?venue=hyperliquid',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('opens wallet detail in a new tab with the member venue', async () => {
    const user = userEvent.setup();
    vi.mocked(listGroupMembers).mockResolvedValue([{ ...members[0], venue: 'binance' }]);
    await renderDetail();
    await screen.findByText('watch');
    await user.click(screen.getByText('watch'));
    expect(openWindow).toHaveBeenCalledWith(
      '/en/traders/0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?venue=binance',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('opens a new tab with keyboard Enter and Space on a member row', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    const row = screen.getByText('0xaaaa...aaaa').closest('tr') as HTMLElement;
    row.focus();
    await user.keyboard('{Enter}');
    expect(openWindow).toHaveBeenCalledTimes(1);
    await user.keyboard(' ');
    expect(openWindow).toHaveBeenCalledTimes(2);
    expect(openWindow).toHaveBeenLastCalledWith(
      '/en/traders/0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa?venue=hyperliquid',
      '_blank',
      'noopener,noreferrer',
    );
  });

  it('does not open a tab when clicking in-row actions or while editing', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    const row = screen.getByText('0xaaaa...aaaa').closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Copy address' }));
    expect(openWindow).not.toHaveBeenCalled();

    await user.click(
      within(row).getByRole('button', {
        name: 'Edit member 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    );
    expect(openWindow).not.toHaveBeenCalled();
    await user.click(within(row).getByText('0xaaaa...aaaa'));
    await user.click(row);
    expect(openWindow).not.toHaveBeenCalled();
  });

  it('removes a member with venue and address then refetches', async () => {
    const user = userEvent.setup();
    vi.mocked(removeGroupMembers).mockResolvedValue({ removed: 1 });
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    const row = screen.getByText('0xaaaa...aaaa').closest('tr') as HTMLElement;
    await user.click(within(row).getByRole('button', { name: 'Remove member' }));
    expect(removeGroupMembers).toHaveBeenCalledWith('g1', [
      { venue: 'hyperliquid', wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' },
    ]);
    await waitFor(() => expect(listGroupMembers).toHaveBeenCalledTimes(2));
  });

  it('shows not found when the group is missing', async () => {
    vi.mocked(getTraderGroup).mockRejectedValue(new ApiError(404, 'COMMON-903', 'missing'));
    (listGroupMembers as Mock).mockResolvedValue([]);
    await renderDetail();
    expect(await screen.findByText('Group not found')).toBeInTheDocument();
  });

  it('shows an empty state when there are no members', async () => {
    vi.mocked(listGroupMembers).mockResolvedValue([]);
    await renderDetail();
    expect(await screen.findByText('No members yet')).toBeInTheDocument();
  });

  it('edits note inline then saves', async () => {
    const user = userEvent.setup();
    vi.mocked(updateGroupMembers).mockResolvedValue({ updated: 1 });
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await user.click(
      screen.getByRole('button', {
        name: 'Edit member 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    );
    const noteInput = screen.getByLabelText(
      'Note 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
    ) as HTMLInputElement;
    expect(noteInput).toHaveValue('watch');
    await user.clear(noteInput);
    await user.type(noteInput, 'top trader');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(updateGroupMembers).toHaveBeenCalledWith('g1', [
      {
        venue: 'hyperliquid',
        wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        note: 'top trader',
      },
    ]);
    await waitFor(() => expect(listGroupMembers).toHaveBeenCalledTimes(2));
  });

  it('cancels editing with Escape without saving', async () => {
    const user = userEvent.setup();
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await user.click(
      screen.getByRole('button', {
        name: 'Edit member 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    );
    await user.type(
      screen.getByLabelText('Note 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa'),
      '-edited',
    );
    await user.keyboard('{Escape}');
    expect(screen.getByText('watch')).toBeInTheDocument();
    expect(updateGroupMembers).not.toHaveBeenCalled();
  });

  it('surfaces member update errors', async () => {
    const user = userEvent.setup();
    vi.mocked(updateGroupMembers).mockRejectedValue(new Error('boom'));
    await renderDetail();
    await screen.findByText('0xaaaa...aaaa');
    await user.click(
      screen.getByRole('button', {
        name: 'Edit member 0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('An error occurred, please try again')).toBeInTheDocument();
  });
});
