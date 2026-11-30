import { adminApiClient, adminApiClientNoAuth } from '@/infrastructure/admin-api-client';
import type { ApiResponse } from '@/types/api';
import type { AuthResponse, UserResponse } from '@/types/auth';
import type {
  AdminSettings,
  HealthResponse,
  RealtimeStatus,
  WatchedMarket,
  Venue,
  CreateVenueRequest,
  UpdateVenueRequest,
  Instrument,
  VenueInstrument,
  CreateInstrumentRequest,
  UpdateInstrumentRequest,
  CreateVenueInstrumentRequest,
  AssetLogo,
  RefreshLogosResponse,
} from '@/types/admin';

const AUTH_BASE = '/v1/auth';
const ADMIN_BASE = '/v1/admin';

export async function login(email: string, password: string): Promise<AuthResponse>;
export async function login(data: { email: string; password: string }): Promise<AuthResponse>;
export async function login(
  emailOrData: string | { email: string; password: string },
  password?: string,
): Promise<AuthResponse> {
  const payload =
    typeof emailOrData === 'string'
      ? { email: emailOrData, password: password ?? '' }
      : emailOrData;
  const res = await adminApiClientNoAuth<ApiResponse<AuthResponse>>(`${AUTH_BASE}/login`, {
    method: 'POST',
    body: JSON.stringify(payload),
    credentials: 'include',
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function getMe(): Promise<UserResponse> {
  const res = await adminApiClient<ApiResponse<UserResponse>>(`${AUTH_BASE}/me`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function refresh(): Promise<AuthResponse> {
  const res = await adminApiClientNoAuth<ApiResponse<AuthResponse>>(`${AUTH_BASE}/refresh`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function logout(): Promise<void> {
  await adminApiClient<ApiResponse<null>>(`${AUTH_BASE}/logout`, {
    method: 'POST',
    credentials: 'include',
  });
}

export async function getSettings(): Promise<AdminSettings> {
  const res = await adminApiClient<ApiResponse<AdminSettings>>(`${ADMIN_BASE}/settings`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateSettings(data: AdminSettings): Promise<AdminSettings> {
  const res = await adminApiClient<ApiResponse<AdminSettings>>(`${ADMIN_BASE}/settings`, {
    method: 'PATCH',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

// aliases
export const patchSettings = updateSettings;
export const getAdminSettings = getSettings;
export const updateAdminSettings = updateSettings;
export const patchAdminSettings = updateSettings;

export async function getHealth(): Promise<HealthResponse> {
  const candidates = ['/health', '/v1/health', '/api/health'];
  for (const path of candidates) {
    try {
      const res = await adminApiClient<unknown>(path, { auth: false });
      if (res && typeof res === 'object') return res as HealthResponse;
    } catch {
      // try next
    }
  }
  try {
    const res = await adminApiClient<ApiResponse<HealthResponse>>('/v1/health');
    if (res?.data) return res.data;
  } catch {
    // ignore
  }
  return { status: 'unknown' };
}

export async function getRealtimeStatus(): Promise<RealtimeStatus> {
  const res = await adminApiClient<ApiResponse<RealtimeStatus>>(`${ADMIN_BASE}/realtime/status`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

// ---- Watched markets ----
export async function listWatchedMarkets(): Promise<WatchedMarket[]> {
  const res = await adminApiClient<ApiResponse<WatchedMarket[]>>('/v1/admin/traders/markets');
  return res.data ?? [];
}

export async function createWatchedMarket(data: {
  venue?: string;
  market: string;
  enabled?: boolean;
  sort_order?: number;
}): Promise<void> {
  await adminApiClient<ApiResponse<null>>('/v1/admin/traders/markets', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateWatchedMarket(
  market: string,
  venue: string | undefined,
  data: { enabled?: boolean; sort_order?: number },
): Promise<void> {
  const qs = venue ? `?venue=${encodeURIComponent(venue)}` : '';
  await adminApiClient<ApiResponse<null>>(
    `/v1/admin/traders/markets/${encodeURIComponent(market)}${qs}`,
    {
      method: 'PATCH',
      body: JSON.stringify(data),
    },
  );
}

export async function deleteWatchedMarket(market: string, venue?: string): Promise<void> {
  const qs = venue ? `?venue=${encodeURIComponent(venue)}` : '';
  await adminApiClient<ApiResponse<null>>(
    `/v1/admin/traders/markets/${encodeURIComponent(market)}${qs}`,
    {
      method: 'DELETE',
    },
  );
}

// ---- Venues ----
export async function listVenues(): Promise<Venue[]> {
  const res = await adminApiClient<ApiResponse<Venue[]>>('/v1/venues');
  return res.data ?? [];
}

export async function getVenue(id: string): Promise<Venue> {
  const res = await adminApiClient<ApiResponse<Venue>>(`/v1/venues/${id}`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function createVenue(data: CreateVenueRequest): Promise<Venue> {
  const res = await adminApiClient<ApiResponse<Venue>>('/v1/venues', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateVenue(id: string, data: UpdateVenueRequest): Promise<Venue> {
  const res = await adminApiClient<ApiResponse<Venue>>(`/v1/venues/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function deleteVenue(id: string): Promise<void> {
  await adminApiClient<ApiResponse<null>>(`/v1/venues/${id}`, { method: 'DELETE' });
}

// ---- Instruments ----
export async function listInstruments(): Promise<Instrument[]> {
  const res = await adminApiClient<ApiResponse<Instrument[]>>('/v1/instruments');
  return res.data ?? [];
}

export async function createInstrument(data: CreateInstrumentRequest): Promise<Instrument> {
  const res = await adminApiClient<ApiResponse<Instrument>>('/v1/instruments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateInstrument(
  id: string,
  data: UpdateInstrumentRequest,
): Promise<Instrument> {
  const res = await adminApiClient<ApiResponse<Instrument>>(`/v1/instruments/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function deleteInstrument(id: string): Promise<void> {
  await adminApiClient<ApiResponse<null>>(`/v1/instruments/${id}`, { method: 'DELETE' });
}

export async function enableInstrumentTrading(id: string, enabled: boolean): Promise<void> {
  await adminApiClient<ApiResponse<null>>(`/v1/instruments/${id}/trading`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
}

// ---- Venue instruments ----
export async function createVenueInstrument(
  data: CreateVenueInstrumentRequest,
): Promise<VenueInstrument> {
  const res = await adminApiClient<ApiResponse<VenueInstrument>>('/v1/venue-instruments', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

// ---- Market subscribe (WebSocket) ----
export function subscribeMarket(
  venueId: string,
  instrumentId: string,
  channel: string,
): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const url = `${getAdminWsBase()}/v1/market/subscribe?venue_id=${encodeURIComponent(
      venueId,
    )}&instrument_id=${encodeURIComponent(instrumentId)}&channel=${encodeURIComponent(channel)}`;
    const ws = new WebSocket(url);
    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        resolve(msg?.data ?? msg);
      } catch {
        resolve({ raw: ev.data });
      }
      ws.close();
    };
    ws.onerror = () => {
      reject(new Error('WebSocket error'));
      ws.close();
    };
  });
}

function getAdminWsBase(): string {
  const httpBase =
    typeof window !== 'undefined' ? process.env.NEXT_PUBLIC_ADMIN_API_BASE_URL || '' : '';
  if (httpBase.startsWith('https://')) return httpBase.replace('https://', 'wss://');
  if (httpBase.startsWith('http://')) return httpBase.replace('http://', 'ws://');
  return httpBase;
}

// ---- Orderbook resync ----
export async function resyncOrderbook(data: {
  venue_id: string;
  instrument_id: string;
  depth: number;
}): Promise<{ status: string }> {
  const res = await adminApiClient<ApiResponse<{ status: string }>>('/v1/orderbook/resync', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  return res.data ?? { status: 'resync requested' };
}

// ---- Asset logos ----
export async function listAssetLogos(params?: {
  status?: string;
  limit?: number;
  offset?: number;
}): Promise<{ data: AssetLogo[]; meta?: { limit: number; offset: number; has_more: boolean } }> {
  const q = new URLSearchParams();
  if (params?.status) q.set('status', params.status);
  if (params?.limit) q.set('limit', String(params.limit));
  if (params?.offset) q.set('offset', String(params.offset));
  const qs = q.toString();
  const res = await adminApiClient<{
    success: boolean;
    data: AssetLogo[];
    meta?: { limit: number; offset: number; has_more: boolean };
  }>(`/v1/admin/assets/logos${qs ? '?' + qs : ''}`);
  return { data: res.data ?? [], meta: res.meta };
}

export async function refreshAssetLogos(data?: {
  asset_ids?: string[];
  all?: boolean;
}): Promise<RefreshLogosResponse> {
  const res = await adminApiClient<ApiResponse<RefreshLogosResponse>>(
    '/v1/admin/assets/logos/refresh',
    {
      method: 'POST',
      body: JSON.stringify(data ?? {}),
    },
  );
  return res.data ?? { enqueued: 0, skipped: 0 };
}

// ---- Strategies ----
import type {
  Strategy,
  StrategyDecision,
  CreateStrategyRequest,
  UpdateStrategyRequest,
  RiskPolicy,
  CreateRiskPolicyRequest,
  UpdateRiskPolicyRequest,
  PreTradeCheckRequest,
  PreTradeCheckResult,
  KillSwitch,
  Execution,
  ExecutionLeg,
  Fill,
  CreateExecutionRequest,
  ReconciliationRun,
  ReconciliationItem,
  CreateReconciliationRunRequest,
} from '@/types/admin';

export async function listStrategies(): Promise<Strategy[]> {
  const res = await adminApiClient<ApiResponse<Strategy[]>>('/v1/strategies');
  return res.data ?? [];
}
export const getStrategies = listStrategies;

export async function getStrategy(id: string): Promise<Strategy> {
  const res = await adminApiClient<ApiResponse<Strategy>>(`/v1/strategies/${id}`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function createStrategy(data: CreateStrategyRequest): Promise<Strategy> {
  const res = await adminApiClient<ApiResponse<Strategy>>('/v1/strategies', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateStrategy(id: string, data: UpdateStrategyRequest): Promise<Strategy> {
  const res = await adminApiClient<ApiResponse<Strategy>>(`/v1/strategies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function deleteStrategy(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/strategies/${id}`, { method: 'DELETE' });
}

export async function startStrategy(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/strategies/${id}/start`, { method: 'POST' });
}

export async function stopStrategy(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/strategies/${id}/stop`, { method: 'POST' });
}

export async function listStrategyDecisions(id: string, limit = 50): Promise<StrategyDecision[]> {
  const res = await adminApiClient<ApiResponse<StrategyDecision[]>>(
    `/v1/strategies/${id}/decisions?limit=${limit}`,
  );
  return res.data ?? [];
}

// ---- Risk policies ----
export async function listRiskPolicies(): Promise<RiskPolicy[]> {
  const res = await adminApiClient<ApiResponse<RiskPolicy[]>>('/v1/risk/policies');
  return res.data ?? [];
}

export async function getRiskPolicy(id: string): Promise<RiskPolicy> {
  const res = await adminApiClient<ApiResponse<RiskPolicy>>(`/v1/risk/policies/${id}`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function createRiskPolicy(data: CreateRiskPolicyRequest): Promise<RiskPolicy> {
  const res = await adminApiClient<ApiResponse<RiskPolicy>>('/v1/risk/policies', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function updateRiskPolicy(
  id: string,
  data: UpdateRiskPolicyRequest,
): Promise<RiskPolicy> {
  const res = await adminApiClient<ApiResponse<RiskPolicy>>(`/v1/risk/policies/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function deleteRiskPolicy(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/risk/policies/${id}`, { method: 'DELETE' });
}

export async function enableKillSwitch(reason?: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>('/v1/risk/kill-switch/enable', {
    method: 'POST',
    body: JSON.stringify({ reason: reason ?? '' }),
  });
}

export async function disableKillSwitch(): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>('/v1/risk/kill-switch/disable', { method: 'POST' });
}

export async function getKillSwitch(): Promise<KillSwitch> {
  const res = await adminApiClient<ApiResponse<KillSwitch>>('/v1/risk/kill-switch');
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function listKillSwitch(): Promise<KillSwitch> {
  return getKillSwitch();
}

export async function preTradeCheck(data: PreTradeCheckRequest): Promise<PreTradeCheckResult> {
  const res = await adminApiClient<ApiResponse<PreTradeCheckResult>>('/v1/risk/pre-trade-check', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

// ---- Executions ----
export async function listExecutions(): Promise<Execution[]> {
  const res = await adminApiClient<ApiResponse<Execution[]>>('/v1/executions');
  return res.data ?? [];
}

export async function getExecution(id: string): Promise<Execution> {
  const res = await adminApiClient<ApiResponse<Execution>>(`/v1/executions/${id}`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function createExecution(data: CreateExecutionRequest): Promise<Execution> {
  const res = await adminApiClient<ApiResponse<Execution>>('/v1/executions', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function submitExecution(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/executions/${id}/submit`, { method: 'POST' });
}

export async function cancelExecution(id: string): Promise<void> {
  await adminApiClient<ApiResponse<unknown>>(`/v1/executions/${id}/cancel`, { method: 'POST' });
}

export async function listExecutionLegs(id: string): Promise<ExecutionLeg[]> {
  const res = await adminApiClient<ApiResponse<ExecutionLeg[]>>(`/v1/executions/${id}/legs`);
  return res.data ?? [];
}

export async function listExecutionFills(id: string): Promise<Fill[]> {
  const res = await adminApiClient<ApiResponse<Fill[]>>(`/v1/executions/${id}/fills`);
  return res.data ?? [];
}

// aliases
export const getExecutions = listExecutions;
export const getExecutionLegs = listExecutionLegs;
export const getExecutionFills = listExecutionFills;

// ---- Reconciliation ----
export async function listReconciliationRuns(): Promise<ReconciliationRun[]> {
  const res = await adminApiClient<ApiResponse<ReconciliationRun[]>>('/v1/reconciliation/runs');
  return res.data ?? [];
}
export const listReconciliationRunsAlias = listReconciliationRuns;
export const getReconciliationRuns = listReconciliationRuns;

export async function getReconciliationRun(id: string): Promise<ReconciliationRun> {
  const res = await adminApiClient<ApiResponse<ReconciliationRun>>(`/v1/reconciliation/runs/${id}`);
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function createReconciliationRun(
  data: CreateReconciliationRunRequest,
): Promise<ReconciliationRun> {
  const res = await adminApiClient<ApiResponse<ReconciliationRun>>('/v1/reconciliation/runs', {
    method: 'POST',
    body: JSON.stringify(data),
  });
  if (!res.data) throw new Error('No data returned');
  return res.data;
}

export async function listReconciliationItems(id: string): Promise<ReconciliationItem[]> {
  const res = await adminApiClient<ApiResponse<ReconciliationItem[]>>(
    `/v1/reconciliation/runs/${id}/items`,
  );
  return res.data ?? [];
}

// ---- Phase 3 aliases (compatibility) ----
export const listStrategyDecisionsAlias = listStrategyDecisions;
export const getStrategyDecisions = listStrategyDecisions;

export const listPolicies = listRiskPolicies;
export const createPolicy = createRiskPolicy;
export const updatePolicy = updateRiskPolicy;
export const deletePolicy = deleteRiskPolicy;
export const getKillSwitchState = getKillSwitch;
export const killSwitchEnable = enableKillSwitch;
export const killSwitchDisable = disableKillSwitch;
export const listExecutionsAlias = listExecutions;
export const getExecutionDetail = getExecution;
export const listReconciliationRunsAlias2 = listReconciliationRuns;
export const startReconciliation = createReconciliationRun;
export const runReconciliation = createReconciliationRun;
