import { test, expect, type Page } from '@playwright/test';

const mockOverview = {
  as_of: '2026-01-01T00:00:00Z',
  venue: 'hyperliquid',
  period: '30D',
  pnl_metric: 'realized_pnl',
  universe_size: 10,
  pnl_buckets: [
    {
      id: 'profitable',
      min_pnl: 0,
      max_pnl: 100000,
      wallet_count: 5,
      pnl_total: 1000,
      volume_total: 5000,
      long_count: 3,
      short_count: 2,
      long_ratio: 0.6,
      long_notional: 3000,
      short_notional: 2000,
      sentiment: 'bullish',
      series: [{ t: '2026-01-01', v: 1 }],
    },
  ],
  account_buckets: [
    {
      id: 'medium',
      min_equity: 10000,
      max_equity: 100000,
      wallet_count: 4,
      equity_total: 50000,
      long_count: 2,
      short_count: 2,
      series: [{ t: '2026-01-01', v: 50000 }],
    },
  ],
  coverage: {
    pnl_wallets: 10,
    account_value_wallets: 8,
    series_wallets: 6,
    data_status: { ready: 9, stale: 1, error: 0, syncing: 0 },
  },
};

async function prepare(page: Page, { copyTradeEnabled = true } = {}) {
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
  await page.route('**/api/v1/public/features', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: { copy_trade_enabled: copyTradeEnabled } }),
    }),
  );
  await page.route('**/api/v1/traders/overview**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: mockOverview }),
    }),
  );
  await page.route('**/api/v1/traders/search', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [], meta: {} }),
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
      body: JSON.stringify({ success: true, data: [] }),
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
  await page.route('**/api/v1/bot/strategies**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: [],
        meta: { page: 1, total: 0, total_pages: 1, limit: 20, has_more: false },
      }),
    }),
  );
}

