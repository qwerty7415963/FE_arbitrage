import { test, expect, type Page, type Route } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });

const USER_ID = '77777777-7777-4777-8777-777777777777';
const STRATEGY_ID = '11111111-1111-4111-8111-111111111111';
const ARTIFACT_ID = '88888888-8888-4888-8888-888888888888';
const VENUE_ID = '22222222-2222-4222-8222-222222222222';
const INSTRUMENT_ID = '33333333-3333-4333-8333-333333333333';
const RUN_ID = '55555555-5555-4555-8555-555555555555';
const SESSION_ID = '44444444-4444-4444-8444-444444444444';
const SHA256 = '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08';

const SOURCE = `let barCount: i32 = 0;

export function on_init(): i32 {
  return 0;
}

export function on_bar(symPtr: usize, symLen: i32, tfPtr: usize, tfLen: i32, tsMs: i64): i32 {
  barCount++;
  return 0;
}

export function get_schema_version(): i32 {
  return 1;
}
`;

const artifact = {
  id: ARTIFACT_ID,
  strategy_id: STRATEGY_ID,
  sha256: SHA256,
  compiler_version: '0.28.21',
  schema_version: 1,
  created_at: '2026-12-20T10:05:00Z',
};

const summary = {
  id: STRATEGY_ID,
  name: 'SMA cross',
  symbol: 'BTCUSDT',
  status: 'COMPILED',
  mode: 'PAPER',
  artifact_id: ARTIFACT_ID,
  created_by: USER_ID,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:05:00Z',
};

const draftSummary = {
  ...summary,
  id: '11111111-1111-4111-8111-222222222222',
  name: 'Breakout draft',
  symbol: 'ETHUSDT',
  status: 'DRAFT',
  artifact_id: null,
};

const detail = {
  id: STRATEGY_ID,
  name: 'SMA cross',
  symbol: 'BTCUSDT',
  source: SOURCE,
  params: { qty: 0.1 },
  status: 'COMPILED',
  mode: 'PAPER',
  artifact_id: ARTIFACT_ID,
  artifact,
  created_by: USER_ID,
  created_at: '2026-12-20T10:00:00Z',
  updated_at: '2026-12-20T10:05:00Z',
};

const draftDetail = {
  ...detail,
  status: 'DRAFT',
  artifact_id: null,
  artifact: null,
};

const backtestResult = {
  run_id: RUN_ID,
  status: 'COMPLETED',
  metrics: {
    total_return: 0.124,
    win_rate: 0.625,
    profit_factor: 1.85,
    max_drawdown: 0.043,
    sharpe: 1.42,
    trade_count: 8,
  },
  equity: [
    { ts: '2026-12-01T00:00:00Z', equity: 10000 },
    { ts: '2026-12-05T00:00:00Z', equity: 10050 },
    { ts: '2026-12-09T00:00:00Z', equity: 9980 },
    { ts: '2026-12-17T00:00:00Z', equity: 11240 },
  ],
  trades: [
    {
      seq: 1,
      ts: '2026-12-02T03:00:00Z',
      symbol: 'BTCUSDT',
      side: 'buy',
      qty: 0.1,
      price: 67500,
      fee: 3.375,
      pnl: 0,
    },
    {
      seq: 2,
      ts: '2026-12-04T15:00:00Z',
      symbol: 'BTCUSDT',
      side: 'sell',
      qty: 0.1,
      price: 68100,
      fee: 3.405,
      pnl: 56.22,
    },
  ],
};

const runningSession = {
  id: SESSION_ID,
  strategy_id: STRATEGY_ID,
  mode: 'PAPER',
  status: 'RUNNING',
  venue_id: VENUE_ID,
  instrument_id: INSTRUMENT_ID,
  started_at: '2026-12-20T11:00:00Z',
  checkpoint: { schema_version: 1, event_cursor: 42, created_at: '2026-12-20T11:05:00Z' },
  account: {
    position_qty: 0.1,
    avg_entry: 68120.5,
    realized_pnl: 12.5,
    equity: 10125.5,
    balance: 10113,
    mark_price: 68250,
  },
};

