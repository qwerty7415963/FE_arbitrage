import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminConfigPage from '@/app/[locale]/admin/config/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';
import adminSettingsFixture from '../../fixtures/maintenance-mode/admin-settings.json';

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
    vi.mocked(adminService.getSettings).mockResolvedValue(adminSettingsFixture.data);
    vi.mocked(adminService.updateSettings).mockResolvedValue({
      ...adminSettingsFixture.data,
      max_wallets_per_user: 10,
      maintenance_mode: true,
      maintenance_message: 'Scheduled upgrade at 15:00',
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

  it('renders maintenance controls and saves the trimmed PATCH payload', async () => {
    renderPage();
    const textarea = (await screen.findByLabelText(/maintenance message/i)) as HTMLTextAreaElement;
    expect(await screen.findByText('Maintenance')).toBeInTheDocument();
    expect(textarea).toHaveAttribute('maxlength', '500');
    expect(textarea).toHaveValue('');

    const toggle = screen.getByRole('switch', { name: /enable maintenance mode/i });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    fireEvent.change(textarea, { target: { value: '  Scheduled upgrade at 15:00  ' } });
    const save = screen.getByRole('button', { name: /save/i });
    await waitFor(() => expect(save).not.toBeDisabled());
    fireEvent.click(save);

    await waitFor(() =>
      expect(adminService.updateSettings).toHaveBeenCalledWith({
        max_wallets_per_user: 50,
        perp_dexes: ['xyz'],
        copy_trade_enabled: false,
        overview_snapshot_interval_seconds: 900,
        maintenance_mode: true,
        maintenance_message: 'Scheduled upgrade at 15:00',
      }),
    );
  });

  it('rejects a maintenance message longer than 500 characters', async () => {
    vi.mocked(adminService.getSettings).mockResolvedValueOnce({
      ...adminSettingsFixture.data,
      maintenance_message: 'a'.repeat(501),
    });
    renderPage();
    const textarea = (await screen.findByLabelText(/maintenance message/i)) as HTMLTextAreaElement;
    expect(textarea).toHaveAttribute('maxlength', '500');
    const save = screen.getByRole('button', { name: /save/i });
    expect(save).toBeDisabled();
  });
});
