import { test, expect, type Page } from '@playwright/test';

async function seedAuth(page: Page) {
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
}

async function mockTelegramConnected(page: Page) {
  await page.route('**/api/v1/telegram/status', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          connected: true,
          tg_username: 'johndoe',
          locale: 'en',
          status: 'active',
          groups_enabled: 1,
        },
      }),
    }),
  );
}

test.describe('Settings notification preferences', () => {
  test('Alerts tab shows Telegram badge and persists a toggled preference', async ({ page }) => {
    await seedAuth(page);
    await mockTelegramConnected(page);

    const prefs = {
      liquidation_warnings: true,
      order_algo_fills: true,
      deposits_withdrawals: true,
      updated_at: '2026-12-04T00:00:00Z',
    };
    const patches: Record<string, unknown>[] = [];
    await page.route('**/api/v1/notification-preferences', (route) => {
      if (route.request().method() === 'PATCH') {
        const body = JSON.parse(route.request().postData() || '{}');
        patches.push(body);
        Object.assign(prefs, body);
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: prefs }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: prefs }),
      });
    });

    await page.goto('/en/settings');
    await expect(page.getByRole('tab', { name: 'Preferences' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Alerts' })).toBeVisible();
    await expect(page.getByRole('tab', { name: 'Sounds' })).toHaveCount(0);

    await page.getByRole('tab', { name: 'Alerts' }).click();
    await expect(page.getByText('TELEGRAM ONLY')).toBeVisible();

    const toggle = page.getByRole('switch', { name: 'Liquidation warnings' });
    await expect(toggle).toBeChecked();
    await toggle.click();

    await expect.poll(() => patches.length).toBe(1);
    expect(patches[0]).toEqual({ liquidation_warnings: false });
    await expect(toggle).not.toBeChecked();
  });
});

test.describe('Follow group selector', () => {
  test('following from the wallet header opens the selector and sends group_id', async ({
    page,
  }) => {
    await seedAuth(page);
    await mockTelegramConnected(page);

    const wallet = '0x1234567890abcdef1234567890abcdef12345678';
    const detail = {
      registry: {
        wallet_address: wallet,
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
      metrics: null,
      period: '30D',
    };

    const putBodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/trader-follows/hyperliquid/**', (route) => {
      if (route.request().method() === 'PUT') {
        putBodies.push(JSON.parse(route.request().postData() || '{}'));
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { followed: 1, skipped: 0 } }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            is_followed: false,
            notify_enabled: false,
            alias: null,
            display_name: 'Smart Money',
            in_groups: [],
            telegram_connected: true,
          },
        }),
      });
    });

    await page.route('**/api/v1/trader-groups', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'g1',
              user_id: 'u1',
              name: 'Main',
              description: null,
              member_count: 1,
              notify_enabled: false,
            },
          ],
        }),
      }),
    );

    await page.route('**/api/v1/traders/0x*/positions*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { summary: null, positions: [], data_status: 'ready', as_of: null },
        }),
      }),
    );
    await page.route('**/api/v1/traders/0x*/performance*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { period: '30D', metrics: null, equity: [] },
        }),
      }),
    );
    await page.route('**/api/v1/traders/0x*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: detail }),
      }),
    );

    await page.goto(`/en/traders/${wallet}`);
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();

    await page.getByRole('button', { name: 'Follow' }).click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog.getByText('Choose a group')).toBeVisible();

    // No default target: nothing is followed until a group is tapped.
    const mainGroup = dialog.getByRole('button', { name: /Main/ });
    await expect(mainGroup).toBeVisible();
    expect(putBodies).toHaveLength(0);

    await mainGroup.click();

    await expect.poll(() => putBodies.length).toBe(1);
    expect(putBodies[0]).toMatchObject({ group_id: 'g1' });
  });
});
