export type CopyAccountStatus = 'ACTIVE' | 'ARCHIVED';
export type CopyTriggerMode = 'AUTO' | 'MANUAL';
export type CopySizingMode = 'FIXED' | 'PCT_EQUITY' | 'RATIO';
export type CopySignalStatus =
  'PENDING' | 'EXECUTED' | 'SKIPPED' | 'FAILED' | 'EXPIRED' | 'CANCELLED_BY_RESET';
export type CopyDirection = 'open' | 'close';
export type CopyPositionSide = 'LONG' | 'SHORT';
export type CopyPositionStatus = 'OPEN' | 'CLOSED';
export type CopyEntryGuard = 'strict' | 'off';
export type CopyExistingPositionsMode = 'new_only';
export type CopySourceState = 'live' | 'source_unavailable' | 'over_capacity';
export type CopyPausedBy = 'manual' | 'daily_loss' | 'drawdown';

export interface AccountRisk {
  enabled: boolean;
  max_exposure_pct: number | null;
  max_coin_notional_pct: number | null;
  max_open_positions: number | null;
  daily_loss_pct: number | null;
  drawdown_pct: number | null;
  paused_by: CopyPausedBy | null;
  paused_at: string | null;
  day_start_equity: number | null;
  day_key: string | null;
  peak_equity: number | null;
}

export interface PaperAccountSummary {
  id: string;
  name: string;
  equity: number;
  cash_balance: number;
  unrealized_pnl: number;
  realized_pnl: number;
  leverage: number;
  hedge_mode: boolean;
  status: CopyAccountStatus;
  open_positions: number;
  created_at: string;
  reset_at: string | null;
  risk?: AccountRisk;
}

export interface PaperPosition {
  id: string;
  coin: string;
  side: CopyPositionSide;
  size: number;
  entry_price: number;
  leverage: number;
  margin: number;
  notional: number;
  liquidation_price: number | null;
  unrealized_pnl: number;
  realized_pnl: number;
  status: CopyPositionStatus;
  opened_at: string;
  closed_at: string | null;
}

export interface PaperAccountDetail extends PaperAccountSummary {
  positions: PaperPosition[];
}

export interface AccountEpochSummary {
  epoch: number;
  started_at: string | null;
  ended_at: string | null;
  reset_at: string | null;
  starting_balance: number | null;
  equity_before: number | null;
  realized_pnl: number;
  fees: number;
  fills: number;
  is_current: boolean;
}

export interface PaperFill {
  id: string;
  coin: string;
  side: string;
  dir: CopyDirection;
  size: number;
  price: number;
  notional: number;
  fee: number;
  realized_pnl: number;
  source_wallet: string | null;
  source_tid: number | null;
  kind: string;
  created_at: string;
}

export interface CopyConfig {
  id: string;
  paper_account_id: string;
  venue: string;
  wallet_address: string;
  trigger_mode: CopyTriggerMode;
  sizing_mode: CopySizingMode;
  sizing_value: number;
  max_notional_usd: number;
  max_notional_per_signal: number;
  max_notional_per_position: number;
  leverage_override: number | null;
  enabled: boolean;
  entry_guard: CopyEntryGuard;
  existing_positions_mode: CopyExistingPositionsMode;
  group_window_ms: number;
  over_capacity: boolean;
  winding_down: boolean;
  source_state: CopySourceState | null;
  created_at: string;
  updated_at: string;
}

export interface CopySignal {
  id: string;
  config_id: string;
  account_id: string;
  source_tid: number;
  coin: string;
  side: string;
  size: number;
  price: number;
  dir: CopyDirection;
  status: CopySignalStatus;
  reason: string | null;
  created_at: string;
  executed_at: string | null;
  source_oid?: number | null;
  group_seq?: number;
  trader_vwap?: number | null;
  epoch?: number;
  fills?: SignalFill[];
}

export interface SignalFill {
  tid: number;
  coin: string;
  side: string;
  size: number;
  price: number;
  created_at: string;
}

export interface CreatePaperAccountInput {
  name: string;
  starting_balance: number;
  leverage: number;
  hedge_mode: boolean;
}

export interface UpdatePaperAccountInput {
  name?: string;
  leverage?: number;
  hedge_mode?: boolean;
  status?: CopyAccountStatus;
}

export interface UpdateAccountRiskInput {
  enabled?: boolean;
  max_exposure_pct?: number;
  max_coin_notional_pct?: number;
  max_open_positions?: number;
  daily_loss_pct?: number;
  drawdown_pct?: number;
  paused_by?: CopyPausedBy | '';
}

export interface CreateCopyConfigInput {
  paper_account_id: string;
  venue: string;
  wallet_address: string;
  trigger_mode: CopyTriggerMode;
  sizing_mode: CopySizingMode;
  sizing_value: number;
  max_notional_usd?: number;
  max_notional_per_signal?: number;
  max_notional_per_position?: number;
  leverage_override?: number | null;
  entry_guard?: CopyEntryGuard;
  existing_positions_mode?: CopyExistingPositionsMode;
  group_window_ms?: number;
}

export interface UpdateCopyConfigInput {
  paper_account_id?: string;
  trigger_mode?: CopyTriggerMode;
  sizing_mode?: CopySizingMode;
  sizing_value?: number;
  max_notional_usd?: number;
  max_notional_per_signal?: number;
  max_notional_per_position?: number;
  leverage_override?: number | null;
  enabled?: boolean;
  entry_guard?: CopyEntryGuard;
  existing_positions_mode?: CopyExistingPositionsMode;
  group_window_ms?: number;
}

export interface ResetCopyAccountInput {
  idempotency_key?: string;
  keep_configs?: boolean;
  keep_history?: boolean;
  starting_equity?: number;
  confirm_name?: string;
}

export interface CopyListParams {
  page?: number;
  page_size?: number;
}

export interface CopySignalListParams extends CopyListParams {
  account_id?: string;
  status?: CopySignalStatus;
}

export const COPY_TRIGGER_MODES: CopyTriggerMode[] = ['AUTO', 'MANUAL'];
export const COPY_SIZING_MODES: CopySizingMode[] = ['FIXED', 'PCT_EQUITY', 'RATIO'];
export const COPY_ENTRY_GUARDS: CopyEntryGuard[] = ['strict', 'off'];
export const COPY_GROUP_WINDOWS = [0, 250, 500, 1000] as const;
