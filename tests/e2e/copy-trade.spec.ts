import { test, expect, type Page, type Route } from '@playwright/test';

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
      sent: string[] = [];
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
      send(data: string): void {
        this.sent.push(data);
      }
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
        data: { id: 'u1', email: 't@t.com', role: 'user', status: 'active', created_at: '' },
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
          user: { id: 'u1', email: 't@t.com', role: 'user', status: 'active', created_at: '' },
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
  await page.route('**/api/v1/trader-follows**', (route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().method() === 'GET') {
      if (path === '/api/v1/trader-follows') {
        return json(route, 200, []);
      }
      return json(route, 200, {
        is_followed: true,
        notify_enabled: false,
        alias: null,
        display_name: 'Smart Money',
        in_groups: [],
      });
    }
    return json(route, 200, { followed: 1, skipped: 0 });
  });
}

function json(route: Route, status: number, data: unknown) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: status < 400, data }),
  });
}

const WALLET = '0x1234567890abcdef1234567890abcdef12345678';

const account = {
  id: 'acct-1',
  name: 'Macro mirror',
  equity: 10842.5,
  cash_balance: 10750.25,
  unrealized_pnl: 92.25,
  realized_pnl: 750.25,
  leverage: 3,
  hedge_mode: false,
  status: 'ACTIVE',
  open_positions: 1,
  created_at: '2026-12-01T09:00:00Z',
  reset_at: null,
};

const traderDetail = {
  registry: {
    wallet_address: WALLET,
    venue: 'hyperliquid',
    venue_id: null,
    display_name: 'Smart Money',
    discovery_source: 'leaderboard',
    first_seen_at: '2024-01-01T00:00:00Z',
    last_seen_at: '2024-01-02T00:00:00Z',
    last_trade_at: '2024-01-02T00:00:00Z',
    leaderboard_seen_at: null,
    status: 'active',
  },
  metrics: {
    wallet_address: WALLET,
    venue: 'hyperliquid',
    venue_id: null,
    period: '30D',
    display_name: 'Smart Money',
    pnl: 5000,
    realized_pnl: 5000,
    roi: 25,
    win_rate: 70,
    volume: 100000,
    trade_count: 50,
    profit_factor: 2.1,
    max_drawdown_pct: null,
    long_count: 30,
    long_wins: 24,
    short_count: 20,
    short_wins: 10,
    gross_profit: null,
    gross_loss: null,
    avg_trade_pnl: null,
    avg_holding_time_sec: null,
    last_trade_at: '2024-01-02T00:00:00Z',
    data_status: 'ready',
    is_partial: false,
    metrics_as_of: '2024-01-02T01:00:00Z',
    calculation_version: 1,
  },
  period: '30D',
};

const pendingSignal = {
  id: 'sig-2',
  config_id: 'cfg-1',
  account_id: 'acct-1',
  source_tid: 2,
  coin: 'ETH',
  side: 'SELL',
  size: 1.5,
  price: 3425,
  dir: 'open',
  status: 'PENDING',
  reason: null,
  created_at: '2026-12-09T02:30:00Z',
  executed_at: null,
};

const skippedSignal = {
  ...pendingSignal,
  id: 'sig-3',
  coin: 'SOL',
  status: 'SKIPPED',
  reason: 'insufficient_margin',
};

type E2ESignal = {
  id: string;
  config_id: string;
  account_id: string;
  source_tid: number;
  coin: string;
  side: string;
  size: number;
  price: number;
  dir: string;
  status: string;
  reason: string | null;
  created_at: string;
  executed_at: string | null;
};

