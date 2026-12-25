import { test, expect, type BrowserContext, type Page } from '@playwright/test';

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

async function openFilters(page: Page) {
  await page.getByRole('button', { name: /Filters/ }).click();
}

async function applyFilters(page: Page) {
  await openFilters(page);
  await page.getByRole('button', { name: 'Apply', exact: true }).click();
}

// The global 401 policy reacts to any final 401 (including a fake seeded token
// hitting an unmocked endpoint), which opens the wallet modal and hides the
// page from role queries. Keep these flows deterministic with a disconnected
// Telegram mock and an empty open-access groups list; per-test routes win.
test.beforeEach(async ({ page }) => {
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
  await page.route('**/api/v1/trader-follows**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data: [] }),
    }),
  );
  await page.route('**/api/v1/traders/0x**', (route) =>
    route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        success: true,
        data: {
          registry: {
            wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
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
            wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
            venue: 'hyperliquid',
            venue_id: null,
            period: '30D',
            display_name: 'Smart Money',
          },
          period: '30D',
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
});

test.describe('Groups', () => {
  test('renders groups page title', async ({ page }) => {
    await page.goto('/en/groups');
    await expect(page.getByRole('heading', { name: 'Watchlist' })).toBeVisible();
  });

  test('renders create button', async ({ page }) => {
    await seedAuth(page);
    await page.goto('/en/groups');
    await expect(page.getByRole('button', { name: 'Create' }).first()).toBeVisible();
  });

  test('shows empty state when no groups', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      }),
    );
    await page.goto('/en/groups');
    await expect(page.getByText('No groups yet')).toBeVisible();
  });

  test('create group dialog opens and validates blank name', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      }),
    );
    await page.goto('/en/groups');
    await page.getByRole('button', { name: 'Create' }).first().click();
    await expect(page.getByText('Create group')).toBeVisible();

    await page.fill('#group-name', '   ');
    await page.getByRole('button', { name: 'Create' }).last().click();
    await expect(page.getByText('Group name is required')).toBeVisible();
  });

  test('lists groups from API', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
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
              description: 'desc',
              member_count: 2,
              is_favorite: false,
              account_value: 1000,
              unrealized_pnl: 10,
              roi: 0.05,
              volume: 500,
              open_positions: 1,
              win_rate: 0.5,
              updated_at: new Date().toISOString(),
              data_status: 'ready',
              partial: false,
              missing_wallets: 0,
            },
          ],
        }),
      }),
    );
    await page.goto('/en/groups');
    await expect(page.getByText('Main')).toBeVisible();
    const row = page.getByRole('row').filter({ hasText: 'Main' });
    await expect(row.getByRole('cell', { name: '2 0 followed' })).toBeVisible();
  });

  test('shows retry on API error', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ success: false, error: { code: 'INTERNAL', message: 'boom' } }),
      }),
    );
    await page.goto('/en/groups');
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
  });

  test('creates a group from the dialog', async ({ page }) => {
    await seedAuth(page);
    const created = {
      id: 'g2',
      user_id: 'u1',
      name: 'Alpha',
      description: 'first',
      member_count: 0,
    };
    let createdGroup: unknown = null;
    await page.route('**/api/v1/trader-groups**', (route) => {
      if (route.request().url().includes('/overview')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              total_groups: createdGroup ? 1 : 0,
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
        });
      }
      if (route.request().method() === 'POST') {
        createdGroup = {
          ...created,
          is_favorite: false,
          account_value: null,
          unrealized_pnl: null,
          roi: null,
          volume: null,
          open_positions: 0,
          win_rate: null,
          updated_at: new Date().toISOString(),
          data_status: 'empty',
          partial: false,
          missing_wallets: 0,
        };
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: createdGroup }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: createdGroup ? [createdGroup] : [],
          meta: { total: createdGroup ? 1 : 0, page: 1, total_pages: 1, limit: 20 },
        }),
      });
    });
    await page.goto('/en/groups');
    await page.getByRole('button', { name: 'Create' }).first().click();
    await page.fill('#group-name', 'Alpha');
    await page.fill('#group-description', 'first');
    await page.getByRole('button', { name: 'Create' }).last().click();
    await expect(page.getByText('Alpha')).toBeVisible();
    await expect(page.getByText('first')).toBeVisible();
  });

  test('edits a group name', async ({ page }) => {
    await seedAuth(page);
    let currentName = 'Main';
    const row = () => ({
      id: 'g1',
      user_id: 'u1',
      name: currentName,
      description: null,
      member_count: 0,
      is_favorite: false,
      account_value: null,
      unrealized_pnl: null,
      roi: null,
      volume: null,
      open_positions: 0,
      win_rate: null,
      updated_at: new Date().toISOString(),
      data_status: 'empty',
      partial: false,
      missing_wallets: 0,
    });
    await page.route('**/api/v1/trader-groups**', (route) => {
      if (route.request().url().includes('/overview')) {
        return route.fulfill({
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
              empty_groups: 1,
              as_of: new Date().toISOString(),
            },
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [row()],
          meta: { total: 1, page: 1, total_pages: 1, limit: 20 },
        }),
      });
    });
    await page.route('**/api/v1/trader-groups/g1', (route) => {
      if (route.request().method() === 'PATCH') currentName = 'Renamed';
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { ...row(), name: currentName } }),
      });
    });
    await page.goto('/en/groups');
    await expect(page.getByText('Main')).toBeVisible();
    await page.getByRole('button', { name: 'Edit Main' }).click();
    await expect(page.getByText('Edit group')).toBeVisible();
    await page.fill('#group-name', 'Renamed');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByText('Renamed')).toBeVisible();
  });

  test('delete confirmation states membership consequence', async ({ page }) => {
    await seedAuth(page);
    let deleted = false;
    const row = () => ({
      id: 'g1',
      user_id: 'u1',
      name: 'Main',
      description: null,
      member_count: 3,
      is_favorite: false,
      account_value: null,
      unrealized_pnl: null,
      roi: null,
      volume: null,
      open_positions: 0,
      win_rate: null,
      updated_at: new Date().toISOString(),
      data_status: 'ready',
      partial: false,
      missing_wallets: 0,
    });
    await page.route('**/api/v1/trader-groups**', (route) => {
      if (route.request().url().includes('/overview')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              total_groups: deleted ? 0 : 2,
              unique_wallets: 0,
              account_value: null,
              unrealized_pnl: null,
              partial: false,
              missing_wallets: 0,
              stale_groups: 0,
              empty_groups: deleted ? 1 : 0,
              as_of: new Date().toISOString(),
            },
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: deleted ? [] : [row()],
          meta: { total: deleted ? 0 : 1, page: 1, total_pages: 1, limit: 20 },
        }),
      });
    });
    await page.route('**/api/v1/trader-groups/g1', (route) => {
      if (route.request().method() === 'DELETE') deleted = true;
      return route.fulfill({ status: 204, body: '' });
    });
    await page.goto('/en/groups');
    await expect(page.getByText('Main')).toBeVisible();
    await page.getByRole('button', { name: 'Delete Main' }).click();
    await expect(page.getByText(/only membership is removed/)).toBeVisible();
    await page
      .locator('[data-slot="dialog-content"]')
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(page.getByText('Main')).toHaveCount(0);
  });
});

