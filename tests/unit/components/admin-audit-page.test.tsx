import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminAuditPage from '@/app/[locale]/admin/audit/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  listAuditEvents: vi.fn(),
  listOpportunities: vi.fn(),
  replayMarketEvents: vi.fn(),
  cleanupData: vi.fn(),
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
        <AdminAuditPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin audit page', () => {
  beforeEach(() => {
    vi.mocked(adminService.listAuditEvents).mockResolvedValue([]);
    vi.mocked(adminService.listOpportunities).mockResolvedValue([]);
    vi.mocked(adminService.replayMarketEvents).mockResolvedValue({
      events: [],
      total_count: 0,
    } as never);
    vi.mocked(adminService.cleanupData).mockResolvedValue({} as never);
  });

  it('renders empty states', async () => {
    renderPage();
    await waitFor(() => expect(screen.getAllByText(/no data/i).length).toBeGreaterThan(0));
  });
});
