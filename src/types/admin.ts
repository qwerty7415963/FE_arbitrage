export interface AdminSettings {
  max_wallets_per_user: number;
  perp_dexes: string[];
  overview_snapshot_interval_seconds: number;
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
