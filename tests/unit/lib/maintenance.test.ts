import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  checkMaintenance,
  decodeMaintenanceMessage,
  encodeMaintenanceMessage,
  isMaintenanceBypass,
  MAINTENANCE_OFF_TTL_MS,
  MAINTENANCE_ON_TTL_MS,
  resetMaintenanceState,
  resolveBackendBase,
  resolveMaintenanceLocale,
  type MaintenanceEnv,
} from '@/lib/maintenance';

function readFixture(name: string): unknown {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), 'tests/fixtures/maintenance-mode', name), 'utf8'),
  );
}

const featuresDefault = readFixture('features-default.json') as {
  success: boolean;
  data: { copy_trade_enabled: boolean; maintenance_mode: boolean; maintenance_message: string };
};
const featuresOn = readFixture('features-maintenance-on.json') as typeof featuresDefault;
const adminSettings = readFixture('admin-settings.json') as {
  success: boolean;
  data: Record<string, unknown>;
};
const healthUnhealthy = readFixture('health-unhealthy.json') as {
  success: boolean;
  error: { code: string };
};

function jsonResult(body: unknown, status = 200): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function emptyResult(status: number): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({}),
  } as unknown as Response;
}

interface FetchPlan {
  features?: () => Promise<Response>;
  health?: () => Promise<Response>;
}

function makeFetch(plan: FetchPlan) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.endsWith('/health')) {
      if (!plan.health) throw new Error('health not configured');
      return plan.health();
    }
    if (url.endsWith('/v1/public/features')) {
      if (!plan.features) throw new Error('features not configured');
      return plan.features();
    }
    throw new Error(`unexpected url ${url}`);
  });
}

const PROD_ENV: MaintenanceEnv = { NODE_ENV: 'production', BACKEND_URL: 'http://be.local' };
const DEV_ENV: MaintenanceEnv = { NODE_ENV: 'development', BACKEND_URL: 'http://be.local' };
const ORIGIN = 'http://fe.local';

describe('maintenance fixtures conformance', () => {
  it('features-default has boolean maintenance_mode and string maintenance_message', () => {
    expect(featuresDefault.success).toBe(true);
    expect(typeof featuresDefault.data.copy_trade_enabled).toBe('boolean');
    expect(typeof featuresDefault.data.maintenance_mode).toBe('boolean');
    expect(typeof featuresDefault.data.maintenance_message).toBe('string');
    expect(featuresDefault.data.maintenance_mode).toBe(false);
  });

  it('features-maintenance-on has flag true and a message string', () => {
    expect(featuresOn.data.maintenance_mode).toBe(true);
    expect(typeof featuresOn.data.maintenance_message).toBe('string');
    expect(featuresOn.data.maintenance_message.length).toBeGreaterThan(0);
  });

  it('admin-settings includes both maintenance fields', () => {
    expect(typeof adminSettings.data.maintenance_mode).toBe('boolean');
    expect(typeof adminSettings.data.maintenance_message).toBe('string');
  });

  it('health-unhealthy fixture is a 503-style error body', () => {
    expect(healthUnhealthy.success).toBe(false);
    expect(typeof healthUnhealthy.error.code).toBe('string');
  });
});

