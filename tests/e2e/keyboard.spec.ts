import { test, expect, type Page } from '@playwright/test';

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

async function applyFilters(page: Page) {
  await page.getByRole('button', { name: 'Filters', exact: true }).click();
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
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
}

async function mockGroups(page: Page) {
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

async function mockScanner(page: Page) {
  await page.route('**/api/v1/traders/search', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [TRADER], meta: {} }),
    }),
  );
  await page.route('**/api/v1/trader-groups', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
}

test.describe('Keyboard', () => {
  test('tab reaches all filter controls in order', async ({ page }) => {
    await mockScanner(page);
    await page.goto('/en/traders');
    await page.locator('body').click();
    const seen: string[] = [];
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.press('Tab');
      const label = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        if (!el) return '';
        if (el === document.body || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(el.tagName)) return '';
        const labelledBy = el.closest('label');
        const legend = labelledBy?.querySelector('span')?.textContent;
        if (legend) return legend.trim();
        const out = (
          el.getAttribute('aria-label') ||
          (el as HTMLInputElement).placeholder ||
          el.textContent ||
          ''
        ).trim();
        return out.length > 40 ? '' : out;
      });
      seen.push(label);
    }
    // Venue is a focusable dropdown in the current toolbar.
    expect(seen).toContain('Venue');
    // Search/Reset moved into the filter sheet (Phase 5), so they are not in the
    // closed-sheet tab order. Only the header controls remain reachable.
    // The scanner no longer has a group picker, so Group is absent.
    for (const expected of ['1D', 'Filters']) {
      expect(seen).toContain(expected);
    }
    expect(seen).not.toContain('Group');
    expect(seen).not.toContain('Search');
    expect(seen).not.toContain('Reset');
    expect(seen.indexOf('1D')).toBeLessThan(seen.indexOf('Filters'));
  });

  test('sort header activates with Enter', async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await mockScanner(page);
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [TRADER], meta: {} }),
      });
    });
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    await page
      .getByRole('columnheader', { name: 'PnL' })
      .getByRole('button', { name: 'PnL' })
      .focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => bodies.length).toBe(3);
    expect(bodies[2]).toMatchObject({ sort_direction: 'asc' });
  });

  test('dialog traps focus and closes with Escape', async ({ page }) => {
    await seedAuth(page);
    await mockGroups(page);
    await page.goto('/en/groups');
    await page.getByRole('button', { name: 'Create' }).first().click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog.getByText('Create group')).toBeVisible();
    for (let i = 0; i < 20; i += 1) {
      await page.keyboard.press('Tab');
      // Focus guards settle on the next animation frame; poll for the outcome.
      await expect
        .poll(
          () =>
            page.evaluate(() => {
              const el = document.activeElement as HTMLElement | null;
              if (!el) return false;
              return !!el.closest('[data-slot="dialog-content"]');
            }),
          { timeout: 2000 },
        )
        .toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
  });

  test('filter sheet closes with Escape and returns focus to the header Filters button', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 375, height: 900 });
    await mockScanner(page);
    await page.goto('/en/traders');
    const filters = page.getByRole('button', { name: 'Filters', exact: true });
    await filters.focus();
    await filters.click();
    const sheet = page.locator('[data-slot="sheet-content"]');
    await expect(sheet).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(sheet).not.toBeVisible();
    await expect(filters).toBeFocused();
  });

  test.describe('narrow viewport', () => {
    test.use({ viewport: { width: 640, height: 900 } });

    test('mobile list renders without page overflow', async ({ page }) => {
      await mockScanner(page);
      await page.goto('/en/traders');
      await applyFilters(page);
      await expect(
        page.getByRole('list', { name: 'Trader Scanner' }).getByText('Smart Money'),
      ).toBeVisible();
      const overflow = await page.evaluate(() => {
        const doc = document.scrollingElement as HTMLElement;
        return { pageOverflow: doc.scrollWidth - doc.clientWidth };
      });
      expect(overflow.pageOverflow).toBeLessThanOrEqual(1);
    });
  });
});
