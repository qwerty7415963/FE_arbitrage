export type CopyAccountStatus = 'ACTIVE' | 'ARCHIVED';
export type CopyTriggerMode = 'AUTO' | 'MANUAL';
export type CopySizingMode = 'FIXED' | 'PCT_EQUITY' | 'RATIO';
export type CopySignalStatus = 'PENDING' | 'EXECUTED' | 'SKIPPED' | 'FAILED' | 'EXPIRED';
export type CopyDirection = 'open' | 'close';
export type CopyPositionSide = 'LONG' | 'SHORT';
export type CopyPositionStatus = 'OPEN' | 'CLOSED';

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
  source_wallet: string;
  source_tid: number;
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
  leverage_override: number | null;
  enabled: boolean;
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

export interface CreateCopyConfigInput {
  paper_account_id: string;
  venue: string;
  wallet_address: string;
  trigger_mode: CopyTriggerMode;
  sizing_mode: CopySizingMode;
  sizing_value: number;
  max_notional_usd?: number;
  leverage_override?: number | null;
}

export interface UpdateCopyConfigInput {
  paper_account_id?: string;
  trigger_mode?: CopyTriggerMode;
  sizing_mode?: CopySizingMode;
  sizing_value?: number;
  max_notional_usd?: number;
  leverage_override?: number | null;
  enabled?: boolean;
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