describe('maintenance gate decision matrix', () => {
  beforeEach(() => {
    resetMaintenanceState();
  });

  it('flag ON turns maintenance on with the custom message', async () => {
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresOn),
      health: async () => jsonResult({ status: 'ok' }),
    });
    const decision = await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN });
    expect(decision).toEqual({
      enabled: true,
      message: featuresOn.data.maintenance_message,
    });
    const urls = fetchImpl.mock.calls.map(([input]) => String(input));
    expect(urls).toContain('http://be.local/v1/public/features');
    expect(urls).toContain('http://be.local/health');
  });

  it('both OK and flag OFF keeps maintenance off', async () => {
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresDefault),
      health: async () => jsonResult({ status: 'ok' }),
    });
    const decision = await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: false, message: '' });
  });

  it('health failure enters maintenance in production', async () => {
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresDefault),
      health: async () => jsonResult(healthUnhealthy, 503),
    });
    const decision = await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: true, message: '' });
  });

  it('health failure stays fail-open in development', async () => {
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresDefault),
      health: async () => jsonResult(healthUnhealthy, 503),
    });
    const decision = await checkMaintenance({ fetchImpl, env: DEV_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: false, message: '' });
  });

  it('flag ON still triggers in development even when health fails', async () => {
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresOn),
      health: async () => jsonResult(healthUnhealthy, 503),
    });
    const decision = await checkMaintenance({ fetchImpl, env: DEV_ENV, origin: ORIGIN });
    expect(decision.enabled).toBe(true);
    expect(decision.message).toBe(featuresOn.data.maintenance_message);
  });

  it('features failure with healthy backend uses last-known, defaulting off', async () => {
    const fetchImpl = makeFetch({
      features: async () => {
        throw new Error('features down');
      },
      health: async () => jsonResult({ status: 'ok' }),
    });
    const decision = await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: false, message: '' });
  });

  it('features failure with healthy backend reuses last-known ON decision', async () => {
    let now = 1_000;
    let failFeatures = false;
    const fetchImpl = makeFetch({
      features: async () => {
        if (failFeatures) throw new Error('features down');
        return jsonResult(featuresOn);
      },
      health: async () => jsonResult({ status: 'ok' }),
    });
    const first = await checkMaintenance({
      fetchImpl,
      env: PROD_ENV,
      origin: ORIGIN,
      now: () => now,
    });
    expect(first.enabled).toBe(true);
    now += MAINTENANCE_ON_TTL_MS + 1;
    failFeatures = true;
    const second = await checkMaintenance({
      fetchImpl,
      env: PROD_ENV,
      origin: ORIGIN,
      now: () => now,
    });
    expect(second).toEqual({ enabled: true, message: featuresOn.data.maintenance_message });
  });

  it('production health failure with both calls failing reuses last-known message', async () => {
    let now = 1_000;
    let failAll = false;
    const fetchImpl = makeFetch({
      features: async () => {
        if (failAll) throw new Error('features down');
        return jsonResult(featuresOn);
      },
      health: async () => {
        if (failAll) throw new Error('health down');
        return jsonResult({ status: 'ok' });
      },
    });
    await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN, now: () => now });
    now += MAINTENANCE_OFF_TTL_MS + 1;
    failAll = true;
    const decision = await checkMaintenance({
      fetchImpl,
      env: PROD_ENV,
      origin: ORIGIN,
      now: () => now,
    });
    expect(decision).toEqual({ enabled: true, message: featuresOn.data.maintenance_message });
  });

  it('both calls failing in development fails open with defaults', async () => {
    const fetchImpl = makeFetch({
      features: async () => {
        throw new Error('features down');
      },
      health: async () => {
        throw new Error('health down');
      },
    });
    const decision = await checkMaintenance({ fetchImpl, env: DEV_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: false, message: '' });
  });

  it('non-2xx features response is treated as a features failure', async () => {
    const fetchImpl = makeFetch({
      features: async () => emptyResult(500),
      health: async () => jsonResult({ status: 'ok' }),
    });
    const decision = await checkMaintenance({ fetchImpl, env: PROD_ENV, origin: ORIGIN });
    expect(decision).toEqual({ enabled: false, message: '' });
  });
});

