export type MaintenanceLocale = 'vi' | 'en';
export type MaintenanceEnv = Record<string, string | undefined>;

export interface MaintenanceDecision {
  enabled: boolean;
  message: string;
}

export interface MaintenanceFeaturesData {
  maintenance_mode?: unknown;
  maintenance_message?: unknown;
}

export interface MaintenanceCheckRuntime {
  fetchImpl?: typeof fetch;
  now?: () => number;
  env?: MaintenanceEnv;
  origin?: string;
  timeoutMs?: number;
}

export const MAINTENANCE_OFF_TTL_MS = 10_000;
export const MAINTENANCE_ON_TTL_MS = 5_000;
export const MAINTENANCE_FETCH_TIMEOUT_MS = 2_000;

const MAINTENANCE_GLOBAL_KEY = Symbol.for('fe_arbitrage.maintenance_gate_state');

interface MaintenanceGateState {
  cached: MaintenanceDecision | null;
  expiresAt: number;
  inFlight: Promise<MaintenanceDecision> | null;
  lastKnown: MaintenanceDecision;
}

function createState(): MaintenanceGateState {
  return {
    cached: null,
    expiresAt: 0,
    inFlight: null,
    lastKnown: { enabled: false, message: '' },
  };
}

function getState(): MaintenanceGateState {
  const scope = globalThis as unknown as Record<symbol, MaintenanceGateState | undefined>;
  const existing = scope[MAINTENANCE_GLOBAL_KEY];
  if (existing) return existing;
  const created = createState();
  scope[MAINTENANCE_GLOBAL_KEY] = created;
  return created;
}

export function resetMaintenanceState(): void {
  const scope = globalThis as unknown as Record<symbol, MaintenanceGateState | undefined>;
  scope[MAINTENANCE_GLOBAL_KEY] = createState();
}

export function resolveBackendBase(env: MaintenanceEnv = process.env, origin?: string): string {
  const explicit = env.BACKEND_URL?.trim() || env.API_INTERNAL_URL?.trim();
  if (explicit) return explicit.replace(/\/+$/, '');
  const cleanOrigin = (origin ?? '').trim().replace(/\/+$/, '');
  return `${cleanOrigin}/api`;
}