test.describe('Group Detail Membership', () => {
  const mockGroup = {
    id: 'g1',
    user_id: 'u1',
    name: 'Main',
    description: 'desc',
    member_count: 1,
  };

  const mockMember = {
    group_id: 'g1',
    venue_id: null,
    venue: 'hyperliquid',
    wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
    display_name: 'Smart Money',
    note: 'watch',
    metrics: {
      wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
      venue: 'hyperliquid',
      venue_id: null,
      period: '30D',
      display_name: 'Smart Money',
      pnl: 100,
      realized_pnl: 100,
      roi: 12.5,
      win_rate: 60,
      volume: 5000,
      trade_count: 20,
      profit_factor: 1.5,
      max_drawdown_pct: null,
      long_count: 10,
      long_wins: 6,
      short_count: 10,
      short_wins: 6,
      gross_profit: null,
      gross_loss: null,
      avg_trade_pnl: null,
      avg_holding_time_sec: null,
      last_trade_at: null,
      data_status: 'ready',
      is_partial: false,
      metrics_as_of: null,
      calculation_version: 1,
    },
  };

  const mockGroupStats = {
    period: '30D',
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-31T00:00:00Z',
    as_of: '2026-01-31T00:00:00Z',
    evaluated_at: '2026-01-31T00:00:00Z',
    data_status: 'ready',
    partial: false,
    members_total: 1,
    members_with_data: 1,
    missing_wallets: 0,
    account_value: 10000,
    total_notional: 5000,
    unrealized_pnl: 120,
    realized_pnl: 480,
    funding: -10,
    roi: 0.048,
    win_count: 4,
    loss_count: 2,
    breakeven_count: 0,
    trade_count: 12,
    win_rate: 0.667,
    volume: 250000,
    profit_factor: 1.8,
    max_drawdown_pct: 6.5,
    open_positions: 3,
    definitions_version: 1,
    roi_coverage: { with_data: 1, total: 1 },
    window_days: 30,
  };

  const mockPerformance = (period: string | null) => ({
    period: period ?? '30D',
    granularity: 'daily',
    from: '2026-01-01T00:00:00Z',
    to: '2026-01-31T00:00:00Z',
    partial: false,
    missing_wallets: 0,
    insufficient_data: false,
    metric_availability: { account_value: true, cumulative_realized_pnl: true, roi: true },
    points: [
      {
        t: '2026-01-01T00:00:00Z',
        account_value: 1000,
        cumulative_realized_pnl: 0,
        roi_index: 100,
      },
      {
        t: '2026-01-31T00:00:00Z',
        account_value: 1500,
        cumulative_realized_pnl: 500,
        roi_index: 150,
      },
    ],
  });

  async function mockStatsAndPerformance(page: Page) {
    await page.route('**/api/v1/trader-groups/g1/stats*', (route) => {
      const period = new URL(route.request().url()).searchParams.get('period');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { ...mockGroupStats, period: period ?? '30D' },
        }),
      });
    });
    await page.route('**/api/v1/trader-groups/g1/performance*', (route) => {
      const period = new URL(route.request().url()).searchParams.get('period');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockPerformance(period) }),
      });
    });
  }

  async function mockDetail(page: Page, members: unknown[]) {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups/g1', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockGroup }),
      }),
    );
    await mockStatsAndPerformance(page);
    await page.route('**/api/v1/trader-groups/g1/members*', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: members }),
      }),
    );
  }

  test('renders one unified page without tabs and period refetches stats, chart, members', async ({
    page,
  }) => {
    await seedAuth(page);
    const statsPeriods: (string | null)[] = [];
    const performancePeriods: (string | null)[] = [];
    const memberPeriods: (string | null)[] = [];
    await page.route('**/api/v1/trader-groups/g1', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockGroup }),
      }),
    );
    await page.route('**/api/v1/trader-groups/g1/stats*', (route) => {
      const period = new URL(route.request().url()).searchParams.get('period');
      statsPeriods.push(period);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { ...mockGroupStats, period: period ?? '30D' },
        }),
      });
    });
    await page.route('**/api/v1/trader-groups/g1/performance*', (route) => {
      const period = new URL(route.request().url()).searchParams.get('period');
      performancePeriods.push(period);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: mockPerformance(period) }),
      });
    });
    await page.route('**/api/v1/trader-groups/g1/members*', (route) => {
      const period = new URL(route.request().url()).searchParams.get('period');
      memberPeriods.push(period);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockMember] }),
      });
    });
    await page.goto('/en/groups/g1');
    await expect(page.getByRole('heading', { name: 'Overview' })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Members/ })).toBeVisible();
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await expect(page.getByRole('tablist')).toHaveCount(0);
    await expect(page.getByRole('tab')).toHaveCount(0);
    await expect(page.getByRole('heading', { name: /Exposure/i })).toHaveCount(0);
    await expect.poll(() => statsPeriods[statsPeriods.length - 1]).toBe('30D');
    await expect.poll(() => performancePeriods[performancePeriods.length - 1]).toBe('30D');
    await expect.poll(() => memberPeriods[memberPeriods.length - 1]).toBe('30D');

    await page.getByRole('button', { name: '7D' }).click();
    await expect.poll(() => statsPeriods[statsPeriods.length - 1]).toBe('7D');
    await expect.poll(() => performancePeriods[performancePeriods.length - 1]).toBe('7D');
    await expect.poll(() => memberPeriods[memberPeriods.length - 1]).toBe('7D');
    await expect(page.getByText('0x1234...5678')).toBeVisible();
  });

  test('lists member wallets automatically', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    await page.goto('/en/groups/g1');
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await expect(page.getByText('+12.50%')).toBeVisible();
  });

  test('opens wallet detail in a new tab when a member row is clicked', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    await page.goto('/en/groups/g1');
    const pagePromise = page.context().waitForEvent('page');
    await page.getByText('0x1234...5678').click();
    const detail = await pagePromise;
    await expect(detail).toHaveURL(
      `/en/traders/${mockMember.wallet_address}?venue=${mockMember.venue}`,
    );
    await expect(page).toHaveURL('/en/groups/g1');
  });

  test('shows display name and note', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    await page.goto('/en/groups/g1');
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect(page.getByText('watch', { exact: true })).toBeVisible();
  });

  test('shows empty state when there are no members', async ({ page }) => {
    await mockDetail(page, []);
    await page.goto('/en/groups/g1');
    await expect(page.getByText('No members yet')).toBeVisible();
  });

  test('removes a member and refetches', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    let deletes = 0;
    await page.route('**/api/v1/trader-groups/g1/members*', (route) => {
      if (route.request().method() === 'DELETE') {
        deletes += 1;
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { removed: 1 } }),
        });
      }
      return route.fallback();
    });
    await page.goto('/en/groups/g1');
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await page.getByRole('button', { name: 'Remove member' }).click();
    await expect.poll(() => deletes).toBe(1);
  });

  test('links to global scanner', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    await page.goto('/en/groups/g1');
    await expect(page.getByRole('link', { name: /Scan for more wallets/ })).toHaveAttribute(
      'href',
      /\/traders\?group=g1/,
    );
  });

  test('edits member note inline', async ({ page }) => {
    await mockDetail(page, [mockMember]);
    let patched: Record<string, unknown> | null = null;
    let gets = 0;
    await page.route('**/api/v1/trader-groups/g1/members*', (route) => {
      if (route.request().method() === 'PATCH') {
        patched = JSON.parse(route.request().postData() || '{}');
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { updated: 1 } }),
        });
      }
      gets += 1;
      return route.fallback();
    });
    await page.goto('/en/groups/g1');
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await page
      .getByRole('button', { name: 'Edit member 0x1234567890abcdef1234567890abcdef12345678' })
      .click();
    await page.getByLabel(/Note 0x1234/).fill('top trader');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect
      .poll(() => Promise.resolve(patched))
      .toEqual({
        members: [
          {
            venue: 'hyperliquid',
            wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
            note: 'top trader',
          },
        ],
      });
    await expect.poll(() => Promise.resolve(gets)).toBeGreaterThan(1);
  });

  test('full flow: add two members, remove one updates count', async ({ page }) => {
    await seedAuth(page);
    await mockStatsAndPerformance(page);
    const first = { ...mockMember, wallet_address: '0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa' };
    const second = { ...mockMember, wallet_address: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' };
    let members = [first, second];
    await page.route('**/api/v1/trader-groups/g1', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: { ...mockGroup, member_count: members.length },
        }),
      }),
    );
    await page.route('**/api/v1/trader-groups/g1/members*', (route) => {
      if (route.request().method() === 'DELETE') {
        const body = JSON.parse(route.request().postData() || '{}');
        const gone = (body.members ?? []).map((m: { wallet_address: string }) => m.wallet_address);
        members = members.filter((m) => !gone.includes(m.wallet_address));
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ success: true, data: { removed: gone.length } }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: members }),
      });
    });
    await page.goto('/en/groups/g1');
    await expect(page.getByText('0xaaaa...aaaa')).toBeVisible();
    await expect(page.getByText('0xbbbb...bbbb')).toBeVisible();
    const row = page.getByText('0xaaaa...aaaa').locator('xpath=ancestor::tr[1]');
    await row.getByRole('button', { name: 'Remove member' }).click();
    await expect(page.getByText('0xaaaa...aaaa')).not.toBeVisible();
    await expect(page.getByText('0xbbbb...bbbb')).toBeVisible();
  });
});

