import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '@/infrastructure/api-client';
import { followWallet, followWallets } from '@/services/follows';

vi.mock('@/infrastructure/api-client', () => ({
  apiClient: vi.fn(),
}));

const wallets = [{ venue: 'hyperliquid', wallet_address: '0xabc' }];

describe('follows service group_id', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sends group_id on bulk follow when provided', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { followed: 1, skipped: 0 },
    });

    await followWallets(wallets, undefined, 'g1');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/trader-follows', {
      method: 'POST',
      body: JSON.stringify({ wallets, group_id: 'g1' }),
    });
  });

  it('omits group_id on bulk follow when absent', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { followed: 1, skipped: 0 },
    });

    await followWallets(wallets);

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/trader-follows', {
      method: 'POST',
      body: JSON.stringify({ wallets }),
    });
  });

  it('sends group_id on single follow when provided', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { followed: 1, skipped: 0 },
    });

    await followWallet('hyperliquid', '0xabc', true, 'g1');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/trader-follows/hyperliquid/0xabc', {
      method: 'PUT',
      body: JSON.stringify({ notify_enabled: true, group_id: 'g1' }),
    });
  });
});
