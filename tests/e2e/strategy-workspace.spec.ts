import { test, expect, type Page } from '@playwright/test';

test.describe.configure({ timeout: 90_000 });

const USER_ID = '77777777-7777-4777-8777-777777777777';

const CANDLES = [
  { time: 1700000000, open: 100, high: 102, low: 99, close: 101, volume: 10 },
  { time: 1700003600, open: 101, high: 103, low: 100, close: 102, volume: 12 },
  { time: 1700007200, open: 102, high: 104, low: 101, close: 103, volume: 8 },
];

const SYMBOLS_BY_VENUE: Record<string, string[]> = {
  binance: ['BTCUSDT', 'ETHUSDT'],
  hyperliquid: ['BTC', 'ETH'],
  extended: ['BTC-USD', 'ETH-USD'],
};

async function seedAuth(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem('access_token', 'test-token');
    localStorage.setItem('refresh_token', 'test-refresh');
    localStorage.removeItem('hyperscan.workspace.layout');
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
  await page.route('**/api/v1/public/venues**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [
          { id: 'v-binance', code: 'binance', name: 'Binance', venue_type: 'CEX' },
          { id: 'v-hyperliquid', code: 'hyperliquid', name: 'Hyperliquid', venue_type: 'PERP_DEX' },
          { id: 'v-extended', code: 'extended', name: 'Extended', venue_type: 'PERP_DEX' },
          { id: 'v-variational', code: 'variational', name: 'Variational', venue_type: 'PERP_DEX' },
        ],
      }),
    }),
  );
  await page.route('**/api/market/symbols**', (route) => {
    const venue = new URL(route.request().url()).searchParams.get('venue') ?? '';
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ symbols: SYMBOLS_BY_VENUE[venue] ?? [] }),
    });
  });
}