test.describe('Wallet Scanner', () => {
  const mockTrader = {
    wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
    venue: 'hyperliquid',
    venue_id: null,
    period: '30D',
    display_name: 'Smart Money',
    pnl: 12345.67,
    realized_pnl: 12345.67,
    roi: 12.5,
    win_rate: 66.66,
    volume: 1000000,
    trade_count: 42,
    profit_factor: 1.85,
    max_drawdown_pct: null,
    long_count: 28,
    long_wins: 20,
    short_count: 14,
    short_wins: 6,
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

  async function mockGroupsRoute(page: Page, groups: unknown[] = []) {
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: groups }),
      }),
    );
  }

  test('renders scanner filters and scans to list', async ({ page }) => {
    await seedAuth(page);
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await expect(page.getByRole('button', { name: /Filters/ })).toBeVisible();
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect.poll(() => bodies.length).toBe(1);
    expect(bodies[0]).toMatchObject({
      venue: 'hyperliquid',
      period: '30D',
      sort_by: 'pnl',
      sort_direction: 'desc',
    });
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await expect.poll(() => bodies.length).toBe(2);
    expect(bodies[1]).toMatchObject({
      venue: 'hyperliquid',
      period: '30D',
      sort_by: 'pnl',
      sort_direction: 'desc',
    });
  });

  test('invalid min/max blocks search without API call', async ({ page }) => {
    await seedAuth(page);
    let apiCalled = false;
    await page.route('**/api/v1/traders/search', (route) => {
      apiCalled = true;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await expect(page.getByText('No traders found')).toBeVisible();
    apiCalled = false;
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('5');
    await page.getByLabel('ROI to (%)').fill('1');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('Min must be less than or equal to max')).toBeVisible();
    expect(apiCalled).toBe(false);
  });

  test('non-numeric filter blocks search without API call', async ({ page }) => {
    await seedAuth(page);
    let apiCalled = false;
    await page.route('**/api/v1/traders/search', (route) => {
      apiCalled = true;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await expect(page.getByText('No traders found')).toBeVisible();
    apiCalled = false;
    await openFilters(page);
    await page.getByLabel('PnL from ($)').fill('abc');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('Filter value must be a valid number')).toBeVisible();
    expect(apiCalled).toBe(false);
  });

  test('header click sorts desc then asc', async ({ page }) => {
    await seedAuth(page);
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    expect(bodies[1]).toMatchObject({ sort_by: 'pnl', sort_direction: 'desc' });
    await page
      .getByRole('columnheader', { name: 'PnL' })
      .getByRole('button', { name: 'PnL' })
      .click();
    await expect.poll(() => bodies[bodies.length - 1]?.sort_direction).toBe('asc');
    expect(bodies[bodies.length - 1]).toMatchObject({ sort_by: 'pnl', sort_direction: 'asc' });
  });

  test('numbered pagination replaces rows without duplicates', async ({ page }) => {
    await seedAuth(page);
    const bodies: Record<string, unknown>[] = [];
    const second = { ...mockTrader, wallet_address: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' };
    await page.route('**/api/v1/traders/search', (route) => {
      const body = JSON.parse(route.request().postData() || '{}');
      bodies.push(body);
      const requestedPage = typeof body.page === 'number' ? body.page : 1;
      const data = requestedPage === 2 ? [second] : [mockTrader];
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data,
          meta: { page: requestedPage, total: 2, total_pages: 2 },
        }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await page.getByRole('button', { name: 'Page 2' }).click();
    await expect(page.getByText('0xbbbb...bbbb')).toBeVisible();
    expect(bodies[bodies.length - 1]).toMatchObject({ page: 2 });
    await expect(page.getByText('0x1234...5678')).toHaveCount(0);
    await expect(page).toHaveURL(/page=2/);
  });

  test('empty state offers reset filters', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [], meta: {} }),
      }),
    );
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('99');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('No traders found')).toBeVisible();
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('');
  });

  test('API error shows retry and recovers', async ({ page }) => {
    await seedAuth(page);
    let calls = 0;
    await page.route('**/api/v1/traders/search', (route) => {
      calls += 1;
      if (calls <= 2) {
        return route.fulfill({
          status: 500,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, error: { code: 'INTERNAL', message: 'boom' } }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('An error occurred, please try again')).toBeVisible();
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Smart Money')).toBeVisible();
  });

  test('add to group opens modal with selected traders', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      }),
    );
    await mockGroupsRoute(page, [{ id: 'g1', name: 'Main', member_count: 0 }]);
    await page.route('**/api/v1/trader-groups/g1/members', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { added: 1 } }),
      }),
    );
    await page.goto('/en/traders');
    await applyFilters(page);
    await page.getByLabel('Select 0x1234567890abcdef1234567890abcdef12345678').click();
    await page.getByRole('button', { name: 'Add to group', exact: true }).first().click();
    await expect(page.getByText('Add wallets to group')).toBeVisible();
    await expect(page.locator('[data-slot="dialog-content"]').getByText('Main')).toBeVisible();
    await page.locator('[data-slot="dialog-content"]').getByRole('radio', { name: /Main/ }).click();
    await page
      .locator('[data-slot="dialog-content"]')
      .getByRole('button', { name: 'Add 1' })
      .click();
    await expect(page.locator('[data-slot="dialog-content"]').getByText('Added 1')).toBeVisible();
  });

  test('scan works without connecting wallet', async ({ page }) => {
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      }),
    );
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await expect(page.getByLabel('Group')).toHaveCount(0);
  });

  test('save search persists across reload and re-applies filters', async ({ page }) => {
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      }),
    );
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: '7D' }).click();
    // Saved searches now live inside the filter sheet (Phase 5B).
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('30');
    await page.getByRole('button', { name: 'Save search' }).click();
    await page.getByLabel('Search name').fill('My 7D');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(page.getByRole('button', { name: 'My 7D', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'My 7D', exact: true }).click();
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Period' }).getByRole('button', { name: '7D' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/roi_min=30/);

    await page.reload();
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await openFilters(page);
    await expect(page.getByRole('button', { name: 'My 7D', exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'My 7D', exact: true }).click();
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('30');
  });

  test('URL state restores filters on refresh', async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders?period=7D&roi_min=30&sort_by=roi');
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect(
      page.getByRole('group', { name: 'Period' }).getByRole('button', { name: '7D' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('30');
    expect(bodies[0]).toMatchObject({ period: '7D', roi_min: 30, sort_by: 'roi' });
  });

  test('search sends venue and period params', async ({ page }) => {
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await page.getByRole('group', { name: 'Period' }).getByRole('button', { name: '7D' }).click();
    await applyFilters(page);
    await expect(page.getByText('0x1234...5678')).toBeVisible();
    expect(bodies[bodies.length - 1]).toMatchObject({ venue: 'hyperliquid', period: '7D' });
  });

  test('browser back restores the previous search', async ({ page }) => {
    await seedAuth(page);
    const bodies: Record<string, unknown>[] = [];
    await page.route('**/api/v1/traders/search', (route) => {
      bodies.push(JSON.parse(route.request().postData() || '{}'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('10');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect(page).toHaveURL(/roi_min=10/);
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('50');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect.poll(() => bodies.length).toBe(3);
    await expect(page).toHaveURL(/roi_min=50/);
    await page.goBack();
    await expect(page).toHaveURL(/roi_min=10/);
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('10');
    await expect.poll(() => bodies.length).toBe(4);
    expect(bodies[3]).toMatchObject({ roi_min: 10 });
    await expect(page.getByText('Smart Money')).toBeVisible();
  });

  test('network failure keeps filters and retry recovers', async ({ page }) => {
    await seedAuth(page);
    let failsLeft = 2;
    await page.route('**/api/v1/traders/search', (route) => {
      if (failsLeft > 0) {
        failsLeft -= 1;
        return route.abort('failed');
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [mockTrader], meta: {} }),
      });
    });
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('10');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('An error occurred, please try again')).toBeVisible();
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('10');
    // Filters are now a modal overlay, so close it before retrying the
    // page-level request. The draft is preserved in component state.
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Retry' }).click();
    await expect(page.getByText('Smart Money')).toBeVisible();
  });

  test('stale rows stay inspectable', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [{ ...mockTrader, data_status: 'stale' }],
          meta: {},
        }),
      }),
    );
    await mockGroupsRoute(page);
    await page.goto('/en/traders');
    await applyFilters(page);
    await expect(page.getByText('Smart Money')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Stale' })).toBeVisible();
  });
});

