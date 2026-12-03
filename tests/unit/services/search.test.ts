import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '@/infrastructure/api-client';
import { searchSuggest } from '@/services/search';

vi.mock('@/infrastructure/api-client', () => ({
  apiClient: vi.fn(),
}));

const response = {
  success: true,
  data: {
    query: 'btc',
    wallets: [
      {
        address: '0x1234567890abcdef1234567890abcdef12345678',
        display_name: 'Smart Money',
        venue: 'hyperliquid',
        venues: [{ code: 'hyperliquid', name: 'Hyperliquid' }],
        match: 'address_prefix' as const,
      },
    ],
    markets: [
      {
        venue: 'hyperliquid',
        venue_name: 'Hyperliquid',
        market: 'BTC',
        base_asset: 'BTC',
        canonical_symbol: 'BTCUSD',
        instrument_type: 'PERP',
        watched: true,
        match: 'exact_symbol' as const,
      },
    ],
  },
};

describe('search service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('calls the public suggest endpoint with q and the default limit, without auth', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue(response);
    const controller = new AbortController();

    const data = await searchSuggest(' btc ', { signal: controller.signal });

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/search/suggest?q=+btc+&limit=5', {
      auth: false,
      signal: controller.signal,
    });
    expect(data).toEqual(response.data);
  });

  it('sends custom limits clamped to 1..10', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue(response);

    await searchSuggest('eth', { limit: 50 });
    expect(vi.mocked(apiClient.apiClient).mock.calls[0][0]).toBe(
      '/api/v1/search/suggest?q=eth&limit=10',
    );

    await searchSuggest('eth', { limit: 0 });
    expect(vi.mocked(apiClient.apiClient).mock.calls[1][0]).toBe(
      '/api/v1/search/suggest?q=eth&limit=1',
    );
  });

  it('falls back to empty arrays when the payload omits groups', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { query: 'solo' },
    });

    await expect(searchSuggest('solo')).resolves.toEqual({
      query: 'solo',
      wallets: [],
      markets: [],
    });
  });
});
