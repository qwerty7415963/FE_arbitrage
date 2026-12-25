import { describe, it, expect, vi, beforeEach } from 'vitest';
import * as apiClient from '@/infrastructure/api-client';
import {
  compileStrategy,
  createStrategy,
  deleteStrategy,
  getBacktest,
  getSession,
  getStrategy,
  listStrategies,
  runBacktest,
  startSession,
  stopSession,
  updateStrategy,
} from '@/services/strategyBot';
import {
  SB_INSTRUMENT_ID,
  SB_RUN_ID,
  SB_SESSION_ID,
  SB_STRATEGY_ID,
  SB_VENUE_ID,
  sampleArtifactMeta,
  sampleBacktestResult,
  sampleSessionRunning,
  sampleStrategyDetail,
  sampleStrategySummary,
} from '../../fixtures/strategy-bot/sample';

vi.mock('@/infrastructure/api-client', () => ({
  apiClient: vi.fn(),
}));

const mocked = vi.mocked(apiClient.apiClient);

describe('strategyBot service', () => {
  beforeEach(() => {
    mocked.mockReset();
  });

  it('lists strategies with pagination and returns meta', async () => {
    const meta = { page: 2, total_pages: 3, total: 41, limit: 20, has_more: true };
    mocked.mockResolvedValue({
      success: true,
      data: [sampleStrategySummary],
      meta,
    });

    const result = await listStrategies({ page: 2, page_size: 20 });

    expect(mocked).toHaveBeenCalledWith('/api/v1/bot/strategies?page=2&page_size=20');
    expect(result.items).toEqual([sampleStrategySummary]);
    expect(result.meta).toEqual(meta);
  });

  it('lists strategies without query params and tolerates missing data', async () => {
    mocked.mockResolvedValue({ success: true });

    const result = await listStrategies();

    expect(mocked).toHaveBeenCalledWith('/api/v1/bot/strategies');
    expect(result.items).toEqual([]);
    expect(result.meta).toBeUndefined();
  });

  it('creates a strategy with a JSON body', async () => {
    mocked.mockResolvedValue({ success: true, data: sampleStrategyDetail });
    const input = {
      name: 'SMA cross',
      symbol: 'BTCUSDT',
      source: 'export function on_init(): i32 { return 0; }',
      params: { qty: 0.1 },
    };

    const detail = await createStrategy(input);

    expect(mocked).toHaveBeenCalledWith('/api/v1/bot/strategies', {
      method: 'POST',
      body: JSON.stringify(input),
    });
    expect(detail).toEqual(sampleStrategyDetail);
  });

  it('gets, updates and deletes a strategy', async () => {
    mocked.mockResolvedValue({ success: true, data: sampleStrategyDetail });

    await getStrategy(SB_STRATEGY_ID);
    await updateStrategy(SB_STRATEGY_ID, { name: 'Renamed', params: { qty: 0.2 } });

    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}`);
    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}`, {
      method: 'PUT',
      body: JSON.stringify({ name: 'Renamed', params: { qty: 0.2 } }),
    });

    mocked.mockResolvedValue({ success: true, data: { message: 'strategy deleted' } });
    const deleted = await deleteStrategy(SB_STRATEGY_ID);

    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}`, {
      method: 'DELETE',
    });
    expect(deleted).toEqual({ message: 'strategy deleted' });
  });

  it('compiles a strategy via POST', async () => {
    mocked.mockResolvedValue({ success: true, data: sampleArtifactMeta });

    const meta = await compileStrategy(SB_STRATEGY_ID);

    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}/compile`, {
      method: 'POST',
    });
    expect(meta).toEqual(sampleArtifactMeta);
  });

  it('runs a backtest and reads the persisted result', async () => {
    mocked.mockResolvedValue({ success: true, data: sampleBacktestResult });
    const input = {
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
      symbol: 'BTCUSDT',
      timeframe: '1h',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-08T00:00:00.000Z',
      initial_equity: 10000,
      fee_model: 'venue' as const,
      slippage_model: 'bps' as const,
      slippage_bps: 2.5,
    };

    const result = await runBacktest(SB_STRATEGY_ID, input);
    await getBacktest(SB_RUN_ID);

    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}/backtest`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/backtests/${SB_RUN_ID}`);
    expect(result).toEqual(sampleBacktestResult);
  });

  it('starts, stops and reads sessions', async () => {
    mocked.mockResolvedValue({ success: true, data: sampleSessionRunning });
    const input = {
      mode: 'PAPER' as const,
      venue_id: SB_VENUE_ID,
      instrument_id: SB_INSTRUMENT_ID,
    };

    const started = await startSession(SB_STRATEGY_ID, input);
    const stopped = await stopSession(SB_STRATEGY_ID);
    const fetched = await getSession(SB_SESSION_ID);

    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}/start`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/strategies/${SB_STRATEGY_ID}/stop`, {
      method: 'POST',
    });
    expect(mocked).toHaveBeenCalledWith(`/api/v1/bot/sessions/${SB_SESSION_ID}`);
    expect(started).toEqual(sampleSessionRunning);
    expect(stopped).toEqual(sampleSessionRunning);
    expect(fetched).toEqual(sampleSessionRunning);
  });

  it('unwraps plain (non-envelope) payloads', async () => {
    mocked.mockResolvedValue(sampleArtifactMeta as never);

    const meta = await compileStrategy(SB_STRATEGY_ID);

    expect(meta).toEqual(sampleArtifactMeta);
  });
});
