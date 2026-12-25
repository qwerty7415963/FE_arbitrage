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

    await page.goto('/en/strategy-bot');

    await expect(page.getByRole('heading', { name: 'Strategy workspace' })).toBeAttached();
    await expect(page.getByRole('group', { name: /^Chart\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Variable config\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Trading\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Bot\./ })).toBeVisible();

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

    await page.goto('/en/strategy-bot');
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

    await page.goto('/en/strategy-bot');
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
    await page.goto('/en/strategy-bot');
    await expect(page.getByRole('group', { name: /^Chart\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Variable config\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Trading\./ })).toBeVisible();
    await expect(page.getByRole('group', { name: /^Bot\./ })).toBeVisible();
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

  test('WS-02 drag by holding inside a panel + persistence + reset', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot');
    const panel = page.getByRole('group', { name: /^Variable config\./ });
    await expect(panel).toBeVisible();
    const before = await panel.boundingBox();
    await page.mouse.move(before!.x + 120, before!.y + 120);
    await page.mouse.down();
    await page.mouse.move(before!.x + 120 - 240, before!.y + 120, { steps: 12 });
    await page.mouse.up();
    await expect
      .poll(async () => (await panel.boundingBox())?.x ?? before!.x)
      .toBeLessThan(before!.x - 50);
    await page.waitForTimeout(400);
    const moved = await panel.boundingBox();
    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
    await expect
      .poll(async () => {
        const box = await page.getByRole('group', { name: /^Variable config\./ }).boundingBox();
        return box ? Math.abs(box.x - moved!.x) : 999;
      })
      .toBeLessThan(4);
    await page.getByRole('button', { name: 'Reset layout' }).click();
    await expect
      .poll(async () => {
        const box = await page.getByRole('group', { name: /^Variable config\./ }).boundingBox();
        return box ? Math.abs(box.x - before!.x) : 999;
      })
      .toBeLessThan(4);
  });

  test('WS-03 resize', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot');
    const handle = page.locator('.react-resizable-handle-se').first();
    const box = await handle.boundingBox();
    await page.mouse.move(box!.x + 2, box!.y + 2);
    await page.mouse.down();
    await page.mouse.move(box!.x + 80, box!.y + 40, { steps: 10 });
    await page.mouse.up();
    await page.reload();
    await expect(page.locator('canvas').first()).toBeVisible({ timeout: 20_000 });
  });

  test('WS-04 adds the remaining singleton panel and reset restores defaults', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot');
    await page.getByRole('button', { name: 'Add panel' }).click();
    await page.getByRole('menuitem', { name: 'Paper Trade' }).click();
    await expect(page.getByRole('group', { name: /^Paper Trade\./ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add panel' })).toBeDisabled();
    await page.getByRole('button', { name: 'Reset layout' }).click();
    await expect(page.getByRole('group', { name: /^Paper Trade\./ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Add panel' })).toBeEnabled();
    await expect(page.getByRole('group', { name: /^Chart\./ })).toBeVisible();
  });

  test('WS-05 keyboard resize', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot');
    const panel = page.getByRole('group', { name: /^Bot\./ });
    await panel.focus();
    await expect(panel).toBeFocused();
    await expect(panel).toHaveAttribute('aria-label', /^Bot\./);
    const before = await panel.boundingBox();
    await page.keyboard.press('Shift+ArrowLeft');
    await expect
      .poll(async () => (await panel.boundingBox())?.width ?? before!.width)
      .toBeLessThan(before!.width - 20);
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
    await page.goto('/en/strategy-bot');
    await expect(page.getByRole('region', { name: 'Chart' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Trading' })).toBeVisible();
    await page.getByRole('tab', { name: 'Order History' }).click();
    await expect(page.getByText('No order history.')).toBeVisible();
  });

  test('WS-07 legacy workspace URL redirects to /strategy-bot', async ({ page }) => {
    await page.route('**/api/market/klines**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ candles: CANDLES }),
      }),
    );
    await page.goto('/en/strategy-bot/workspace');
    await expect(page).toHaveURL(/\/en\/strategy-bot$/);
    await expect(page.getByRole('group', { name: /^Chart\./ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Add panel' })).toBeEnabled();
  });
});