test.describe('Copy trade', () => {
  test.beforeEach(async ({ page }) => {
    await mockChrome(page);
  });

  test('creates a paper account from the overview', async ({ page }) => {
    await seedAuth(page);
    let created: typeof account | null = null;

    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === '/api/v1/copy/accounts' && method === 'POST') {
        created = { ...account, name: 'Alpha mirror' };
        return json(route, 200, created);
      }
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: created ? [created] : [] });
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: [] });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/copy-trade');
    await expect(page.getByRole('heading', { name: 'Copy trade' })).toBeVisible();
    await expect(page.getByText('No paper accounts yet')).toBeVisible();

    await page.getByRole('button', { name: 'New account' }).first().click();
    await expect(page.getByText('New paper account')).toBeVisible();
    await page.fill('#copy-account-name', 'Alpha mirror');
    await page.fill('#copy-account-balance', '10000');
    await page.getByRole('button', { name: 'Create account' }).click();

    await expect(page.getByText('Alpha mirror')).toBeVisible();
  });

  test('configures copy trade from a wallet detail', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/traders/0x**', (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith('/positions')) {
        return json(route, 200, {
          summary: { account_value: 0, total_ntl_pos: 0, total_margin_used: 0, as_of: null },
          positions: [],
          data_status: 'ready',
          as_of: null,
        });
      }
      if (path.endsWith('/balances')) {
        return json(route, 200, { balances: [], data_status: 'ready', as_of: null });
      }
      return json(route, 200, traderDetail);
    });

    let config: Record<string, unknown> | null = null;
    let posted: Record<string, unknown> | null = null;

    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: [account] });
      }
      if (url.pathname === '/api/v1/copy/configs' && method === 'POST') {
        posted = JSON.parse(route.request().postData() || '{}');
        config = {
          id: 'cfg-new',
          paper_account_id: 'acct-1',
          venue: 'hyperliquid',
          wallet_address: WALLET,
          trigger_mode: 'MANUAL',
          sizing_mode: 'FIXED',
          sizing_value: 500,
          max_notional_usd: 0,
          leverage_override: null,
          enabled: true,
          created_at: '2026-12-09T03:00:00Z',
          updated_at: '2026-12-09T03:00:00Z',
        };
        return json(route, 200, config);
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: config ? [config] : [] });
      }
      return json(route, 200, {});
    });

    await page.goto(`/en/traders/${WALLET}`);
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();

    await page.getByRole('button', { name: 'Copy trade' }).click();
    await expect(page.getByText('Copy trade this wallet')).toBeVisible();
    await page.getByRole('button', { name: 'Manual' }).click();
    await page.getByLabel('Value').fill('500');
    await page.getByRole('button', { name: 'Save config' }).click();

    await expect.poll(() => posted).not.toBeNull();
    expect(posted).toMatchObject({
      paper_account_id: 'acct-1',
      venue: 'hyperliquid',
      wallet_address: WALLET,
      trigger_mode: 'MANUAL',
      sizing_mode: 'FIXED',
      sizing_value: 500,
      entry_guard: 'strict',
      group_window_ms: 250,
      max_notional_per_signal: 0,
      max_notional_per_position: 0,
    });
    await expect(page.getByText('Manage config')).toBeVisible();
  });

  test('lists signals and copies a pending manual signal', async ({ page }) => {
    await seedAuth(page);
    let signals: E2ESignal[] = [pendingSignal, skippedSignal];
    let executed = false;

    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === '/api/v1/copy/accounts/acct-1/positions') {
        return json(route, 200, { positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/fills') {
        return json(route, 200, { fills: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1') {
        return json(route, 200, { ...account, positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: [account] });
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: [] });
      }
      if (url.pathname === '/api/v1/copy/signals/sig-2/approve' && method === 'POST') {
        executed = true;
        signals = signals.map((s) =>
          s.id === 'sig-2' ? { ...s, status: 'EXECUTED', executed_at: '2026-12-09T02:31:00Z' } : s,
        );
        return json(route, 200, signals[0]);
      }
      if (url.pathname === '/api/v1/copy/signals') {
        return json(route, 200, { signals });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/copy-trade/acct-1');
    await expect(page.getByRole('heading', { name: 'Macro mirror' })).toBeVisible();
    await expect(page.getByText('Skipped')).toBeVisible();
    await expect(page.getByText('Insufficient margin')).toBeVisible();

    await page.getByRole('button', { name: 'Approve ETH' }).click();
    await expect.poll(() => executed).toBe(true);
    await expect(page.getByText('Executed').first()).toBeVisible();
  });

  test('shows risk limits and resumes a paused account', async ({ page }) => {
    await seedAuth(page);
    let patched: Record<string, unknown> | null = null;
    const risk = {
      enabled: true,
      max_exposure_pct: 200,
      max_coin_notional_pct: 25,
      max_open_positions: 10,
      daily_loss_pct: 5,
      drawdown_pct: 20,
      paused_by: 'manual',
      paused_at: '2026-12-09T02:30:00Z',
      day_start_equity: 10000,
      day_key: '2026-12-09',
      peak_equity: 12000,
    };

    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (url.pathname === '/api/v1/copy/accounts/acct-1/risk' && method === 'PATCH') {
        patched = JSON.parse(route.request().postData() || '{}');
        return json(route, 200, { ...risk, paused_by: null, paused_at: null });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/risk') {
        return json(route, 200, risk);
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/positions') {
        return json(route, 200, { positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/fills') {
        return json(route, 200, { fills: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1') {
        return json(route, 200, { ...account, risk, positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: [account] });
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: [] });
      }
      if (url.pathname === '/api/v1/copy/signals') {
        return json(route, 200, { signals: [] });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/copy-trade/acct-1');
    await expect(page.getByRole('heading', { name: 'Risk limits' })).toBeVisible();
    await expect(page.getByText('Opening paused manually.')).toBeVisible();
    await page.getByRole('button', { name: 'Resume' }).click();
    await expect.poll(() => patched).toEqual({ paused_by: '' });
  });

  test('shows epoch history and manually closes a position', async ({ page }) => {
    await seedAuth(page);
    let closed = false;
    const position = {
      id: 'pos-1',
      coin: 'BTC',
      side: 'LONG',
      size: 0.01,
      entry_price: 90000,
      leverage: 3,
      margin: 300,
      notional: 900,
      liquidation_price: 60000,
      unrealized_pnl: 5,
      realized_pnl: 0,
      status: 'OPEN',
      opened_at: '2026-12-09T02:00:00Z',
      closed_at: null,
    };
    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      const method = route.request().method();
      if (
        url.pathname === '/api/v1/copy/accounts/acct-1/positions/pos-1/close' &&
        method === 'POST'
      ) {
        closed = true;
        return json(route, 200, { ...position, status: 'CLOSED', size: 0 });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/history') {
        return json(route, 200, {
          epochs: [
            { epoch: 2, realized_pnl: 12.5, fees: 0.5, fills: 3, is_current: false },
            { epoch: 3, realized_pnl: 0, fees: 0, fills: 0, is_current: true },
          ],
        });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/positions') {
        return json(route, 200, { positions: closed ? [] : [position] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/fills') {
        return json(route, 200, { fills: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/risk') {
        return json(route, 200, { enabled: false });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1') {
        return json(route, 200, { ...account, positions: [position] });
      }
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: [account] });
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: [] });
      }
      if (url.pathname === '/api/v1/copy/signals') {
        return json(route, 200, { signals: [] });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/copy-trade/acct-1');
    await expect(page.getByText('Epoch 2')).toBeVisible();
    await expect(page.getByText('Current')).toBeVisible();
    await page.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Close position' }).click();
    await expect.poll(() => closed).toBe(true);
    await expect(page.getByText('No open positions')).toBeVisible();
  });

  test('disables Add config when every followed trader already has a config', async ({ page }) => {
    await seedAuth(page);
    const followedWallet = {
      venue_id: 'venue-1',
      venue: 'hyperliquid',
      wallet_address: WALLET,
      display_name: null,
      alias: null,
      notify_enabled: false,
      followed_at: '2026-12-01T00:00:00Z',
      in_groups: [],
      account_value: null,
      unrealized_pnl: null,
      roi: null,
      volume: null,
      open_positions: 0,
      last_trade_at: null,
    };
    const config = {
      id: 'cfg-1',
      paper_account_id: 'acct-1',
      venue: 'hyperliquid',
      wallet_address: WALLET,
      trigger_mode: 'AUTO',
      sizing_mode: 'FIXED',
      sizing_value: 1000,
      max_notional_usd: 0,
      max_notional_per_signal: 0,
      max_notional_per_position: 0,
      leverage_override: null,
      enabled: true,
      entry_guard: 'strict',
      existing_positions_mode: 'new_only',
      group_window_ms: 250,
      over_capacity: false,
      winding_down: false,
      source_state: null,
      created_at: '2026-12-09T03:00:00Z',
      updated_at: '2026-12-09T03:00:00Z',
    };

    await page.route('**/api/v1/trader-follows**', (route) => json(route, 200, [followedWallet]));
    await page.route('**/api/v1/copy/**', async (route) => {
      const url = new URL(route.request().url());
      if (url.pathname === '/api/v1/copy/accounts/acct-1') {
        return json(route, 200, { ...account, positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/positions') {
        return json(route, 200, { positions: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/fills') {
        return json(route, 200, { fills: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/risk') {
        return json(route, 200, { enabled: false });
      }
      if (url.pathname === '/api/v1/copy/accounts/acct-1/history') {
        return json(route, 200, { epochs: [] });
      }
      if (url.pathname === '/api/v1/copy/accounts') {
        return json(route, 200, { accounts: [account] });
      }
      if (url.pathname === '/api/v1/copy/configs') {
        return json(route, 200, { configs: [config] });
      }
      if (url.pathname === '/api/v1/copy/signals') {
        return json(route, 200, { signals: [] });
      }
      return json(route, 200, {});
    });

    await page.goto('/en/copy-trade/acct-1');
    await expect(page.getByRole('button', { name: 'Add config' })).toBeDisabled();
    await expect(page.getByText('All followed traders already have a copy config.')).toBeVisible();
  });

  test('shows disabled state and skips copy API when the flag is off', async ({ page }) => {
    await seedAuth(page);
    let copyRequests = 0;
    page.on('request', (request) => {
      if (request.url().includes('/api/v1/copy/')) copyRequests += 1;
    });
    await page.route('**/api/v1/public/features', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { copy_trade_enabled: false } }),
      }),
    );

    await page.goto('/en/copy-trade');
    await expect(page.getByRole('heading', { name: 'Copy trading is disabled' })).toBeVisible();
    await expect(page.getByText('No paper accounts yet')).toHaveCount(0);
    await page.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('menuitem', { name: 'Copy trade' })).toHaveCount(0);
    await expect(page.getByRole('menuitem')).toHaveCount(2);
    expect(copyRequests).toBe(0);
  });
});
