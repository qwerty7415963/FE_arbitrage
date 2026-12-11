import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminConfigPage from '@/app/[locale]/admin/config/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
  getHealth: vi.fn(),
  getRealtimeStatus: vi.fn(),
}));
vi.mock('@/lib/stores/auth', () => {
  const authState = { user: { role: 'admin' }, isAuthenticated: true };
  const useAuthStore = (selector: (s: typeof authState) => unknown) => selector(authState);
  return { useAuthStore: Object.assign(useAuthStore, { getState: () => authState }) };
});

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NextIntlClientProvider locale="en" messages={enMessages}>
        <AdminConfigPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin config page', () => {
  beforeEach(() => {
    vi.mocked(adminService.getSettings).mockResolvedValue({
      max_wallets_per_user: 50,
      perp_dexes: ['xyz'],
      copy_trade_enabled: false,
      overview_snapshot_interval_seconds: 900,
      trader_sync_hot_interval_seconds: 1800,
      trader_portfolio_interval_seconds: 1800,
      trader_portfolio_cold_interval_seconds: 259200,
      trader_sync_batch_size: 100,
      telegram_digest_window_seconds: 20,
      telegram_hft_order_threshold: 20,
      telegram_hft_hold_seconds: 300,
    });
    vi.mocked(adminService.updateSettings).mockResolvedValue({
      max_wallets_per_user: 10,
      perp_dexes: ['xyz'],
      copy_trade_enabled: false,
      overview_snapshot_interval_seconds: 900,
      trader_sync_hot_interval_seconds: 1800,
      trader_portfolio_interval_seconds: 1800,
      trader_portfolio_cold_interval_seconds: 259200,
      trader_sync_batch_size: 100,
      telegram_digest_window_seconds: 20,
      telegram_hft_order_threshold: 20,
      telegram_hft_hold_seconds: 300,
    });
  });

  it('loads and saves valid config', async () => {
    renderPage();
    await screen.findByDisplayValue('50');
    const input = screen.getByDisplayValue('50') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '10' } });
    const save = screen.getByRole('button', { name: /save/i });
    await waitFor(() => expect(save).not.toBeDisabled());
    fireEvent.click(save);
    await waitFor(() => expect(adminService.updateSettings).toHaveBeenCalled());
  });

  it('shows validation error for invalid max', async () => {
    renderPage();
    await screen.findByDisplayValue('50');
    const input = screen.getByDisplayValue('50') as HTMLInputElement;
    fireEvent.change(input, { target: { value: '0' } });
    const save = screen.getByRole('button', { name: /save/i });
    expect(save).toBeDisabled();
  });
});
