import type {
  ArtifactMeta,
  BacktestEquityPoint,
  BacktestMetrics,
  BacktestResult,
  BacktestTrade,
  SessionDetail,
  StrategyDetail,
  StrategySummary,
} from '@/types/strategy-bot';

export const SB_USER_ID = '77777777-7777-4777-8777-777777777777';
export const SB_STRATEGY_ID = '11111111-1111-4111-8111-111111111111';
export const SB_STRATEGY_ID_TWO = '11111111-1111-4111-8111-222222222222';
export const SB_ARTIFACT_ID = '88888888-8888-4888-8888-888888888888';
export const SB_VENUE_ID = '22222222-2222-4222-8222-222222222222';
export const SB_INSTRUMENT_ID = '33333333-3333-4333-8333-333333333333';
export const SB_VENUE_ACCOUNT_ID = '99999999-9999-4999-8999-999999999999';
export const SB_RUN_ID = '55555555-5555-4555-8555-555555555555';
export const SB_SESSION_ID = '44444444-4444-4444-8444-444444444444';
export const SB_SHA256 = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

export const sampleSource = `let barCount: i32 = 0;

export function on_init(): i32 {
  return 0;
}

export function on_bar(symPtr: usize, symLen: i32, tfPtr: usize, tfLen: i32, tsMs: i64): i32 {
  barCount++;
  return 0;
}

export function on_tick(eventPtr: usize, eventLen: i32): i32 {
  return 0;
}

export function on_order_update(ptr: usize, len: i32): i32 {
  return 0;
}

export function on_intent_result(ptr: usize, len: i32): i32 {
  return 0;
}

export function get_state_size(): i32 {
  return 4;
}

export function serialize_state(outPtr: usize): i32 {
  store<i32>(outPtr, barCount);
  return 4;
}

export function restore_state(ptr: usize, len: i32): i32 {
  if (len != 4) return -1;
  barCount = load<i32>(ptr);
  return 0;
}

export function get_schema_version(): i32 {
  return 1;
}
`;

export const sampleArtifactMeta: ArtifactMeta = {
  id: SB_ARTIFACT_ID,
  strategy_id: SB_STRATEGY_ID,
  sha256: SB_SHA256,
  compiler_version: '0.28.21',
  schema_version: 1,
  created_at: '2026-12-20T10:05:00Z',
};

export const sampleStrategySummary: StrategySummary = {
  id: SB_STRATEGY_ID,
  name: 'SMA cross',
  symbol: 'BTCUSDT',
  status: 'COMPILED',
  mode: 'PAPER',
  artifact_id: SB_ARTIFACT_ID,
  created_by: SB_USER_ID,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:05:00Z',
};

export const sampleStrategySummaryDraft: StrategySummary = {
  id: SB_STRATEGY_ID_TWO,
  name: 'Breakout draft',
  symbol: 'ETHUSDT',
  status: 'DRAFT',
  mode: 'PAPER',
  artifact_id: null,
  created_by: SB_USER_ID,
  created_at: '2026-12-19T09:00:00Z',
  updated_at: '2026-12-19T09:00:00Z',
};

export const sampleStrategies: StrategySummary[] = [
  sampleStrategySummary,
  sampleStrategySummaryDraft,
];

export const sampleStrategyDetail: StrategyDetail = {
  id: SB_STRATEGY_ID,
  name: 'SMA cross',
  symbol: 'BTCUSDT',
  source: sampleSource,
  params: { qty: 0.1, fast: 20, slow: 50 },
  status: 'COMPILED',
  mode: 'PAPER',
  artifact_id: SB_ARTIFACT_ID,
  artifact: sampleArtifactMeta,
  created_by: SB_USER_ID,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:05:00Z',
};

export const sampleStrategyDetailDraft: StrategyDetail = {
  id: SB_STRATEGY_ID_TWO,
  name: 'Breakout draft',
  symbol: 'ETHUSDT',
  source: sampleSource,
  params: {},
  status: 'DRAFT',
  mode: 'PAPER',
  artifact_id: null,
  artifact: null,
  created_by: SB_USER_ID,
  created_at: '2026-12-19T09:00:00Z',
  updated_at: '2026-12-19T09:00:00Z',
};