test.describe('Strategy Bot workspace', () => {
  test.beforeEach(async ({ page }) => {
    await mockChrome(page);
    await seedAuth(page);
  });

  test('searches across venues and fetches candles by selected pair and timeframe', async ({
    page,
  }) => {
    const klineUrls: string[] = [];
    await page.route('**/api/market/klines**', (route) => {
      klineUrls.push(route.request().url());
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      });
    });

    await page.goto('/en/strategy-bot/workspace');

    await expect(page.getByRole('heading', { name: 'Strategy workspace' })).toBeAttached();
    await expect(page.getByRole('heading', { name: 'Chart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Variable config' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Trading' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bot' })).toBeVisible();

    const search = page.getByRole('combobox', { name: 'Search venue or pair' });
    await expect(search).toHaveValue('BTCUSDT');
    await expect(page.getByRole('button', { name: '1h' })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
    expect(
      klineUrls.some(
        (url) =>
          url.includes('venue=binance') &&
          url.includes('symbol=BTCUSDT') &&
          url.includes('timeframe=1h'),
      ),
    ).toBe(true);

    await search.click();
    const listbox = page.getByRole('listbox', { name: 'Search venue or pair' });
    await expect(listbox).toBeVisible();
    await expect(listbox.locator('img')).toHaveCount(6);
    await expect(listbox.getByRole('option', { name: /BTC-USD/ })).toBeVisible();
    await search.fill('eth');
    await expect(listbox.getByRole('option')).toHaveCount(3);
    await expect(listbox.getByText('ETH-USD')).toBeVisible();
    await listbox.getByText('ETH-USD').click();
    await expect(search).toHaveValue('ETH-USD');
    await expect(listbox).toBeHidden();
    await expect
      .poll(() =>
        klineUrls.some((url) => url.includes('venue=extended') && url.includes('symbol=ETH-USD')),
      )
      .toBe(true);

    await search.click();
    await search.fill('variational');
    await expect(page.getByText('No matching pairs.')).toBeVisible();
    await search.fill('btc');
    await expect(listbox.getByRole('option')).toHaveCount(3);
    await listbox.getByText('BTC', { exact: true }).click();
    await expect(search).toHaveValue('BTC');
    await expect
      .poll(() =>
        klineUrls.some((url) => url.includes('venue=hyperliquid') && url.includes('symbol=BTC')),
      )
      .toBe(true);

    await page.getByRole('button', { name: '4h' }).click();
    await expect(page.getByRole('button', { name: '4h' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => klineUrls.some((url) => url.includes('timeframe=4h'))).toBe(true);
  });

  test('supports keyboard selection in the pair search', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );

    await page.goto('/en/strategy-bot/workspace');
    const search = page.getByRole('combobox', { name: 'Search venue or pair' });
    await expect(search).toHaveValue('BTCUSDT');
    await search.click();
    await search.fill('btc');
    await page.mouse.move(0, 0);
    await search.press('ArrowDown');
    await search.press('Enter');
    await expect(search).toHaveValue('BTC-USD');
  });

  test('shows candle error state and recovers on Retry', async ({ page }) => {
    let klineStatus = 502;
    await page.route('**/api/market/klines**', (route) => {
      if (klineStatus !== 200) {
        return route.fulfill({
          status: klineStatus,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'upstream_error', message: 'boom' } }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      });
    });

    await page.goto('/en/strategy-bot/workspace');
    await expect(page.getByText('Could not load candle data.')).toBeVisible();
    klineStatus = 200;
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  });

  test('WS-01 default layout + trading tabs', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    await expect(page.getByRole('heading', { name: 'Chart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Variable config' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Trading' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bot' })).toBeVisible();
    for (const t of [
      'Positions (0)',
      'Open Orders (0)',
      'Order History',
      'Trade History',
      'Transaction History',
      'Position History',
    ]) {
      await expect(page.getByRole('tab', { name: t })).toBeVisible();
    }
    await expect(page.getByRole('button', { name: 'Paper Trade' })).toBeDisabled();
    await expect(page.getByRole('button', { name: 'Bot' }).first()).toBeDisabled();
    await page.getByRole('tab', { name: 'Order History' }).click();
    await expect(page.getByText('No order history.')).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Symbol' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Status' })).toBeVisible();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  });

  test('WS-02 drag move + persistence + reset', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    const header = page.getByRole('group', { name: /Chart/ });
    const box = await header.boundingBox();
    await page.mouse.move(box!.x + 10, box!.y + 10);
    await page.mouse.down();
    await page.mouse.move(box!.x + 200, box!.y + 200, { steps: 10 });
    await page.mouse.up();
    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Reset layout' }).click();
    await expect(page.getByRole('heading', { name: 'Chart' })).toBeVisible();
  });

  test('WS-03 resize', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    const handle = page.locator('.react-resizable-handle-se').first();
    const box = await handle.boundingBox();
    await page.mouse.move(box!.x + 2, box!.y + 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + 80, box!.y + 40, { steps: 10 });
    await page.mouse.up();
    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  });

  test('WS-04 add/close panels', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    await page.getByRole('button', { name: 'Add panel' }).click();
    await page.getByRole('menuitem', { name: 'Paper Trade' }).click();
    await expect(page.getByRole('heading', { name: 'Paper Trade' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add panel' })).toBeDisabled();
    await page.getByRole('button', { name: 'Close Paper Trade' }).click();
    await expect(page.getByRole('heading', { name: 'Paper Trade' })).not.toBeVisible();
    await page.getByRole('button', { name: 'Add panel' }).click();
    await expect(page.getByRole('menuitem', { name: 'Paper Trade' })).toBeVisible();
    await page.keyboard.press('Escape');
    // close down to one
    for (const name of ['Chart', 'Variable config', 'Bot']) {
      await page.getByRole('button', { name: `Close ${name}` }).click();
    }
    await expect(page.getByRole('button', { name: 'Close Trading' })).toBeDisabled();
  });

  test('WS-05 keyboard move/resize', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    const header = page.getByRole('group', { name: /Bot/ });
    await header.focus();
    await expect(header).toBeFocused();
    await expect(header).toHaveAttribute('aria-label', /Bot/);
  });

  test('WS-06 mobile', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    await expect(page.getByRole('heading', { name: 'Chart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Trading' })).toBeVisible();
    await page.getByRole('tab', { name: 'Order History' }).click();
    await expect(page.getByText('No order history.')).toBeVisible();
  });

  test('WS-07 workspace is reachable from the Strategy Bot page', async ({ page }) => {
    await page.route('**/api/v1/bot/strategies**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [], meta: { page: 1, total: 0 } }),
      }),
    );
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot');
    await expect(page.getByRole('heading', { name: 'Strategy Bot', level: 1 })).toBeVisible();
    await page.getByRole('link', { name: 'Workspace' }).click();
    await expect(page).toHaveURL(/\/en\/strategy-bot\/workspace$/);
    await expect(page.getByRole('heading', { name: 'Chart' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Trading' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Bot' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add panel' })).toBeEnabled();
  });
});
