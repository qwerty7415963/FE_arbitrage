export interface AdminSettings {
  max_wallets_per_user: number;
  perp_dexes: string[];
  copy_trade_enabled: boolean;
  overview_snapshot_interval_seconds: number;
  trader_sync_hot_interval_seconds: number;
  trader_portfolio_interval_seconds: number;
  trader_portfolio_cold_interval_seconds: number;
  trader_sync_batch_size: number;
  telegram_digest_window_seconds: number;
  telegram_hft_order_threshold: number;
  telegram_hft_hold_seconds: number;
  maintenance_mode: boolean;
  maintenance_message: string;
  db_max_open_conns: number;
  db_max_idle_conns: number;
  db_conn_max_idle_time_seconds: number;
  db_statement_timeout_seconds: number;
  db_lock_timeout_seconds: number;
  db_pool_restart_pending: boolean;
}

export interface FeatureFlags {
  copy_trade_enabled: boolean;
  maintenance_mode: boolean;
  maintenance_message: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface HealthResponse {
  status: string;
  [key: string]: unknown;
}

export interface RealtimeStatus {
  status?: string;
  connected?: boolean;
  [key: string]: unknown;
}

export interface WatchedMarket {
  venue: string;
  market: string;
  enabled: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface Venue {
  id: string;
  code: string;
  name: string;
  venue_type: 'CEX' | 'PERP_DEX';
  exchange_name: string;
  rest_base_url: string;
  ws_url: string;
  rate_limit_rpm: number;
  timeout_ms: number;
  status: 'ACTIVE' | 'DISABLED';
  capabilities?: unknown;
  metadata?: unknown;
  created_at: string;
  updated_at: string;
}

export interface CreateVenueRequest {
  code: string;
  name: string;
  venue_type: 'CEX' | 'PERP_DEX';
  exchange_name: string;
  rest_base_url: string;
  ws_url?: string;
  rate_limit_rpm?: number;
  timeout_ms?: number;
  capabilities?: Record<string, unknown>;
}

export interface UpdateVenueRequest {
  name?: string;
  exchange_name?: string;
  rest_base_url?: string;
  ws_url?: string;
  rate_limit_rpm?: number;
  timeout_ms?: number;
  status?: 'ACTIVE' | 'DISABLED';
  capabilities?: Record<string, unknown>;
}

export type InstrumentType = 'SPOT' | 'PERP' | 'FUTURE';
export type ContractType = 'LINEAR' | 'INVERSE' | 'SPOT' | 'OTHER';
export type DiscoveryStatus = 'DISCOVERED' | 'REVIEWED' | 'REJECTED';

export interface Instrument {
  id: string;
  canonical_symbol: string;
  base_asset: string;
  quote_asset: string;
  instrument_type: InstrumentType;
  contract_type: ContractType;
  contract_size?: string | null;
  price_tick: string;
  quantity_step: string;
  min_quantity?: string | null;
  min_notional?: string | null;
  margin_asset?: string | null;
  settlement_asset?: string | null;
  discovery_status: DiscoveryStatus;
  trading_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface VenueInstrument {
  id: string;
  venue_id: string;
  instrument_id: string;
  venue_symbol: string;
  status: string;
  venue_metadata?: unknown;
  first_seen_at: string;
  last_seen_at: string;
}

export interface CreateInstrumentRequest {
  canonical_symbol: string;
  base_asset: string;
  quote_asset: string;
  instrument_type: InstrumentType;
  contract_type: ContractType;
  price_tick: string;
  quantity_step: string;
  contract_size?: string | null;
  min_quantity?: string | null;
  min_notional?: string | null;
  margin_asset?: string | null;
  settlement_asset?: string | null;
}

export interface UpdateInstrumentRequest {
  price_tick?: string;
  quantity_step?: string;
  contract_size?: string | null;
  min_quantity?: string | null;
  min_notional?: string | null;
  margin_asset?: string | null;
  settlement_asset?: string | null;
  discovery_status?: DiscoveryStatus;
}

export interface CreateVenueInstrumentRequest {
  venue_id: string;
  instrument_id: string;
  venue_symbol: string;
}

export interface EnableTradingRequest {
  enabled: boolean;
}

export type LogoStatus = 'found' | 'missing' | 'error' | 'pending';

export interface AssetLogo {
  id: string;
  asset_id: string;
  provider: string;
  status: LogoStatus;
  url?: string | null;
  storage_path?: string | null;
  content_type?: string | null;
  etag?: string | null;
  size_bytes?: number | null;
  fetched_at?: string | null;
  retry_after?: string | null;
  error?: string | null;
  created_at: string;
  updated_at: string;
}

export interface RefreshLogosResponse {
  enqueued: number;
  skipped: number;
}

// ---- Strategy engine ----
export type StrategyMode = 'PAPER' | 'LIVE_MANUAL' | 'LIVE_AUTO';
export type StrategyStatus = 'DRAFT' | 'RUNNING' | 'PAUSED' | 'DISABLED' | 'ERROR';
export type StrategyType = 'PRICE_ARBITRAGE' | 'FUNDING_ARBITRAGE' | 'BASIS_ARBITRAGE';

export interface StrategyConfig {
  min_net_edge_bps: number;
  min_confidence: number;
  max_notional_per_trade: string;
  max_position_usd: string;
  max_leverage: number;
  instruments?: string[];
  venues?: string[];
  custom_params?: Record<string, string>;
}

export interface Strategy {
  id: string;
  tenant_id: string;
  strategy_type_id: string;
  name: string;
  mode: StrategyMode;
  status: StrategyStatus;
  config?: StrategyConfig | null;
  created_by?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StrategyDecision {
  id: string;
  strategy_id: string;
  opportunity_id: string;
  action: string;
  status: string;
  executed_at: string;
  created_at: string;
}

export interface CreateStrategyRequest {
  name: string;
  type: StrategyType;
  mode: StrategyMode;
  config?: StrategyConfig | null;
}

export interface UpdateStrategyRequest {
  name?: string;
  status?: StrategyStatus;
  config?: StrategyConfig | null;
}

// ---- Risk engine ----
export type PolicyType = 'GLOBAL' | 'STRATEGY' | 'VENUE' | 'ACCOUNT' | 'INSTRUMENT';
export type PolicyStatus = 'ACTIVE' | 'DISABLED';
export type CheckResult = 'PASS' | 'FAIL' | 'WARN' | 'SKIP';
export type RiskAction = 'APPROVE' | 'REJECT' | 'RESTRICT' | 'HALT';

export interface RiskConfig {
  max_position_per_instrument: string;
  max_notional_per_trade: string;
  max_leverage: number;
  max_portfolio_exposure: string;
  max_venue_concentration: number;
  min_market_depth_usd: string;
  max_funding_rate_percent: number;
  kill_switch_enabled: boolean;
}

export interface RiskPolicy {
  id: string;
  tenant_id: string;
  name: string;
  policy_type: PolicyType;
  config: RiskConfig;
  status: PolicyStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateRiskPolicyRequest {
  name: string;
  policy_type: PolicyType;
  config: RiskConfig;
}

export interface UpdateRiskPolicyRequest {
  name?: string;
  status?: PolicyStatus;
  config?: RiskConfig;
}

export interface RiskCheck {
  id: string;
  risk_decision_id?: string | null;
  check_type: string;
  result: CheckResult;
  observed_value: unknown;
  threshold_value?: unknown;
  reason_code?: string | null;
  created_at: string;
}

export interface PreTradeCheckRequest {
  tenant_id: string;
  strategy_id: string;
  venue_account_id: string;
  instrument_id: string;
  side: string;
  quantity: number;
  price: number;
  notional: number;
}

export interface PreTradeCheckResult {
  action: RiskAction;
  checks: RiskCheck[];
  reasons?: string[];
}

export interface KillSwitch {
  enabled: boolean;
  enabled_at?: string | null;
  reason?: string;
}

// ---- Execution engine ----
export type ExecutionMode = 'PAPER' | 'LIVE_MANUAL' | 'LIVE_AUTO';
export type ExecutionStatus =
  | 'CREATED'
  | 'RISK_APPROVED'
  | 'AWAITING_APPROVAL'
  | 'PLANNED'
  | 'SUBMITTING'
  | 'PARTIAL'
  | 'COMPLETED'
  | 'RECOVERY'
  | 'FAILED'
  | 'CANCELED';
export type LegStatus =
  'PENDING' | 'SUBMITTING' | 'OPEN' | 'PARTIAL' | 'FILLED' | 'FAILED' | 'CANCELED' | 'RECOVERY';
export type OrderStatus =
  | 'CREATED'
  | 'SUBMITTING'
  | 'OPEN'
  | 'PARTIALLY_FILLED'
  | 'FILLED'
  | 'CANCELING'
  | 'CANCELED'
  | 'REJECTED'
  | 'EXPIRED'
  | 'UNKNOWN';
export type Side = 'BUY' | 'SELL';

export interface Execution {
  id: string;
  tenant_id: string;
  strategy_instance_id: string;
  opportunity_id?: string | null;
  execution_mode: ExecutionMode;
  status: ExecutionStatus;
  intent_json: unknown;
  execution_plan_json?: unknown;
  risk_decision_id?: string | null;
  created_at: string;
  completed_at?: string | null;
  final_pnl?: number | null;
}

export interface ExecutionLeg {
  id: string;
  execution_id: string;
  leg_index: number;
  leg_role: string;
  venue_account_id: string;
  instrument_id: string;
  target_side: Side;
  target_quantity?: number | null;
  target_notional?: number | null;
  status: LegStatus;
  started_at?: string | null;
  completed_at?: string | null;
  metadata?: unknown;
}

export interface Order {
  id: string;
  execution_leg_id?: string | null;
  venue_account_id: string;
  instrument_id: string;
  client_order_id: string;
  exchange_order_id?: string | null;
  side: Side;
  order_type: string;
  time_in_force?: string | null;
  requested_quantity?: number | null;
  requested_price?: number | null;
  status: OrderStatus;
  submit_timestamp?: string | null;
  ack_timestamp?: string | null;
  cancel_timestamp?: string | null;
  last_exchange_update_at?: string | null;
  created_at: string;
  updated_at: string;
  last_error_code?: string | null;
}

export interface Fill {
  id: string;
  order_id: string;
  venue_account_id: string;
  exchange_fill_id?: string | null;
  filled_at: string;
  quantity: number;
  price: number;
  fee_amount?: number | null;
  fee_asset?: string | null;
  liquidity_role?: string | null;
}

export interface ExecutionIntent {
  strategy_id: string;
  opportunity_id?: string | null;
  legs: IntentLeg[];
}

export interface IntentLeg {
  venue_account_id: string;
  instrument_id: string;
  side: Side;
  quantity: number;
  price: number;
}

export interface CreateExecutionRequest {
  strategy_instance_id: string;
  execution_mode: ExecutionMode;
  intent: ExecutionIntent;
}

// ---- Reconciliation ----
export type TriggerSource = 'STARTUP' | 'RECONNECT' | 'SCHEDULED' | 'MANUAL' | 'EXECUTION_RECOVERY';
export type RunStatus = 'RUNNING' | 'MATCHED' | 'MISMATCH' | 'FAILED';
export type EntityType = 'BALANCE' | 'POSITION' | 'ORDER' | 'FILL' | 'MARGIN';
export type ItemResult =
  'MATCH' | 'MISMATCH' | 'MISSING_INTERNAL' | 'MISSING_EXTERNAL' | 'UNRESOLVED';

export interface ReconciliationRun {
  id: string;
  tenant_id: string;
  venue_account_id: string;
  trigger_source: TriggerSource;
  status: RunStatus;
  started_at: string;
  completed_at?: string | null;
  summary: Record<string, unknown>;
}

export interface ReconciliationItem {
  id: string;
  run_id: string;
  entity_type: EntityType;
  entity_id?: string | null;
  result: ItemResult;
  internal_state: Record<string, unknown>;
  external_state: Record<string, unknown>;
  diff?: Record<string, unknown>;
  created_at: string;
}

export interface CreateReconciliationRunRequest {
  venue_account_id: string;
  trigger_source: TriggerSource;
}

// ---- Storage / audit / replay / retention ----
export interface AuditEvent {
  id: number;
  tenant_id?: string | null;
  actor_type: string;
  actor_id?: string | null;
  action: string;
  entity_type?: string | null;
  entity_id?: string | null;
  occurred_at: string;
  correlation_id?: string | null;
  payload?: unknown;
}

export interface Opportunity {
  id: string;
  tenant_id: string;
  strategy_type_id?: string;
  instrument_id?: string;
  opportunity_type?: string;
  detected_at?: string;
  [key: string]: unknown;
}

export interface ReplayEvent {
  id: number;
  event_type: string;
  timestamp: string;
  venue_id?: string | null;
  instrument_id?: string | null;
  payload?: unknown;
}

export interface ReplaySequence {
  events: ReplayEvent[];
  total_count: number;
  start_time: string;
  end_time: string;
}

export interface RetentionResult {
  raw_market_events: number;
  market_trades: number;
  market_tickers: number;
  funding_rates: number;
  opportunities: number;
  system_events: number;
  trader_daily: number;
  trader_equity: number;
  trader_equity_intraday: number;
  trader_trades: number;
  trader_wallet_event: number;
  trader_wallet_events: number;
  group_alert_event: number;
  group_alert_events: number;
  trader_position_snapshots: number;
  dead_traders: number;
}
