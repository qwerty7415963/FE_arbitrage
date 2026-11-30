import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NextIntlClientProvider } from 'next-intl';
import AdminAssetsPage from '@/app/[locale]/admin/assets/page';
import * as adminService from '@/services/admin';
import enMessages from '@/messages/en.json';

vi.mock('@/services/admin', () => ({
  listAssetLogos: vi.fn(),
  refreshAssetLogos: vi.fn(),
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
        <AdminAssetsPage />
      </NextIntlClientProvider>
    </QueryClientProvider>,
  );
}

describe('admin assets page', () => {
  it('renders', async () => {
    vi.mocked(adminService.listAssetLogos).mockResolvedValue({
      data: [],
      meta: { limit: 20, offset: 0, has_more: false },
    });
    renderPage();
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /asset logos/i })).toBeInTheDocument(),
    );
  });
});
