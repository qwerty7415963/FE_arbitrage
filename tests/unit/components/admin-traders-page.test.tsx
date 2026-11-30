import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminTradersPage from '@/app/[locale]/admin/traders/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  listWatchedMarkets: vi.fn(),
  createWatchedMarket: vi.fn(),
  updateWatchedMarket: vi.fn(),
  deleteWatchedMarket: vi.fn(),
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
        <AdminTradersPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin traders page', () => {
  beforeEach(() => {
    vi.mocked(adminService.listWatchedMarkets).mockResolvedValue([]);
  });

  it('renders empty state', async () => {
    renderPage();
    await waitFor(() => expect(screen.getByText(/no data/i)).toBeInTheDocument());
  });
});
