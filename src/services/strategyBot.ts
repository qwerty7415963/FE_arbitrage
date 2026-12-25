import { apiClient } from '@/infrastructure/api-client';
import type { ApiResponse } from '@/types/api';
import type {
  ArtifactMeta,
  BacktestRequest,
  BacktestResult,
  CreateStrategyInput,
  SessionDetail,
  StartSessionInput,
  StrategyDetail,
  StrategyListParams,
  StrategyListResult,
  StrategySummary,
  UpdateStrategyInput,
} from '@/types/strategy-bot';

const BASE = '/api/v1/bot';

function unwrap<T>(body: ApiResponse<T> | T): T {
  if (body && typeof body === 'object' && 'data' in (body as Record<string, unknown>)) {
    const data = (body as ApiResponse<T>).data;
    if (data !== undefined) return data;
  }
  return body as T;
}

function envelopeMeta<T>(body: ApiResponse<T> | T) {
  if (body && typeof body === 'object' && 'meta' in (body as Record<string, unknown>)) {
    return (body as ApiResponse<T>).meta;
  }
  return undefined;
}

function enc(id: string): string {
  return encodeURIComponent(id);
}

function listQuery(params: StrategyListParams = {}): string {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.page_size !== undefined) sp.set('page_size', String(params.page_size));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function listStrategies(params: StrategyListParams = {}): Promise<StrategyListResult> {
  const res = await apiClient<ApiResponse<StrategySummary[]>>(
    `${BASE}/strategies${listQuery(params)}`,
  );
  const data = unwrap(res);
  return {
    items: Array.isArray(data) ? data : [],
    meta: envelopeMeta(res),
  };
}

export async function createStrategy(input: CreateStrategyInput): Promise<StrategyDetail> {
  const res = await apiClient<ApiResponse<StrategyDetail>>(`${BASE}/strategies`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return unwrap(res);
}

export async function getStrategy(id: string): Promise<StrategyDetail> {
  const res = await apiClient<ApiResponse<StrategyDetail>>(`${BASE}/strategies/${enc(id)}`);
  return unwrap(res);
}

export async function updateStrategy(
  id: string,
  input: UpdateStrategyInput,
): Promise<StrategyDetail> {
  const res = await apiClient<ApiResponse<StrategyDetail>>(`${BASE}/strategies/${enc(id)}`, {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return unwrap(res);
}

export async function deleteStrategy(id: string): Promise<{ message?: string }> {
  const res = await apiClient<ApiResponse<{ message?: string }>>(`${BASE}/strategies/${enc(id)}`, {
    method: 'DELETE',
  });
  const data = unwrap(res);
  return data && typeof data === 'object' ? data : {};
}

export async function compileStrategy(id: string): Promise<ArtifactMeta> {
  const res = await apiClient<ApiResponse<ArtifactMeta>>(`${BASE}/strategies/${enc(id)}/compile`, {
    method: 'POST',
  });
  return unwrap(res);
}

export async function runBacktest(id: string, input: BacktestRequest): Promise<BacktestResult> {
  const res = await apiClient<ApiResponse<BacktestResult>>(
    `${BASE}/strategies/${enc(id)}/backtest`,
    { method: 'POST', body: JSON.stringify(input) },
  );
  return unwrap(res);
}

export async function getBacktest(runId: string): Promise<BacktestResult> {
  const res = await apiClient<ApiResponse<BacktestResult>>(`${BASE}/backtests/${enc(runId)}`);
  return unwrap(res);
}

export async function startSession(id: string, input: StartSessionInput): Promise<SessionDetail> {
  const res = await apiClient<ApiResponse<SessionDetail>>(`${BASE}/strategies/${enc(id)}/start`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return unwrap(res);
}

export async function stopSession(id: string): Promise<SessionDetail> {
  const res = await apiClient<ApiResponse<SessionDetail>>(`${BASE}/strategies/${enc(id)}/stop`, {
    method: 'POST',
  });
  return unwrap(res);
}

export async function getSession(sessionId: string): Promise<SessionDetail> {
  const res = await apiClient<ApiResponse<SessionDetail>>(`${BASE}/sessions/${enc(sessionId)}`);
  return unwrap(res);
}
