import { apiClient } from '@/infrastructure/api-client';
import type { ApiResponse } from '@/types/api';
import type {
  CopyConfig,
  CopyListParams,
  CopySignal,
  CopySignalListParams,
  CreateCopyConfigInput,
  CreatePaperAccountInput,
  AccountRisk,
  AccountEpochSummary,
  ResetCopyAccountInput,
  UpdateAccountRiskInput,
  PaperAccountDetail,
  PaperAccountSummary,
  PaperFill,
  PaperPosition,
  UpdateCopyConfigInput,
  UpdatePaperAccountInput,
} from '@/types/copy-trade';

const BASE = '/api/v1/copy';

/** Accept both the plain contract envelope and the `{ success, data }` wrapper. */
function unwrap<T>(body: ApiResponse<T> | T): T {
  if (body && typeof body === 'object' && 'data' in (body as Record<string, unknown>)) {
    const data = (body as ApiResponse<T>).data;
    if (data !== undefined) return data;
  }
  return body as T;
}

function paginationParams(params: CopyListParams = {}): string {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.page_size !== undefined) sp.set('page_size', String(params.page_size));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

function jsonBody(body: unknown): RequestInit {
  return { method: 'POST', body: JSON.stringify(body) };
}

function patchBody(body: unknown): RequestInit {
  return { method: 'PATCH', body: JSON.stringify(body) };
}

export async function listCopyAccounts(
  params: CopyListParams = {},
): Promise<PaperAccountSummary[]> {
  const res = await apiClient<ApiResponse<{ accounts: PaperAccountSummary[] }>>(
    `${BASE}/accounts${paginationParams(params)}`,
  );
  return unwrap(res).accounts ?? [];
}

export async function createCopyAccount(
  input: CreatePaperAccountInput,
): Promise<PaperAccountSummary> {
  const res = await apiClient<ApiResponse<PaperAccountSummary>>(
    `${BASE}/accounts`,
    jsonBody(input),
  );
  return unwrap(res);
}

export async function getCopyAccount(id: string): Promise<PaperAccountDetail> {
  const res = await apiClient<ApiResponse<PaperAccountDetail>>(
    `${BASE}/accounts/${encodeURIComponent(id)}`,
  );
  return unwrap(res);
}

export async function updateCopyAccount(
  id: string,
  patch: UpdatePaperAccountInput,
): Promise<PaperAccountSummary> {
  const res = await apiClient<ApiResponse<PaperAccountSummary>>(
    `${BASE}/accounts/${encodeURIComponent(id)}`,
    patchBody(patch),
  );
  return unwrap(res);
}

export async function resetCopyAccount(
  id: string,
  input: ResetCopyAccountInput = {},
): Promise<PaperAccountSummary> {
  const res = await apiClient<ApiResponse<PaperAccountSummary>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/reset`,
    { method: 'POST', body: JSON.stringify(input) },
  );
  return unwrap(res);
}

export async function getCopyAccountHistory(id: string): Promise<AccountEpochSummary[]> {
  const res = await apiClient<ApiResponse<{ epochs: AccountEpochSummary[] }>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/history`,
  );
  return unwrap(res).epochs ?? [];
}

export async function getCopyAccountRisk(id: string): Promise<AccountRisk> {
  const res = await apiClient<ApiResponse<AccountRisk>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/risk`,
  );
  return unwrap(res);
}

export async function updateCopyAccountRisk(
  id: string,
  patch: UpdateAccountRiskInput,
): Promise<AccountRisk> {
  const res = await apiClient<ApiResponse<AccountRisk>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/risk`,
    patchBody(patch),
  );
  return unwrap(res);
}

export async function closeCopyPosition(
  accountId: string,
  positionId: string,
  size?: number,
): Promise<PaperPosition> {
  const res = await apiClient<ApiResponse<PaperPosition>>(
    `${BASE}/accounts/${encodeURIComponent(accountId)}/positions/${encodeURIComponent(positionId)}/close`,
    { method: 'POST', body: JSON.stringify(size !== undefined ? { size } : {}) },
  );
  return unwrap(res);
}

export async function listCopyPositions(id: string): Promise<PaperPosition[]> {
  const res = await apiClient<ApiResponse<{ positions: PaperPosition[] }>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/positions`,
  );
  return unwrap(res).positions ?? [];
}

export async function listCopyFills(id: string, params: CopyListParams = {}): Promise<PaperFill[]> {
  const res = await apiClient<ApiResponse<{ fills: PaperFill[] }>>(
    `${BASE}/accounts/${encodeURIComponent(id)}/fills${paginationParams(params)}`,
  );
  return unwrap(res).fills ?? [];
}

export async function listCopyConfigs(): Promise<CopyConfig[]> {
  const res = await apiClient<ApiResponse<{ configs: CopyConfig[] }>>(`${BASE}/configs`);
  return unwrap(res).configs ?? [];
}

export async function createCopyConfig(input: CreateCopyConfigInput): Promise<CopyConfig> {
  const res = await apiClient<ApiResponse<CopyConfig>>(`${BASE}/configs`, jsonBody(input));
  return unwrap(res);
}

export async function updateCopyConfig(
  id: string,
  patch: UpdateCopyConfigInput,
): Promise<CopyConfig> {
  const res = await apiClient<ApiResponse<CopyConfig>>(
    `${BASE}/configs/${encodeURIComponent(id)}`,
    patchBody(patch),
  );
  return unwrap(res);
}

export async function deleteCopyConfig(id: string): Promise<{ removed: boolean }> {
  const res = await apiClient<ApiResponse<{ removed: boolean }>>(
    `${BASE}/configs/${encodeURIComponent(id)}`,
    { method: 'DELETE' },
  );
  return unwrap(res);
}

export async function listCopyConfigSignals(
  id: string,
  params: CopySignalListParams = {},
): Promise<CopySignal[]> {
  const sp = new URLSearchParams();
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.page_size !== undefined) sp.set('page_size', String(params.page_size));
  if (params.status) sp.set('status', params.status);
  const qs = sp.toString();
  const res = await apiClient<ApiResponse<{ signals: CopySignal[] }>>(
    `${BASE}/configs/${encodeURIComponent(id)}/signals${qs ? `?${qs}` : ''}`,
  );
  return unwrap(res).signals ?? [];
}

export async function listCopySignals(params: CopySignalListParams = {}): Promise<CopySignal[]> {
  const sp = new URLSearchParams();
  if (params.account_id) sp.set('account_id', params.account_id);
  if (params.status) sp.set('status', params.status);
  if (params.page !== undefined) sp.set('page', String(params.page));
  if (params.page_size !== undefined) sp.set('page_size', String(params.page_size));
  const qs = sp.toString();
  const res = await apiClient<ApiResponse<{ signals: CopySignal[] }>>(
    `${BASE}/signals${qs ? `?${qs}` : ''}`,
  );
  return unwrap(res).signals ?? [];
}

export async function executeCopySignal(id: string): Promise<CopySignal> {
  return signalAction(id, 'execute');
}

export async function approveCopySignal(id: string): Promise<CopySignal> {
  return signalAction(id, 'approve');
}

export async function rejectCopySignal(id: string): Promise<CopySignal> {
  return signalAction(id, 'reject');
}

async function signalAction(
  id: string,
  action: 'execute' | 'approve' | 'reject',
): Promise<CopySignal> {
  const res = await apiClient<ApiResponse<CopySignal>>(
    `${BASE}/signals/${encodeURIComponent(id)}/${action}`,
    { method: 'POST' },
  );
  return unwrap(res);
}