test.describe('Trader Detail', () => {
  const mockDetail = {
    registry: {
      wallet_address: '0x1234567890abcdef1234567890abcdef12345678',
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
    },
    period: '30D',
  };

  function mockDetailRoute(
    target: Page | BrowserContext,
    data: unknown,
    onDetail?: (period: string | null) => void,
  ) {
    return target.route('**/api/v1/traders/0x**', (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith('/positions')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: {
              summary: { account_value: 0, total_ntl_pos: 0, total_margin_used: 0, as_of: null },
              positions: [],
              data_status: 'ready',
              as_of: null,
            },
          }),
        });
      }
      if (url.pathname.endsWith('/balances')) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { balances: [], data_status: 'ready', as_of: null },
          }),
        });
      }
      onDetail?.(url.searchParams.get('period'));
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data }),
      });
    });
  }

  test('opens detail from row and returns with filters preserved', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/traders/search', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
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
            },
          ],
          meta: {},
        }),
      }),
    );
    await mockDetailRoute(page, mockDetail);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      }),
    );
    await page.goto('/en/traders');
    await openFilters(page);
    await page.getByLabel('ROI from (%)').fill('25');
    await page.getByRole('button', { name: 'Apply', exact: true }).click();
    await expect(page.getByText('Smart Money')).toBeVisible();
    const ctx = page.context();
    const fulfill = (data: unknown) => ({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, data }),
    });
    const user = {
      id: 'u1',
      email: 't@t.com',
      role: 'user',
      status: 'active',
      created_at: '',
    };
    const trader = {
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
    await ctx.route('**/api/v1/auth/me', (route) => route.fulfill(fulfill(user)));
    await ctx.route('**/api/v1/auth/refresh', (route) =>
      route.fulfill(
        fulfill({ access_token: 'test-token', expires_at: Date.now() + 3_600_000, user }),
      ),
    );
    await ctx.route('**/api/v1/trader-follows**', (route) => route.fulfill(fulfill([])));
    await ctx.route('**/api/v1/trader-groups**', (route) => route.fulfill(fulfill([])));
    await ctx.route('**/api/v1/telegram/status', (route) =>
      route.fulfill(
        fulfill({
          connected: false,
          tg_username: null,
          locale: 'en',
          status: 'disconnected',
          groups_enabled: 0,
        }),
      ),
    );
    await ctx.route('**/api/v1/public/features', (route) =>
      route.fulfill(fulfill({ copy_trade_enabled: true })),
    );
    await ctx.route('**/api/v1/traders/search', (route) =>
      route.fulfill({ ...fulfill([trader]), contentType: 'application/json' }),
    );
    await mockDetailRoute(ctx, mockDetail);
    const [detail] = await Promise.all([
      ctx.waitForEvent('page'),
      page
        .getByRole('row')
        .filter({ hasText: 'Smart Money' })
        .getByText('Smart Money', { exact: true })
        .click(),
    ]);
    await expect(detail).toHaveURL(/\/traders\/0x[0-9a-f]+/i, { timeout: 15000 });
    await expect(detail.getByRole('heading', { name: 'Smart Money' })).toBeVisible();
    await expect(detail.getByRole('img', { name: 'Leaderboard' })).toBeVisible();
    await detail.getByRole('button', { name: 'Back to scanner' }).click();
    await expect(detail).toHaveURL(/\/traders(\?|$)/);
    await expect(detail.getByText('Smart Money')).toBeVisible();
    await detail.close();
    await openFilters(page);
    await expect(page.getByLabel('ROI from (%)')).toHaveValue('25');
    await expect(page.getByText('0x1234...5678')).toBeVisible();
  });

  test('detail period tabs refetch with the new period', async ({ page }) => {
    const periods: (string | null)[] = [];
    await mockDetailRoute(page, mockDetail, (period) => periods.push(period));
    await page.goto('/en/traders/0x1234567890abcdef1234567890abcdef12345678');
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();
    await page.getByRole('button', { name: '7D' }).click();
    await expect.poll(() => periods[periods.length - 1]).toBe('7D');
  });

  test('detail shows not found on 404', async ({ page }) => {
    await page.route('**/api/v1/traders/0x*', (route) =>
      route.fulfill({
        status: 404,
        contentType: 'application/json',
        body: JSON.stringify({
          success: false,
          error: { code: 'COMMON-903', message: 'trader not found' },
        }),
      }),
    );
    await page.goto('/en/traders/0x1234567890abcdef1234567890abcdef12345678');
    await expect(page.getByText('Trader not found')).toBeVisible();
  });

  test('detail follow supports inline group creation', async ({ page }) => {
    await seedAuth(page);
    await mockDetailRoute(page, mockDetail);
    let followBody: Record<string, unknown> | null = null;
    await page.route('**/api/v1/trader-follows/hyperliquid/0x**', (route) => {
      const req = route.request();
      if (req.method() === 'GET') {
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
            },
          }),
        });
      }
      followBody = JSON.parse(req.postData() || '{}');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: { followed: 1, skipped: 0 } }),
      });
    });
    await page.route('**/api/v1/trader-groups**', (route) => {
      if (route.request().method() === 'POST') {
        return route.fulfill({
          status: 201,
          contentType: 'application/json',
          body: JSON.stringify({
            success: true,
            data: { id: 'g9', user_id: 'u1', name: 'Fresh', description: null, member_count: 0 },
          }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data: [] }),
      });
    });
    await page.goto('/en/traders/0x1234567890abcdef1234567890abcdef12345678');
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();
    await page.getByRole('button', { name: 'Follow', exact: true }).click();
    const dialog = page.locator('[data-slot="dialog-content"]');
    await expect(dialog.getByText('Choose a group')).toBeVisible();
    await dialog.getByPlaceholder('New group name').fill('Fresh');
    await dialog.getByRole('button', { name: 'Create new group' }).click();
    await expect.poll(() => followBody).not.toBeNull();
    expect(followBody).toMatchObject({ group_id: 'g9' });
    await expect(dialog).not.toBeVisible();
  });

  test('error detail stays inspectable (live: no stale state)', async ({ page }) => {
    await mockDetailRoute(page, {
      ...mockDetail,
      metrics: { ...mockDetail.metrics, data_status: 'error', is_partial: true },
    });
    await page.goto('/en/traders/0x1234567890abcdef1234567890abcdef12345678');
    await expect(page.getByRole('heading', { name: 'Smart Money' })).toBeVisible();
    await expect(page.getByText(/Stale/)).toHaveCount(0);
    await expect(page.getByText('Error').first()).toBeVisible();
    await expect(page.getByText(/Partial data/)).toBeVisible();
  });
});