async function seedAuth(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'test-token');
    localStorage.setItem('refresh_token', 'test-refresh');
    const RealWS = window.WebSocket;
    class FakeWS {
      static OPEN = 1;
      static CONNECTING = 0;
      static CLOSING = 2;
      static CLOSED = 3;
      url = '';
      readyState = 0;
      onopen: ((ev: unknown) => void) | null = null;
      onmessage: ((ev: { data: string }) => void) | null = null;
      onclose: ((ev: unknown) => void) | null = null;
      onerror: ((ev: unknown) => void) | null = null;
      constructor(url: string, protocols?: string | string[]) {
        if (typeof url === 'string' && !url.includes('/traders/ws')) {
          return new RealWS(url, protocols as never) as unknown as FakeWS;
        }
        this.url = url;
        setTimeout(() => {
          this.readyState = 1;
          this.onopen?.({});
        }, 0);
      }
      send(): void {}
      close(): void {
        this.readyState = 3;
      }
      addEventListener(): void {}
      removeEventListener(): void {}
    }
    window.WebSocket = FakeWS as unknown as typeof WebSocket;
  });
  await page.route('**/api/v1/auth/me', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: { id: USER_ID, email: 't@t.com', role: 'user', status: 'active', created_at: '' },
      }),
    }),
  );
  await page.route('**/api/v1/auth/refresh', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          access_token: 'test-token',
          expires_at: Date.now() + 3_600_000,
          user: { id: USER_ID, email: 't@t.com', role: 'user', status: 'active', created_at: '' },
        },
      }),
    }),
  );
}

async function mockChrome(page: Page) {
  await page.route('**/api/v1/public/features', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { copy_trade_enabled: true } }),
    }),
  );
  await page.route('**/api/v1/telegram/status', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          connected: false,
          tg_username: null,
          locale: 'en',
          status: 'disconnected',
          groups_enabled: 0,
        },
      }),
    }),
  );
  await page.route('**/api/v1/trader-groups**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
  await page.route('**/api/v1/trader-follows**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { items: [] } }),
    }),
  );
}

function json(route: Route, status: number, data: unknown, extra: Record<string, unknown> = {}) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: status < 400, data, ...extra }),
  });
}

function errorJson(route: Route, status: number, code: string, message: string) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: false, error: { code, message } }),
  });
}

async function expectEditor(page: Page) {
  await expect(
    page.locator('.monaco-editor, textarea[aria-label="AssemblyScript source"]').first(),
  ).toBeVisible({ timeout: 30_000 });
}