describe('maintenance cache TTL and single-flight', () => {
  beforeEach(() => {
    resetMaintenanceState();
  });

  it('caches OFF decisions when both calls succeed for 10s', async () => {
    let now = 0;
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresDefault),
      health: async () => jsonResult({ status: 'ok' }),
    });
    const runtime = { fetchImpl, env: PROD_ENV, origin: ORIGIN, now: () => now };
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_OFF_TTL_MS - 1;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_OFF_TTL_MS;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it('caches ON decisions for 5s', async () => {
    let now = 0;
    const fetchImpl = makeFetch({
      features: async () => jsonResult(featuresOn),
      health: async () => jsonResult({ status: 'ok' }),
    });
    const runtime = { fetchImpl, env: PROD_ENV, origin: ORIGIN, now: () => now };
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_ON_TTL_MS - 1;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_ON_TTL_MS;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it('caches failed-call decisions for 5s', async () => {
    let now = 0;
    const fetchImpl = makeFetch({
      features: async () => {
        throw new Error('features down');
      },
      health: async () => jsonResult({ status: 'ok' }),
    });
    const runtime = { fetchImpl, env: PROD_ENV, origin: ORIGIN, now: () => now };
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_ON_TTL_MS - 1;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(2);

    now = MAINTENANCE_ON_TTL_MS;
    await checkMaintenance(runtime);
    expect(fetchImpl).toHaveBeenCalledTimes(4);
  });

  it('shares one in-flight check between concurrent requests', async () => {
    let resolveFeatures: ((res: Response) => void) | null = null;
    let resolveHealth: ((res: Response) => void) | null = null;
    const fetchImpl = vi.fn((input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/health')) {
        return new Promise<Response>((res) => {
          resolveHealth = res;
        });
      }
      return new Promise<Response>((res) => {
        resolveFeatures = res;
      });
    }) as unknown as typeof fetch;

    const runtime = { fetchImpl, env: PROD_ENV, origin: ORIGIN, now: () => 0 };
    const first = checkMaintenance(runtime);
    const second = checkMaintenance(runtime);

    expect(fetchImpl).toHaveBeenCalledTimes(2);
    resolveFeatures!(jsonResult(featuresDefault));
    resolveHealth!(jsonResult({ status: 'ok' }));
    const [a, b] = await Promise.all([first, second]);
    expect(a).toEqual({ enabled: false, message: '' });
    expect(b).toEqual(a);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});

describe('backend base resolution', () => {
  it('prefers BACKEND_URL', () => {
    expect(
      resolveBackendBase(
        { BACKEND_URL: 'http://backend:8080/', API_INTERNAL_URL: 'http://internal:8080' },
        'http://fe.local',
      ),
    ).toBe('http://backend:8080');
  });

  it('falls back to API_INTERNAL_URL', () => {
    expect(
      resolveBackendBase({ API_INTERNAL_URL: 'http://internal:8080/' }, 'http://fe.local'),
    ).toBe('http://internal:8080');
  });

  it('falls back to same-origin /api using the request origin', () => {
    expect(resolveBackendBase({}, 'http://fe.local')).toBe('http://fe.local/api');
  });
});

describe('maintenance message encoding', () => {
  it('round-trips UTF-8 messages preserving line breaks', () => {
    const message = 'Hệ thống đang nâng cấp.\nDự kiến trở lại lúc 15:00. 🚀';
    const encoded = encodeMaintenanceMessage(message);
    expect(encoded).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(decodeMaintenanceMessage(encoded)).toBe(message);
  });

  it('trims whitespace before encoding and returns empty for blank input', () => {
    expect(encodeMaintenanceMessage('  hello  ')).toBe(encodeMaintenanceMessage('hello'));
    expect(encodeMaintenanceMessage('   ')).toBe('');
    expect(encodeMaintenanceMessage('')).toBe('');
  });

  it('decodes missing, blank, or invalid values to empty string', () => {
    expect(decodeMaintenanceMessage(null)).toBe('');
    expect(decodeMaintenanceMessage(undefined)).toBe('');
    expect(decodeMaintenanceMessage('')).toBe('');
    expect(decodeMaintenanceMessage('!!!not-base64!!!')).toBe('');
    expect(decodeMaintenanceMessage(btoa('   '))).toBe('');
    expect(decodeMaintenanceMessage(btoa('\xff\xfe'))).toBe('');
  });
});

describe('maintenance bypass and locale resolution', () => {
  it('bypasses maintenance and admin routes only', () => {
    for (const path of [
      '/maintenance',
      '/maintenance/',
      '/vi/maintenance',
      '/en/maintenance/',
      '/admin',
      '/admin/config',
      '/vi/admin',
      '/en/admin/login',
    ]) {
      expect(isMaintenanceBypass(path), path).toBe(true);
    }
    for (const path of [
      '/',
      '/vi',
      '/vi/traders',
      '/en/copy-trade',
      '/administrator',
      '/vi/administrator',
      '/maintenance-extra',
    ]) {
      expect(isMaintenanceBypass(path), path).toBe(false);
    }
  });

  it('resolves locale from path, then NEXT_LOCALE cookie, then vi', () => {
    expect(resolveMaintenanceLocale('/en/traders')).toBe('en');
    expect(resolveMaintenanceLocale('/vi/traders')).toBe('vi');
    expect(resolveMaintenanceLocale('/traders', 'en')).toBe('en');
    expect(resolveMaintenanceLocale('/traders', 'vi')).toBe('vi');
    expect(resolveMaintenanceLocale('/traders')).toBe('vi');
    expect(resolveMaintenanceLocale('/traders', 'fr')).toBe('vi');
  });
});