export const sampleBacktestMetrics: BacktestMetrics = {
  total_return: 0.124,
  win_rate: 0.625,
  profit_factor: 1.85,
  max_drawdown: 0.043,
  sharpe: 1.42,
  trade_count: 8,
};

export const sampleBacktestEquity: BacktestEquityPoint[] = [
  { ts: '2026-12-01T00:00:00Z', equity: 10000 },
  { ts: '2026-12-05T00:00:00Z', equity: 10050 },
  { ts: '2026-12-09T00:00:00Z', equity: 9980 },
  { ts: '2026-12-13T00:00:00Z', equity: 10320 },
  { ts: '2026-12-17T00:00:00Z', equity: 11240 },
];

export const sampleBacktestTrades: BacktestTrade[] = [
  {
    seq: 1,
    ts: '2026-12-02T03:00:00Z',
    symbol: 'BTCUSDT',
    side: 'buy',
    qty: 0.1,
    price: 67500,
    fee: 3.375,
    pnl: 0,
  },
  {
    seq: 2,
    ts: '2026-12-04T15:00:00Z',
    symbol: 'BTCUSDT',
    side: 'sell',
    qty: 0.1,
    price: 68100,
    fee: 3.405,
    pnl: 56.22,
  },
  {
    seq: 3,
    ts: '2026-12-10T08:00:00Z',
    symbol: 'BTCUSDT',
    side: 'buy',
    qty: 0.1,
    price: 67200,
    fee: 3.36,
    pnl: 0,
  },
  {
    seq: 4,
    ts: '2026-12-16T21:00:00Z',
    symbol: 'BTCUSDT',
    side: 'sell',
    qty: 0.1,
    price: 68900,
    fee: 3.445,
    pnl: 166.2,
  },
];

export const sampleBacktestResult: BacktestResult = {
  run_id: SB_RUN_ID,
  status: 'COMPLETED',
  metrics: sampleBacktestMetrics,
  equity: sampleBacktestEquity,
  trades: sampleBacktestTrades,
};

export const sampleBacktestPending: BacktestResult = {
  run_id: SB_RUN_ID,
  status: 'RUNNING',
  metrics: {
    total_return: 0,
    win_rate: 0,
    profit_factor: 0,
    max_drawdown: 0,
    sharpe: 0,
    trade_count: 0,
  },
  equity: [],
  trades: [],
};

export const sampleBacktestFailed: BacktestResult = {
  run_id: SB_RUN_ID,
  status: 'FAILED',
  metrics: {
    total_return: 0,
    win_rate: 0,
    profit_factor: 0,
    max_drawdown: 0,
    sharpe: 0,
    trade_count: 0,
  },
  equity: [],
  trades: [],
};

export const sampleSessionRunning: SessionDetail = {
  id: SB_SESSION_ID,
  strategy_id: SB_STRATEGY_ID,
  mode: 'PAPER',
  status: 'RUNNING',
  venue_id: SB_VENUE_ID,
  instrument_id: SB_INSTRUMENT_ID,
  started_at: '2026-12-20T11:00:00Z',
  checkpoint: {
    schema_version: 1,
    event_cursor: 42,
    created_at: '2026-12-20T11:05:00Z',
  },
  account: {
    position_qty: 0.1,
    avg_entry: 68120.5,
    realized_pnl: 12.5,
    equity: 10125.5,
    balance: 10113,
    mark_price: 68250,
  },
};

export const sampleSessionStopped: SessionDetail = {
  ...sampleSessionRunning,
  status: 'STOPPED',
  ended_at: '2026-12-20T12:00:00Z',
};

export const sampleSessionStarting: SessionDetail = {
  id: SB_SESSION_ID,
  strategy_id: SB_STRATEGY_ID,
  mode: 'PAPER',
  status: 'STARTING',
  venue_id: SB_VENUE_ID,
  instrument_id: SB_INSTRUMENT_ID,
  started_at: '2026-12-20T11:00:00Z',
};
