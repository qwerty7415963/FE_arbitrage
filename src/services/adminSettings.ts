import { adminApiClient, adminApiClientNoAuth } from '@/infrastructure/admin-api-client';
import type { ApiResponse } from '@/types/api';
import type { AuthResponse, UserResponse } from '@/types/auth';
import type { AdminSettings, HealthResponse, RealtimeStatus } from '@/types/admin';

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

export async function updateSettings(data: Partial<AdminSettings>): Promise<AdminSettings> {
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
