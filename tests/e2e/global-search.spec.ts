import { test, expect, type Page, type Route } from '@playwright/test';

const PLACEHOLDER = 'Search wallets and markets...';

const wallet = {
  address: '0x1234567890abcdef1234567890abcdef12345678',
  display_name: 'Smart Money',
  venue: 'hyperliquid',
  venues: [
    { code: 'hyperliquid', name: 'Hyperliquid' },
    { code: 'binance', name: 'Binance' },
  ],
  match: 'address_prefix',
};

const market = {
  venue: 'hyperliquid',
  venue_name: 'Hyperliquid',
  market: 'BTC',
  base_asset: 'BTC',
  canonical_symbol: 'BTCUSD',
  instrument_type: 'PERP',
  watched: true,
  match: 'exact_symbol',
};

function emptyMeta() {
  return { page: 1, total: 0, total_pages: 1, limit: 20 };
}

async function fulfillJson(route: Route, body: unknown, status = 200) {
  await route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify(body),
  });
}

async function prepare(page: Page) {
  await page.route('**/api/v1/auth/refresh', (route) =>
    fulfillJson(
      route,
      { success: false, error: { code: 'UNAUTHORIZED', message: 'no session' } },
      401,
    ),
  );
  await page.route('**/api/v1/auth/me', (route) =>
    fulfillJson(
      route,
      { success: false, error: { code: 'UNAUTHORIZED', message: 'no session' } },
      401,
    ),
  );
  await page.route('**/api/v1/traders/search', (route) =>
    fulfillJson(route, { success: true, data: [], meta: emptyMeta() }),
  );
  await page.route('**/api/v1/trader-groups**', (route) =>
    fulfillJson(route, { success: true, data: [] }),
  );
  await page.route('**/api/v1/search/suggest**', async (route) => {
    const query = new URL(route.request().url()).searchParams.get('q') ?? '';
    if (query === 'zzz') {
      return fulfillJson(route, {
        success: true,
        data: { query, wallets: [], markets: [] },
      });
    }
    if (query === 'err') {
      return fulfillJson(
        route,
        { success: false, error: { code: 'COMMON-999', message: 'boom' } },
        500,
      );
    }
    return fulfillJson(route, {
      success: true,
      data: { query, wallets: [wallet], markets: [market] },
    });
  });
}

async function gotoScanner(page: Page) {
  await page.goto('/en/traders');
  await expect(page.getByRole('button', { name: 'Open search' })).toBeVisible();
}

async function openSearchDialog(page: Page) {
  await page.getByRole('button', { name: 'Open search' }).click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  return dialog;
}

test.describe('Global search', () => {
  test('dialog search redirects a wallet with its venue and keeps it recent', async ({ page }) => {
    await prepare(page);
    await gotoScanner(page);

    const dialog = await openSearchDialog(page);
    const input = dialog.getByPlaceholder(PLACEHOLDER);
    await input.fill('smart');
    await expect(dialog.getByText('Wallets')).toBeVisible();
    await expect(dialog.getByText('Markets')).toBeVisible();

    await dialog.getByRole('option', { name: /Smart Money/ }).click();
    await expect(page).toHaveURL(`/en/traders/${wallet.address}?venue=${wallet.venue}`);

    await gotoScanner(page);
    const reopened = await openSearchDialog(page);
    await reopened.getByPlaceholder(PLACEHOLDER).focus();
    await expect(reopened.getByText('Recent searches')).toBeVisible();
    await expect(reopened.getByText('Smart Money').first()).toBeVisible();

    const stored = await page.evaluate(() =>
      window.localStorage.getItem('hyperscan.recent-searches.v1'),
    );
    expect(stored).toContain('wallet:0x1234567890abcdef1234567890abcdef12345678');
    expect(stored).toContain('"venue":"hyperliquid"');
  });

  test('Cmd/Ctrl+K opens the dialog and a market redirect carries the venue', async ({ page }) => {
    await prepare(page);
    await gotoScanner(page);

    await page.keyboard.press('Control+K');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const dialogInput = dialog.getByPlaceholder(PLACEHOLDER);
    await dialogInput.fill('btc');
    await dialog.getByRole('option', { name: /BTC/ }).click();

    await expect(page).toHaveURL('/en/traders/markets/BTC?venue=hyperliquid');
  });

  test('shows empty and error states with retry', async ({ page }) => {
    await prepare(page);
    await gotoScanner(page);

    const dialog = await openSearchDialog(page);
    const input = dialog.getByPlaceholder(PLACEHOLDER);
    await input.fill('zzz');
    await expect(dialog.getByText('No results for "zzz"').last()).toBeVisible();

    await input.fill('err');
    await expect(dialog.getByText('Search failed. Please try again.').last()).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Retry' })).toBeVisible();
  });
});