test.describe('Strategy Bot', () => {
  test.beforeEach(async ({ page }) => {
    await mockChrome(page);
  });

  test('creates a strategy from the empty list and compiles it', async ({ page }) => {
    await seedAuth(page);
    let strategies: Record<string, unknown>[] = [];
    let createdBody: Record<string, unknown> | null = null;
    let compiled = false;
    let compileCalls = 0;

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === '/api/v1/bot/strategies' && method === 'GET') {
        return json(route, 200, strategies, {
          meta: { page: 1, total: strategies.length, total_pages: 1, limit: 20, has_more: false },
        });
      }
      if (url.pathname === '/api/v1/bot/strategies' && method === 'POST') {
        createdBody = JSON.parse(route.request().postData() || '{}');
        strategies = [{ ...summary, status: 'DRAFT', artifact_id: null, name: 'SMA cross' }];
        return json(route, 201, draftDetail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'GET') {
        return json(route, 200, compiled ? detail : draftDetail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}/compile` && method === 'POST') {
        compileCalls += 1;
        compiled = true;
        return json(route, 200, artifact);
      }
      return json(route, 200, {});
    });

    await page.goto('/en/strategy-bot');
    await expect(page.getByRole('heading', { name: 'Strategy Bot' })).toBeVisible();
    await expect(page.getByText('No strategies yet')).toBeVisible();

    await page.getByRole('button', { name: 'New strategy' }).first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await page.fill('#create-strategy-name', 'SMA cross');
    await page.fill('#create-strategy-symbol', 'BTCUSDT');
    await dialog.getByRole('button', { name: 'Create strategy' }).click();

    await expect(page).toHaveURL(new RegExp(`/en/strategy-bot/${STRATEGY_ID}$`));
    await expect(page.getByRole('heading', { name: 'SMA cross' })).toBeVisible();
    await expect(page.getByText('Draft').first()).toBeVisible();
    await expect(page.getByText('Not compiled yet')).toBeVisible();
    await expectEditor(page);

    expect(createdBody).toMatchObject({
      name: 'SMA cross',
      symbol: 'BTCUSDT',
    });
    expect(String((createdBody as Record<string, unknown> | null)?.source)).toContain('on_init');

    await page.getByRole('button', { name: 'Compile & publish' }).click();
    await expect.poll(() => compileCalls).toBe(1);
    await expect(page.getByText('Compiled', { exact: true }).first()).toBeVisible();
    await expect(page.getByText(SHA256)).toBeVisible();
    await expect(page.getByText('Compiled successfully')).toBeVisible();
  });

  test('shows compile errors from the backend', async ({ page }) => {
    await seedAuth(page);
    let compileMode: 'failed' | 'unavailable' = 'failed';

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'GET') {
        return json(route, 200, draftDetail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}/compile` && method === 'POST') {
        if (compileMode === 'failed') {
          return errorJson(
            route,
            422,
            'BOT-002',
            'compile failed: ERROR TS2304 in strategy.ts(3,10)',
          );
        }
        return errorJson(route, 503, 'BOT-003', 'compile_backend_unavailable: node not found');
      }
      return json(route, 200, {});
    });

    await page.goto(`/en/strategy-bot/${STRATEGY_ID}`);
    await expect(page.getByRole('heading', { name: 'SMA cross' })).toBeVisible();

    await page.getByRole('button', { name: 'Compile & publish' }).click();
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'compile failed: ERROR TS2304 in strategy.ts(3,10)' }),
    ).toBeVisible();
    await expect(page.getByText('Compile failed', { exact: true }).first()).toBeVisible();

    compileMode = 'unavailable';
    await page.getByRole('button', { name: 'Compile & publish' }).click();
    await expect(
      page.getByRole('alert').filter({ hasText: 'compile_backend_unavailable: node not found' }),
    ).toBeVisible();
    await expect(
      page.getByText('Compile backend unavailable', { exact: true }).first(),
    ).toBeVisible();
  });

  test('saves strategy edits with parameters', async ({ page }) => {
    await seedAuth(page);
    let putBody: Record<string, unknown> | null = null;
    let currentDetail: Record<string, unknown> = { ...detail };

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'GET') {
        return json(route, 200, currentDetail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'PUT') {
        putBody = JSON.parse(route.request().postData() || '{}');
        currentDetail = {
          ...currentDetail,
          name: String(putBody?.name ?? currentDetail.name),
          params: putBody?.params ?? currentDetail.params,
        };
        return json(route, 200, currentDetail);
      }
      return json(route, 200, {});
    });

    await page.goto(`/en/strategy-bot/${STRATEGY_ID}`);
    await expect(page.getByRole('heading', { name: 'SMA cross' })).toBeVisible();
    await expectEditor(page);

    await page.fill('#strategy-name', 'SMA cross v2');
    await page.getByRole('button', { name: 'Add parameter' }).click();
    await page.fill('#strategy-param-key-1', 'risk');
    await page.fill('#strategy-param-value-1', '0.02');
    await page.getByRole('button', { name: 'Save strategy' }).click();

    await expect.poll(() => putBody).not.toBeNull();
    expect(putBody).toMatchObject({
      name: 'SMA cross v2',
      symbol: 'BTCUSDT',
      params: { qty: 0.1, risk: 0.02 },
    });
    expect(String((putBody as Record<string, unknown> | null)?.source)).toContain('on_init');
    await expect(page.getByRole('heading', { name: 'SMA cross v2' })).toBeVisible();
    await expect(page.getByText('Strategy saved')).toBeVisible();
  });

  test('runs a backtest and renders the result page', async ({ page }) => {
    await seedAuth(page);
    let backtestBody: Record<string, unknown> | null = null;

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'GET') {
        return json(route, 200, detail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}/backtest` && method === 'POST') {
        backtestBody = JSON.parse(route.request().postData() || '{}');
        return json(route, 201, backtestResult);
      }
      if (url.pathname === `/api/v1/bot/backtests/${RUN_ID}` && method === 'GET') {
        return json(route, 200, backtestResult);
      }
      return json(route, 200, {});
    });

    await page.goto(`/en/strategy-bot/${STRATEGY_ID}`);
    await expect(page.getByRole('heading', { name: 'SMA cross' })).toBeVisible();
    await expectEditor(page);

    await page.fill('#backtest-venue-id', VENUE_ID);
    await page.fill('#backtest-instrument-id', INSTRUMENT_ID);
    await page.fill('#backtest-from', '2026-12-01T00:00');
    await page.fill('#backtest-to', '2026-12-08T00:00');
    await page.fill('#backtest-slippage-bps', '2.5');
    await page.getByRole('button', { name: 'Run backtest' }).click();

    await expect(page).toHaveURL(
      new RegExp(`/en/strategy-bot/${STRATEGY_ID}/backtests/${RUN_ID}$`),
    );
    expect(backtestBody).toMatchObject({
      venue_id: VENUE_ID,
      instrument_id: INSTRUMENT_ID,
      symbol: 'BTCUSDT',
      timeframe: '1h',
      from: '2026-12-01T00:00:00.000Z',
      to: '2026-12-08T00:00:00.000Z',
      initial_equity: 10000,
      fee_model: 'venue',
      slippage_model: 'bps',
      slippage_bps: 2.5,
    });

    await expect(page.getByRole('heading', { name: 'Backtest result' })).toBeVisible();
    await expect(page.getByText('Completed')).toBeVisible();
    await expect(page.getByText('+12.40%')).toBeVisible();
    await expect(page.getByText('62.50%')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Equity curve' })).toBeVisible();
    await expect(page.getByText('+$56.22')).toBeVisible();
    await expect(page.getByRole('cell', { name: 'BTCUSDT' }).first()).toBeVisible();
  });

  test('starts, monitors and stops a paper session', async ({ page }) => {
    await seedAuth(page);
    let startBody: Record<string, unknown> | null = null;
    let stopCalls = 0;
    let session: Record<string, unknown> = { ...runningSession };

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}` && method === 'GET') {
        return json(route, 200, detail);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}/start` && method === 'POST') {
        startBody = JSON.parse(route.request().postData() || '{}');
        return json(route, 201, session);
      }
      if (url.pathname === `/api/v1/bot/strategies/${STRATEGY_ID}/stop` && method === 'POST') {
        stopCalls += 1;
        session = {
          ...session,
          status: 'STOPPED',
          ended_at: '2026-12-20T12:00:00Z',
        };
        return json(route, 200, session);
      }
      if (url.pathname === `/api/v1/bot/sessions/${SESSION_ID}` && method === 'GET') {
        return json(route, 200, session);
      }
      return json(route, 200, {});
    });

    await page.goto(`/en/strategy-bot/${STRATEGY_ID}`);
    await expect(page.getByRole('heading', { name: 'SMA cross' })).toBeVisible();
    await expectEditor(page);

    await page.fill('#session-venue-id', VENUE_ID);
    await page.fill('#session-instrument-id', INSTRUMENT_ID);
    await page.getByRole('button', { name: 'Start session' }).click();

    await expect.poll(() => startBody).not.toBeNull();
    expect(startBody).toEqual({
      mode: 'PAPER',
      venue_id: VENUE_ID,
      instrument_id: INSTRUMENT_ID,
    });
    await expect(page.getByText('Running', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('$10.13K')).toBeVisible();
    await expect(page.getByText('+$12.5')).toBeVisible();

    await page.getByRole('button', { name: 'Stop session' }).click();
    await expect.poll(() => stopCalls).toBe(1);
    await expect(page.getByText('Stopped', { exact: true }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Stop session' })).toHaveCount(0);

    await page.getByRole('link', { name: 'Open session monitor' }).click();
    await expect(page).toHaveURL(new RegExp(`/en/strategy-bot/sessions/${SESSION_ID}$`));
    await expect(page.getByRole('heading', { name: 'Session monitor' })).toBeVisible();
    await expect(page.getByText('Stopped', { exact: true }).first()).toBeVisible();
    await expect(page.getByText('42', { exact: true })).toBeVisible();
  });

  test('shows list error with retry and Vietnamese copy', async ({ page }) => {
    await seedAuth(page);
    let failList = true;

    await page.route('**/api/v1/bot/**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/v1/bot/strategies') {
        if (failList) return errorJson(route, 500, 'COMMON-901', 'internal error');
        return json(route, 200, [summary, draftSummary], {
          meta: { page: 1, total: 2, total_pages: 1, limit: 20, has_more: false },
        });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/strategy-bot');
    await expect(page.getByText('Could not load strategies.')).toBeVisible();
    failList = false;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('SMA cross')).toBeVisible();
    await expect(page.getByText('Breakout draft')).toBeVisible();
    await expect(page.getByText('Compiled', { exact: true }).first()).toBeVisible();

    await page.goto('/vi/strategy-bot');
    await expect(page.getByRole('heading', { name: 'Strategy Bot' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Chiến lược mới' })).toBeVisible();
    await expect(page.getByText('Đã biên dịch').first()).toBeVisible();
  });
});