test.describe('Group Compare', () => {
  test('compare page renders selected groups', async ({ page }) => {
    await seedAuth(page);
    await page.route('**/api/v1/trader-groups**', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: [
            {
              id: 'g1',
              name: 'Alpha',
              member_count: 1,
              is_favorite: false,
              account_value: 100,
              unrealized_pnl: 1,
              roi: 0.1,
              volume: 10,
              open_positions: 1,
              win_rate: 0.5,
              updated_at: new Date().toISOString(),
              data_status: 'ready',
              partial: false,
              missing_wallets: 0,
            },
            {
              id: 'g2',
              name: 'Beta',
              member_count: 1,
              is_favorite: false,
              account_value: 200,
              unrealized_pnl: 2,
              roi: 0.2,
              volume: 20,
              open_positions: 2,
              win_rate: 0.6,
              updated_at: new Date().toISOString(),
              data_status: 'ready',
              partial: false,
              missing_wallets: 0,
            },
          ],
          meta: { total: 2, page: 1, total_pages: 1, limit: 20 },
        }),
      }),
    );
    await page.route('**/api/v1/trader-groups/compare', (route) =>
      route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: {
            period: '30D',
            groups: [
              {
                id: 'g1',
                name: 'Alpha',
                member_count: 1,
                stats: {
                  period: '30D',
                  from: '2026-10-01',
                  to: '2026-11-01',
                  as_of: new Date().toISOString(),
                  data_status: 'ready',
                  partial: false,
                  members_total: 1,
                  members_with_data: 1,
                  missing_wallets: 0,
                  account_value: 100,
                  total_notional: 50,
                  unrealized_pnl: 1,
                  realized_pnl: 2,
                  roi: 0.1,
                  win_rate: 0.5,
                  volume: 10,
                  profit_factor: 1.5,
                  max_drawdown_pct: 5,
                  open_positions: 1,
                  trade_count: 3,
                  definitions_version: 1,
                },
              },
              {
                id: 'g2',
                name: 'Beta',
                member_count: 1,
                stats: {
                  period: '30D',
                  from: '2026-10-01',
                  to: '2026-11-01',
                  as_of: new Date().toISOString(),
                  data_status: 'ready',
                  partial: false,
                  members_total: 1,
                  members_with_data: 1,
                  missing_wallets: 0,
                  account_value: 200,
                  total_notional: 60,
                  unrealized_pnl: 2,
                  realized_pnl: 3,
                  roi: 0.2,
                  win_rate: 0.6,
                  volume: 20,
                  profit_factor: 1.6,
                  max_drawdown_pct: 4,
                  open_positions: 2,
                  trade_count: 4,
                  definitions_version: 1,
                },
              },
            ],
            series: [
              {
                group_id: 'g1',
                points: [
                  { t: '2026-10-01T00:00:00Z', roi_index: 100 },
                  { t: '2026-11-01T00:00:00Z', roi_index: 110 },
                ],
              },
              {
                group_id: 'g2',
                points: [
                  { t: '2026-10-01T00:00:00Z', roi_index: 100 },
                  { t: '2026-11-01T00:00:00Z', roi_index: 120 },
                ],
              },
            ],
            overlap: { pairwise: [] },
            warnings: [],
            as_of: new Date().toISOString(),
          },
        }),
      }),
    );
    await page.goto('/en/groups/compare');
    await page.getByLabel('Alpha').check();
    await page.getByLabel('Beta').check();
    await page.getByRole('button', { name: 'Compare' }).click();
    await expect(page.getByRole('columnheader', { name: 'Alpha' })).toBeVisible();
    await expect(page.getByRole('columnheader', { name: 'Beta' })).toBeVisible();
  });
});
