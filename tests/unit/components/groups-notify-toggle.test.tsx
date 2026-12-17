import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Suspense, act } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import GroupDetailPage from '@/app/[locale]/(protected)/groups/[groupId]/page';
import {
  getTraderGroup,
  getGroupStats,
  getGroupPerformance,
  listGroupMembers,
  listTraderGroups,
  updateTraderGroup,
} from '@/services/traders';
import { getStatus } from '@/services/telegram';
import enMessages from '@/messages/en.json';

vi.mock('@/services/traders', () => ({
  getTraderGroup: vi.fn(),
  listGroupMembers: vi.fn(),
  listTraderGroups: vi.fn(),
  listTraderGroupsDetailed: vi.fn(),
  updateTraderGroup: vi.fn(),
  createTraderGroup: vi.fn(),
  deleteTraderGroup: vi.fn(),
  removeGroupMembers: vi.fn(),
  updateGroupMembers: vi.fn(),
  getGroupStats: vi.fn(),
  getGroupPerformance: vi.fn(),
}));
vi.mock('@/services/telegram', () => ({
  getStatus: vi.fn(),
  createLink: vi.fn(),
  unlink: vi.fn(),
}));
vi.mock('@/i18n/navigation', () => ({
  Link: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams('tab=members'),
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

async function renderDetail() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <NextIntlClientProvider locale="en" messages={enMessages}>
          <Suspense fallback={<div>loading</div>}>
            <GroupDetailPage params={Promise.resolve({ groupId: 'g1' })} />
          </Suspense>
        </NextIntlClientProvider>
      </QueryClientProvider>,
    );
  });
}

describe('GroupDetail notify toggle', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.mocked(getTraderGroup).mockResolvedValue(group);
    vi.mocked(listTraderGroups).mockResolvedValue([group]);
    vi.mocked(listGroupMembers).mockResolvedValue([]);
    vi.mocked(getGroupStats).mockResolvedValue(null as never);
    vi.mocked(getGroupPerformance).mockResolvedValue({
      period: '30D',
      granularity: 'daily',
      from: '2026-01-01T00:00:00Z',
      to: '2026-01-02T00:00:00Z',
      partial: false,
      missing_wallets: 0,
      insufficient_data: false,
      metric_availability: { account_value: true, cumulative_realized_pnl: true, roi: true },
      points: [],
    } as never);
  });

  it('switch disabled with hint when telegram not connected', async () => {
    vi.mocked(getStatus).mockResolvedValue({
      connected: false,
      tg_username: null,
      locale: 'vi',
      status: 'disconnected',
      groups_enabled: 0,
    });
    await renderDetail();
    const sw = await screen.findByRole('switch');
    expect(sw).toBeDisabled();
    expect(screen.getByText(/Connect Telegram to enable notifications/i)).toBeInTheDocument();
  });

  it('switch PATCHes notify_enabled when connected', async () => {
    vi.mocked(getStatus).mockResolvedValue({
      connected: true,
      tg_username: 'u',
      locale: 'en',
      status: 'active',
      groups_enabled: 1,
    });
    vi.mocked(updateTraderGroup).mockResolvedValue({
      ...group,
      notify_enabled: true,
    } as never);
    const user = userEvent.setup();
    await renderDetail();
    const sw = await screen.findByRole('switch');
    await user.click(sw);
    await waitFor(() =>
      expect(updateTraderGroup).toHaveBeenCalledWith('g1', { notify_enabled: true }),
    );
  });
});
