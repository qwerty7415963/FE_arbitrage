import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminEnginesPage from '@/app/[locale]/admin/engines/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  listStrategies: vi.fn(),
  listRiskPolicies: vi.fn(),
  getKillSwitch: vi.fn(),
  listExecutions: vi.fn(),
  listReconciliationRuns: vi.fn(),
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
        <AdminEnginesPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin engines page', () => {
  beforeEach(() => {
    vi.mocked(adminService.listStrategies).mockResolvedValue([]);
    vi.mocked(adminService.listRiskPolicies).mockResolvedValue([]);
    vi.mocked(adminService.getKillSwitch).mockResolvedValue({ enabled: false } as never);
    vi.mocked(adminService.listExecutions).mockResolvedValue([]);
    vi.mocked(adminService.listReconciliationRuns).mockResolvedValue([]);
  });

  it('renders empty states', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByText(/no data/i).length).toBeGreaterThan(0));
  });
});
