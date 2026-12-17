import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '@/infrastructure/api-client';
import {
  approveCopySignal,
  closeCopyPosition,
  createCopyAccount,
  createCopyConfig,
  deleteCopyConfig,
  executeCopySignal,
  getCopyAccountHistory,
  getCopyAccountRisk,
  listCopyAccounts,
  listCopyFills,
  listCopySignals,
  rejectCopySignal,
  resetCopyAccount,
  updateCopyAccountRisk,
  updateCopyConfig,
} from '@/services/copyTrade';
import {
  sampleAccountSummary,
  sampleConfigs,
  sampleFills,
  sampleSignals,
} from '../../fixtures/copy-trade/sample';

vi.mock('@/infrastructure/api-client', () => ({
  apiClient: vi.fn(),
}));

describe('copyTrade service', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('lists accounts with pagination and unwraps the envelope', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { accounts: [sampleAccountSummary] },
    });

    const accounts = await listCopyAccounts({ page: 1, page_size: 50 });

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts?page=1&page_size=50');
    expect(accounts).toEqual([sampleAccountSummary]);
  });

  it('creates an account with a JSON body', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleAccountSummary,
    });

    const input = {
      name: 'Macro mirror',
      starting_balance: 10000,
      leverage: 3,
      hedge_mode: false,
    };
    await createCopyAccount(input);

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  });

  it('resets an account via POST', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleAccountSummary,
    });

    await resetCopyAccount('acct-1');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts/acct-1/reset', {
      method: 'POST',
      body: '{}',
    });
  });

  it('lists fills with page params', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { fills: sampleFills },
    });

    const fills = await listCopyFills('acct-1', { page: 2, page_size: 20 });

    expect(apiClient.apiClient).toHaveBeenCalledWith(
      '/api/v1/copy/accounts/acct-1/fills?page=2&page_size=20',
    );
    expect(fills).toEqual(sampleFills);
  });

  it('lists signals with account and status filters', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { signals: sampleSignals },
    });

    const signals = await listCopySignals({ account_id: 'acct-1', status: 'PENDING', page: 1 });

    expect(apiClient.apiClient).toHaveBeenCalledWith(
      '/api/v1/copy/signals?account_id=acct-1&status=PENDING&page=1',
    );
    expect(signals).toEqual(sampleSignals);
  });

  it('executes a signal via POST', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleSignals[1],
    });

    await executeCopySignal('sig-2');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/signals/sig-2/execute', {
      method: 'POST',
    });
  });

  it('approves and rejects signals via POST', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleSignals[1],
    });

    await approveCopySignal('sig-2');
    await rejectCopySignal('sig-2');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/signals/sig-2/approve', {
      method: 'POST',
    });
    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/signals/sig-2/reject', {
      method: 'POST',
    });
  });

  it('closes a paper position via POST', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({ success: true, data: {} });

    await closeCopyPosition('acct-1', 'pos-1', 2);

    expect(apiClient.apiClient).toHaveBeenCalledWith(
      '/api/v1/copy/accounts/acct-1/positions/pos-1/close',
      { method: 'POST', body: JSON.stringify({ size: 2 }) },
    );
  });

  it('reads account epoch history', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({ success: true, data: { epochs: [] } });

    await getCopyAccountHistory('acct-1');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts/acct-1/history');
  });

  it('reads and patches account risk', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { enabled: true },
    });

    await getCopyAccountRisk('acct-1');
    await updateCopyAccountRisk('acct-1', { max_exposure_pct: 150 });

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts/acct-1/risk');
    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/accounts/acct-1/risk', {
      method: 'PATCH',
      body: JSON.stringify({ max_exposure_pct: 150 }),
    });
  });

  it('creates a config with the full body', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleConfigs[0],
    });

    const input = {
      paper_account_id: 'acct-1',
      venue: 'hyperliquid',
      wallet_address: sampleConfigs[0].wallet_address,
      trigger_mode: 'AUTO' as const,
      sizing_mode: 'PCT_EQUITY' as const,
      sizing_value: 10,
      max_notional_usd: 5000,
      leverage_override: null,
    };
    await createCopyConfig(input);

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/configs', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  });

  it('patches a config', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: sampleConfigs[0],
    });

    await updateCopyConfig('cfg-1', { enabled: false });

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/configs/cfg-1', {
      method: 'PATCH',
      body: JSON.stringify({ enabled: false }),
    });
  });

  it('deletes a config and reports removal', async () => {
    vi.mocked(apiClient.apiClient).mockResolvedValue({
      success: true,
      data: { removed: true },
    });

    const result = await deleteCopyConfig('cfg-1');

    expect(apiClient.apiClient).toHaveBeenCalledWith('/api/v1/copy/configs/cfg-1', {
      method: 'DELETE',
    });
    expect(result).toEqual({ removed: true });
  });
});