test.describe('Top navigation (D3)', () => {
  test('TN-01: 1280px EN one-row chrome and active link', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await prepare(page);
    await page.goto('/en/traders/overview');

    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(nav).toHaveCount(1);
    await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Trader Scanner', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Funding Arbitrage', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Watchlist', exact: true })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'More' })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Overview', exact: true })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.locator('aside')).toHaveCount(0);

    await nav.getByRole('link', { name: 'Trader Scanner', exact: true }).click();
    await expect(page).toHaveURL('/en/traders');
    await expect(
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Trader Scanner', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await expect(
      page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Overview', exact: true }),
    ).not.toHaveAttribute('aria-current');

    const metrics = await page.evaluate(() => {
      const header = document.querySelector('header') as HTMLElement;
      const navList = document.querySelector('header nav ul') as HTMLElement;
      return {
        headerHeight: header.getBoundingClientRect().height,
        navScrollWidth: navList.scrollWidth,
        navClientWidth: navList.clientWidth,
        pageScrollWidth: document.documentElement.scrollWidth,
        windowWidth: window.innerWidth,
      };
    });
    expect(metrics.headerHeight).toBeLessThanOrEqual(80);
    expect(metrics.navScrollWidth).toBeLessThanOrEqual(metrics.navClientWidth);
    expect(metrics.pageScrollWidth).toBeLessThanOrEqual(metrics.windowWidth);
  });

  test('TN-02: More menu navigation with pointer and keyboard', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await prepare(page, { copyTradeEnabled: true });
    await page.goto('/en/traders/overview');

    const nav = page.getByRole('navigation', { name: 'Main navigation' });
    const trigger = nav.getByRole('button', { name: 'More' });

    await trigger.click();
    const items = page.getByRole('menuitem');
    await expect(items).toHaveCount(3);
    await expect(page.getByRole('menuitem', { name: 'Copy trade' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Strategy Bot' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();

    await page.getByRole('menuitem', { name: 'Strategy Bot' }).click();
    await expect(page).toHaveURL('/en/strategy-bot');
    await expect(trigger).toHaveAttribute('data-active', 'true');

    await trigger.click();
    await expect(page.getByRole('menuitem', { name: 'Strategy Bot' })).toHaveAttribute(
      'aria-current',
      'page',
    );

    await page.keyboard.press('Escape');
    await expect(page.getByRole('menuitem')).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem').first()).toBeVisible();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL('/en/settings');
  });

  test('TN-03: Copy trade hidden from More menu when the flag is off', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await prepare(page, { copyTradeEnabled: false });
    await page.goto('/en/traders/overview');

    await page.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('menuitem')).toHaveCount(2);
    await expect(page.getByRole('menuitem', { name: 'Copy trade' })).toHaveCount(0);
    await expect(page.getByRole('menuitem', { name: 'Strategy Bot' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
  });

  test('TN-03: Copy trade present in More menu when the flag is on', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await prepare(page, { copyTradeEnabled: true });
    await page.goto('/en/traders/overview');

    await page.getByRole('button', { name: 'More' }).click();
    await expect(page.getByRole('menuitem')).toHaveCount(3);
    await expect(page.getByRole('menuitem', { name: 'Copy trade' })).toBeVisible();
  });

  test('TN-04: 1024px VI compact tier fits without scrolling', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await prepare(page);
    await page.goto('/vi/traders/overview');

    const brand = page.getByRole('link', { name: 'Arbitrage', exact: true });
    await expect(brand).toBeVisible();
    await expect(brand.getByText('Arbitrage')).toBeHidden();

    const nav = page.locator('header nav');
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Tổng quan', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Máy quét trader', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Funding Arbitrage', exact: true })).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Danh sách theo dõi', exact: true })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Khác' })).toBeVisible();

    const metrics = await page.evaluate(() => {
      const header = document.querySelector('header') as HTMLElement;
      const navList = document.querySelector('header nav ul') as HTMLElement;
      return {
        headerHeight: header.getBoundingClientRect().height,
        navScrollWidth: navList.scrollWidth,
        navClientWidth: navList.clientWidth,
        pageScrollWidth: document.documentElement.scrollWidth,
        windowWidth: window.innerWidth,
      };
    });
    expect(metrics.headerHeight).toBeLessThanOrEqual(80);
    expect(metrics.navScrollWidth).toBeLessThanOrEqual(metrics.navClientWidth);
    expect(metrics.pageScrollWidth).toBeLessThanOrEqual(metrics.windowWidth);
  });

  test('TN-05: 1440px labelled search trigger and dialog', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await prepare(page);
    await page.goto('/en/traders/overview');

    const labelled = page.getByRole('button', { name: 'Search', exact: true });
    await expect(labelled).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open search' })).toBeHidden();

    await labelled.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByPlaceholder('Search wallets and markets...')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.keyboard.press('Control+K');
    await expect(page.getByRole('dialog')).toBeVisible();
  });

  test('TN-06: 390px mobile header and bottom nav unchanged', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await prepare(page);
    await page.goto('/en/traders/overview');

    const navs = page.getByRole('navigation', { name: 'Main navigation' });
    await expect(navs).toHaveCount(1);
    const bottomNav = navs.first();
    await expect(bottomNav.getByRole('link', { name: 'Overview', exact: true })).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Watchlist', exact: true })).toBeVisible();
    await expect(
      bottomNav.getByRole('link', { name: 'Trader Scanner', exact: true }),
    ).toBeVisible();
    await expect(
      bottomNav.getByRole('link', { name: 'Funding Arbitrage', exact: true }),
    ).toBeVisible();
    await expect(bottomNav.getByRole('link', { name: 'Settings', exact: true })).toBeVisible();

    await expect(page.getByRole('button', { name: 'More' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'More' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Arbitrage', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Open search' })).toBeVisible();

    const overflow = await page.evaluate(() => ({
      pageScrollWidth: document.documentElement.scrollWidth,
      windowWidth: window.innerWidth,
    }));
    expect(overflow.pageScrollWidth).toBeLessThanOrEqual(overflow.windowWidth);
  });
});
