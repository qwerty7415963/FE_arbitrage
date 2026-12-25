import type { Meta } from '@/types/api';

export type StrategyStatus = 'DRAFT' | 'COMPILED' | 'DISABLED';
export type StrategyMode = 'PAPER' | 'LIVE_MANUAL' | 'LIVE_AUTO';
export type BacktestRunStatus = 'PENDING' | 'RUNNING' | 'COMPLETED' | 'FAILED';
export type SessionStatus = 'STARTING' | 'RUNNING' | 'STOPPED' | 'FAILED';
export type FeeModel = 'venue';
export type SlippageModel = 'bps' | 'impact';

export interface StrategyParams {
  [key: string]: number;
}

export interface CreateStrategyInput {
  name: string;
  symbol: string;
  source: string;
  params?: StrategyParams;
}

export interface UpdateStrategyInput {
  name?: string;
  symbol?: string;
  source?: string;
  params?: StrategyParams;
}

export interface ArtifactMeta {
  id: string;
  strategy_id: string;
  sha256: string;
  compiler_version: string;
  schema_version: number;
  created_at: string;
}

export interface StrategySummary {
  id: string;
  name: string;
  symbol: string;
  status: StrategyStatus;
  mode: StrategyMode;
  artifact_id: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface StrategyDetail {
  id: string;
  name: string;
  symbol: string;
  source: string;
  params: StrategyParams;
  status: StrategyStatus;
  mode: StrategyMode;
  artifact_id: string | null;
  artifact: ArtifactMeta | null;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export interface StrategyListParams {
  page?: number;
  page_size?: number;
}

export interface StrategyListResult {
  items: StrategySummary[];
  meta?: Meta;
}

export interface BacktestRequest {
  strategy_id?: string;
  venue_id: string;
  instrument_id: string;
  symbol: string;
  timeframe: string;
  from: string;
  to: string;
  initial_equity: number;
  fee_model?: FeeModel;
  slippage_model?: SlippageModel;
  slippage_bps?: number;
}

export interface BacktestMetrics {
  total_return: number;
  win_rate: number;
  profit_factor: number;
  max_drawdown: number;
  sharpe: number;
  trade_count: number;
}

export interface BacktestTrade {
  seq: number;
  ts: string;
  symbol: string;
  side: string;
  qty: number;
  price: number;
  fee: number;
  pnl: number;
}

export interface BacktestEquityPoint {
  ts: string;
  equity: number;
}

export interface BacktestResult {
  run_id: string;
  status: BacktestRunStatus;
  metrics: BacktestMetrics;
  equity: BacktestEquityPoint[];
  trades: BacktestTrade[];
}

export interface StartSessionInput {
  mode: StrategyMode;
  venue_id: string;
  instrument_id: string;
  venue_account_id?: string;
}

export interface SessionCheckpointInfo {
  schema_version: number;
  event_cursor: number;
  created_at: string;
}

export interface SessionAccountInfo {
  position_qty: number;
  avg_entry: number;
  realized_pnl: number;
  equity: number;
  balance: number;
  mark_price: number;
}

export interface SessionDetail {
  id: string;
  strategy_id: string;
  mode: StrategyMode;
  status: SessionStatus;
  venue_id: string;
  instrument_id: string;
  venue_account_id?: string;
  started_at?: string;
  ended_at?: string;
  checkpoint?: SessionCheckpointInfo;
  account?: SessionAccountInfo;
}

export const STRATEGY_MODES: StrategyMode[] = ['PAPER', 'LIVE_MANUAL', 'LIVE_AUTO'];
export const STRATEGY_TIMEFRAMES = ['1m', '5m', '15m', '30m', '1h', '4h', '1d'] as const;
export const FEE_MODELS: FeeModel[] = ['venue'];
export const SLIPPAGE_MODELS: SlippageModel[] = ['bps'];
