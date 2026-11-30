import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminMarketDataPage from '@/app/[locale]/admin/market-data/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  listVenues: vi.fn(),
  listInstruments: vi.fn(),
  createVenue: vi.fn(),
  updateVenue: vi.fn(),
  deleteVenue: vi.fn(),
  createInstrument: vi.fn(),
  updateInstrument: vi.fn(),
  deleteInstrument: vi.fn(),
  enableInstrumentTrading: vi.fn(),
  createVenueInstrument: vi.fn(),
  subscribeMarket: vi.fn(),
  resyncOrderbook: vi.fn(),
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
        <AdminMarketDataPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin market-data page', () => {
  it('renders', async () => {
    vi.mocked(adminService.listVenues).mockResolvedValue([]);
    vi.mocked(adminService.listInstruments).mockResolvedValue([]);
    renderPage();
    await waitFor(() => expect(screen.getByText(/market data/i)).toBeInTheDocument());
  });
});
