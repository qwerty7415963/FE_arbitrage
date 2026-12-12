import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const capturedRequests: { headers: Headers }[] = [];

vi.mock('next-intl/middleware', () => ({
  default: () => (request: { headers: Headers }) => {
    capturedRequests.push(request);
    return { headers: new Headers() };
  },
}));

function makeRequest(): { headers: Headers } {
  return { headers: new Headers({ 'user-agent': 'vitest' }) };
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
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('propagates a matching CSP nonce through request headers', async () => {
    const proxy = await loadProxy('development');
    const request = makeRequest();
    const response = proxy(request as never) as unknown as { headers: Headers };

    const nonce = request.headers.get('x-nonce');
    expect(nonce).toBeTruthy();
    expect(capturedRequests[0].headers.get('x-nonce')).toBe(nonce);

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    expect(csp).toContain(`'nonce-${nonce}'`);
  });

  it('restricts websocket sources to the API host in production', async () => {
    const proxy = await loadProxy('production');
    const request = makeRequest();
    const response = proxy(request as never) as unknown as { headers: Headers };

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    const tokens = connectSrcTokens(csp);
    expect(tokens).toContain('wss://api.hyperscanai.xyz');
    expect(tokens).not.toContain('ws:');
    expect(tokens).not.toContain('wss:');
  });

  it('allows broad websocket sources during development', async () => {
    const proxy = await loadProxy('development');
    const request = makeRequest();
    const response = proxy(request as never) as unknown as { headers: Headers };

    const csp = response.headers.get('Content-Security-Policy') ?? '';
    const tokens = connectSrcTokens(csp);
    expect(tokens).toContain('ws:');
    expect(tokens).toContain('wss:');
  });
});