export function encodeMaintenanceMessage(message: string): string {
  const trimmed = message.trim();
  if (!trimmed) return '';
  const bytes = new TextEncoder().encode(trimmed);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeMaintenanceMessage(value: string | null | undefined): string {
  if (!value) return '';
  try {
    const normalized = value.trim().replace(/-/g, '+').replace(/_/g, '/');
    if (!normalized) return '';
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return decoded.trim() ? decoded : '';
  } catch {
    return '';
  }
}

export function isMaintenanceBypass(pathname: string): boolean {
  const path = pathname || '/';
  if (/^\/maintenance\/?$/.test(path)) return true;
  if (/^\/(vi|en)\/maintenance\/?$/.test(path)) return true;
  if (/^\/admin(?:\/|$)/.test(path)) return true;
  if (/^\/(vi|en)\/admin(?:\/|$)/.test(path)) return true;
  return false;
}

export function resolveMaintenanceLocale(
  pathname: string,
  cookieValue?: string | null,
): MaintenanceLocale {
  const first = (pathname || '/').split('/').filter(Boolean)[0];
  if (first === 'vi' || first === 'en') return first;
  if (cookieValue === 'vi' || cookieValue === 'en') return cookieValue;
  return 'vi';
}

export interface EvaluateMaintenanceInput {
  featuresOk: boolean;
  featuresData: MaintenanceFeaturesData | null;
  healthOk: boolean;
  nodeEnv?: string;
  lastKnown?: MaintenanceDecision;
}

export interface EvaluationResult {
  decision: MaintenanceDecision;
  lastKnown: MaintenanceDecision;
  bothOk: boolean;
}

export function evaluateMaintenance(input: EvaluateMaintenanceInput): EvaluationResult {
  const lastKnown = input.lastKnown ?? { enabled: false, message: '' };
  const data = input.featuresData ?? {};
  const flagOn = input.featuresOk && data.maintenance_mode === true;
  const rawMessage = typeof data.maintenance_message === 'string' ? data.maintenance_message : '';
  const featuresDecision: MaintenanceDecision = {
    enabled: flagOn,
    message: flagOn ? rawMessage : '',
  };
  const isProduction = input.nodeEnv === 'production';

  if (flagOn) {
    return {
      decision: featuresDecision,
      lastKnown: featuresDecision,
      bothOk: input.healthOk,
    };
  }

  if (!input.healthOk) {
    if (isProduction) {
      return {
        decision: {
          enabled: true,
          message: lastKnown.enabled ? lastKnown.message : '',
        },
        lastKnown: input.featuresOk ? featuresDecision : lastKnown,
        bothOk: false,
      };
    }
    return {
      decision: { enabled: false, message: '' },
      lastKnown: input.featuresOk ? featuresDecision : lastKnown,
      bothOk: false,
    };
  }

  if (!input.featuresOk) {
    return {
      decision: { enabled: lastKnown.enabled, message: lastKnown.message },
      lastKnown,
      bothOk: false,
    };
  }

  return {
    decision: { enabled: false, message: '' },
    lastKnown: featuresDecision,
    bothOk: true,
  };
}

async function fetchFeatures(
  fetchImpl: typeof fetch,
  base: string,
  timeoutMs: number,
): Promise<{ ok: boolean; data: MaintenanceFeaturesData | null }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${base}/v1/public/features`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!res || typeof res.ok !== 'boolean' || !res.ok) {
      return { ok: false, data: null };
    }
    const body = (await res.json()) as { data?: unknown } | null;
    const raw = body && typeof body === 'object' ? body.data : null;
    const data = raw && typeof raw === 'object' ? (raw as MaintenanceFeaturesData) : null;
    return { ok: true, data };
  } catch {
    return { ok: false, data: null };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchHealth(
  fetchImpl: typeof fetch,
  base: string,
  timeoutMs: number,
): Promise<boolean> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(`${base}/health`, {
      method: 'GET',
      cache: 'no-store',
      signal: controller.signal,
    });
    return Boolean(res && typeof res.ok === 'boolean' && res.ok);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function performCheck(runtime: MaintenanceCheckRuntime): Promise<{
  decision: MaintenanceDecision;
  bothOk: boolean;
}> {
  const env = runtime.env ?? process.env;
  const fetchImpl = runtime.fetchImpl ?? fetch;
  const base = resolveBackendBase(env, runtime.origin);
  const timeoutMs = runtime.timeoutMs ?? MAINTENANCE_FETCH_TIMEOUT_MS;
  const state = getState();

  const [features, healthOk] = await Promise.all([
    fetchFeatures(fetchImpl, base, timeoutMs),
    fetchHealth(fetchImpl, base, timeoutMs),
  ]);

  const result = evaluateMaintenance({
    featuresOk: features.ok,
    featuresData: features.data,
    healthOk,
    nodeEnv: env.NODE_ENV ?? process.env.NODE_ENV,
    lastKnown: state.lastKnown,
  });

  state.lastKnown = result.lastKnown;
  return { decision: result.decision, bothOk: result.bothOk };
}

export async function checkMaintenance(
  runtime: MaintenanceCheckRuntime = {},
): Promise<MaintenanceDecision> {
  const state = getState();
  const now = runtime.now ?? Date.now;

  if (state.cached && now() < state.expiresAt) {
    return state.cached;
  }
  if (state.inFlight) {
    return state.inFlight;
  }

  const inFlight = performCheck(runtime)
    .then(({ decision, bothOk }) => {
      const ttl = !decision.enabled && bothOk ? MAINTENANCE_OFF_TTL_MS : MAINTENANCE_ON_TTL_MS;
      state.cached = decision;
      state.expiresAt = now() + ttl;
      state.inFlight = null;
      return decision;
    })
    .catch(() => {
      state.inFlight = null;
      return { enabled: false, message: '' };
    });

  state.inFlight = inFlight;
  return inFlight;
}
