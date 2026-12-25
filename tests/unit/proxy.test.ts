import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encodeMaintenanceMessage } from '@/lib/maintenance';

const capturedRequests: { headers: Headers }[] = [];

vi.mock('next-intl/middleware', () => ({
  default: () => (request: { headers: Headers }) => {
    capturedRequests.push(request);
    return { headers: new Headers() };
  },
}));

const checkMaintenanceMock = vi.hoisted(() => vi.fn());

vi.mock('@/lib/maintenance', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/maintenance')>();
  return {
    ...actual,
    checkMaintenance: checkMaintenanceMock,
  };
});

interface FakeRequest {
  headers: Headers;
  url: string;
  nextUrl: { pathname: string; origin: string };
  cookies: { get: (name: string) => { name: string; value: string } | undefined };
}

function makeRequest(
  path = '/vi/traders',
  options: { localeCookie?: string; origin?: string; headers?: Record<string, string> } = {},
): FakeRequest {
  const origin = options.origin ?? 'http://localhost:3000';
  const url = new URL(path, origin);
  const headers = new Headers({ 'user-agent': 'vitest', ...(options.headers ?? {}) });
  if (options.localeCookie) {
    headers.set('cookie', `NEXT_LOCALE=${options.localeCookie}`);
  }
  return {
    headers,
    url: url.toString(),
    nextUrl: { pathname: url.pathname, origin: url.origin },
    cookies: {
      get: (name: string) =>
        name === 'NEXT_LOCALE' && options.localeCookie
          ? { name, value: options.localeCookie }
          : undefined,
    },
  };
}

function connectSrcTokens(csp: string): string[] {
  const directive = csp.split(';').find((part) => part.trim().startsWith('connect-src'));
  return directive ? directive.trim().split(/\s+/) : [];
}

async function loadProxy(nodeEnv: 'development' | 'production') {
  vi.stubEnv('NODE_ENV', nodeEnv);
  vi.resetModules();
  const mod = await import('@/proxy');
  return mod.default;
}

describe('proxy security headers', () => {
  beforeEach(() => {
    capturedRequests.length = 0;
    checkMaintenanceMock.mockReset();
    checkMaintenanceMock.mockResolvedValue({ enabled: false, message: '' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('propagates a matching CSP nonce through request headers', async () => {
    const proxy = await loadProxy('development');
    const request = makeRequest();
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    const nonce = request.headers.get('x-nonce');
    expect(nonce).toBeTruthy();
    expect(capturedRequests[0].headers.get('x-nonce')).toBe(nonce);

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain(`'nonce-${nonce}'`);
  });

  it('restricts websocket sources to the API host in production', async () => {
    const proxy = await loadProxy('production');
    const request = makeRequest();
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    const tokens = connectSrcTokens(csp);
    expect(tokens).toContain('wss://api.hyperscanai.xyz');
    expect(tokens).not.toContain('ws:');
    expect(tokens).not.toContain('wss:');
  });

  it('allows broad websocket sources during development', async () => {
    const proxy = await loadProxy('development');
    const request = makeRequest();
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    const tokens = connectSrcTokens(csp);
    expect(tokens).toContain('ws:');
    expect(tokens).toContain('wss:');
  });

  it('allows wasm compilation in production CSP', async () => {
    const proxy = await loadProxy('production');
    const request = makeRequest();
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("'wasm-unsafe-eval'");
  });

  it('runs intl middleware and CSP for normal requests when maintenance is off', async () => {
    const proxy = await loadProxy('development');
    const request = makeRequest('/vi/traders');
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    expect(checkMaintenanceMock).toHaveBeenCalledTimes(1);
    expect(capturedRequests).toHaveLength(1);
    expect(response.headers.get('Content-Security-Policy')).toBeTruthy();
    expect(response.headers.get('x-middleware-rewrite')).toBeNull();
  });
});

describe('proxy maintenance gate', () => {
  beforeEach(() => {
    capturedRequests.length = 0;
    checkMaintenanceMock.mockReset();
    checkMaintenanceMock.mockResolvedValue({ enabled: false, message: '' });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    '/maintenance',
    '/vi/maintenance',
    '/en/maintenance/',
    '/admin',
    '/admin/config',
    '/vi/admin',
    '/en/admin/login',
  ])('bypasses the gate for %s', async (path) => {
    const proxy = await loadProxy('production');
    checkMaintenanceMock.mockResolvedValue({ enabled: true, message: 'down' });
    const request = makeRequest(path);
    const response = (await proxy(request as never)) as unknown as { headers: Headers };

    expect(checkMaintenanceMock).not.toHaveBeenCalled();
    expect(capturedRequests).toHaveLength(1);
    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain("'nonce-");
  });

  it('rewrites to the locale maintenance page with status 503 and headers', async () => {
    const proxy = await loadProxy('production');
    const message = 'Hệ thống đang nâng cấp, dự kiến trở lại lúc 15:00.';
    checkMaintenanceMock.mockResolvedValue({ enabled: true, message });
    const request = makeRequest('/vi/traders');
    const response = (await proxy(request as never)) as unknown as Response;

    expect(response.status).toBe(503);
    expect(capturedRequests).toHaveLength(0);
    expect(response.headers.get('Retry-After')).toBe('300');
    expect(response.headers.get('Cache-Control')).toBe('no-store');

    const nonce = request.headers.get('x-nonce');
    expect(nonce).toBeTruthy();
    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain(`'nonce-${nonce}'`);

    const rewrite = response.headers.get('x-middleware-rewrite') ?? '';
    expect(rewrite).toContain('/vi/maintenance');
    expect(response.headers.get('x-middleware-request-x-nonce')).toBe(nonce);
    expect(response.headers.get('x-middleware-request-x-maintenance-message')).toBe(
      encodeMaintenanceMessage(message),
    );
    expect(response.headers.get('X-Powered-By')).toBeNull();
  });

  it('omits x-maintenance-message when the message is empty', async () => {
    const proxy = await loadProxy('production');
    checkMaintenanceMock.mockResolvedValue({ enabled: true, message: '' });
    const request = makeRequest('/en/traders');
    const response = (await proxy(request as never)) as unknown as Response;

    expect(response.status).toBe(503);
    expect(response.headers.get('x-middleware-request-x-maintenance-message')).toBeNull();
    expect(response.headers.get('x-middleware-rewrite') ?? '').toContain('/en/maintenance');
  });

  it('resolves locale from path, then NEXT_LOCALE cookie, then vi', async () => {
    const proxy = await loadProxy('production');
    checkMaintenanceMock.mockResolvedValue({ enabled: true, message: '' });

    const fromPath = (await proxy(makeRequest('/en/traders') as never)) as unknown as Response;
    expect(fromPath.headers.get('x-middleware-rewrite') ?? '').toContain('/en/maintenance');

    const fromCookie = (await proxy(
      makeRequest('/traders', { localeCookie: 'en' }) as never,
    )) as unknown as Response;
    expect(fromCookie.headers.get('x-middleware-rewrite') ?? '').toContain('/en/maintenance');

    const fallback = (await proxy(makeRequest('/traders') as never)) as unknown as Response;
    expect(fallback.headers.get('x-middleware-rewrite') ?? '').toContain('/vi/maintenance');
  });
});
