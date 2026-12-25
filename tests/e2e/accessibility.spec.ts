import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const TRADER = {
  wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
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
};

async function expectNoViolations(page: Page) {
  const analyze = () => new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  let results = await analyze();
  if (
    results.violations.length > 0 &&
    results.violations.every((violation) => violation.id === 'document-title')
  ) {
    // Next dev may transiently drop <title> while a client route transition streams.
    await expect(page).toHaveTitle(/\S/);
    results = await analyze();
  }
  expect(results.violations).toEqual([]);
}

async function applyFilters(page: Page) {
  await page.getByRole('button', { name: /Filters/ }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
  await expect(page.locator('[data-slot="sheet-content"]')).toBeHidden();
}

async function mockScanner(page: Page) {
  await page.route('**/api/v1/traders/search', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [TRADER], meta: {} }),
    }),
  );
  await page.route('**/api/v1/trader-follows**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
  await page.route('**/api/v1/trader-groups**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
  await page.route('**/api/v1/trader-groups/overview**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          total_groups: 0,
          unique_wallets: 0,
          account_value: null,
          unrealized_pnl: null,
          partial: false,
          missing_wallets: 0,
          stale_groups: 0,
          empty_groups: 0,
          as_of: new Date().toISOString(),
        },
      }),
    }),
  );
}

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
}

test.describe('Accessibility', () => {
  test('scanner default has no violations', async ({ page }) => {
    await mockScanner(page);
    await page.goto('/en/traders');
    await expectNoViolations(page);
  });

  test('scanner with results has no violations', async ({ page }) => {
    await mockScanner(page);
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expectNoViolations(page);
  });

  test('scanner error state has no violations', async ({ page }) => {
    await mockScanner(page);
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'INTERNAL', message: 'boom' } }),
      }),
    );
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('An error occurred, please try again')).toBeVisible();
    await expectNoViolations(page);
  });

  test('trader detail has no violations', async ({ page }) => {
    await page.route('**/api/v1/traders/0x*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            registry: {
              wallet_address: TRADER.wallet_address,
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
            metrics: TRADER,
            period: '30D',
          },
        }),
      }),
    );
    await page.goto(`/en/traders/${TRADER.wallet_address}`);
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();
    await expectNoViolations(page);
  });

  test('groups list and create dialog have no violations', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [{ id: 'g1', user_id: 'u1', name: 'Main', description: null, member_count: 2 }],
        }),
      }),
    );
    await page.route('**/api/v1/trader-groups/overview**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            total_groups: 1,
            unique_wallets: 0,
            account_value: null,
            unrealized_pnl: null,
            partial: false,
            missing_wallets: 0,
            stale_groups: 0,
            empty_groups: 0,
            as_of: new Date().toISOString(),
          },
        }),
      }),
    );
    await page.goto('/en/groups');
    await expect(page.getByText('Main')).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole('button', { name: 'Create' }).first().click();
    await expect(page.getByText('Create group')).toBeVisible();
    await expectNoViolations(page);
  });

  test('add-to-group modal has no violations', async ({ page }) => {
    await seedAuth(page);
    await mockScanner(page);
    await page.route('**/api/v1/traders/0x**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            registry: {
              wallet_address: TRADER.wallet_address,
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
            metrics: TRADER,
            period: '30D',
          },
        }),
      }),
    );
    await page.route('**/api/v1/trader-groups', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [{ id: 'g1', user_id: 'u1', name: 'Main', description: null, member_count: 0 }],
        }),
      }),
    );
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    await page.getByLabel(`Select ${TRADER.wallet_address}`).click();
    await page
      .getByRole('status')
      .getByRole('button', { name: 'Add to group', exact: true })
      .click();
    await expect(page.getByText('Add wallets to group')).toBeVisible();
    await expectNoViolations(page);
  });

  const FILTER_SHEET_LOCALES = [
    { locale: 'en', filters: 'Filters' },
    { locale: 'vi', filters: 'Lọc' },
  ] as const;

  for (const { locale, filters } of FILTER_SHEET_LOCALES) {
    test(`open filter sheet has no violations (${locale})`, async ({ page }) => {
      await mockScanner(page);
      await page.setViewportSize({ width: 375, height: 667 });
      await page.goto(`/${locale}/traders`);
      await page.getByRole('button', { name: filters, exact: true }).click();
      await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
      await expectNoViolations(page);
    });
  }

  test('open filter sheet with an active chip has no violations', async ({ page }) => {
    await mockScanner(page);
    await page.setViewportSize({ width: 375, height: 667 });
    await page.goto('/en/traders');
    await page.getByRole('button', { name: /Filters/ }).click();
    await page.getByLabel('ROI from (%)').fill('20');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByTestId('filter-chips')).toBeVisible();
    await page.getByRole('button', { name: /Filters/ }).click();
    await expect(page.locator('[data-slot="sheet-content"]')).toBeVisible();
    await expectNoViolations(page);
  });
});
