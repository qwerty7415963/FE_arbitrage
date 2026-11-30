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
