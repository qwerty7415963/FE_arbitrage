import { test, expect } from '@playwright/test';

test.describe('Maintenance page', () => {
  test('renders Vietnamese maintenance page with noindex and retry control', async ({ page }) => {
    await page.goto('/vi/maintenance');

    await expect(page).toHaveTitle('Hệ thống đang bảo trì');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Hệ thống đang bảo trì' }),
    ).toBeVisible();
    await expect(
      page.getByText('Hệ thống đang được bảo trì. Vui lòng quay lại sau ít phút.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Thử lại' })).toBeVisible();
    await expect(
      page.getByText('Trang này sẽ tự động tải lại khi hệ thống hoạt động trở lại.'),
    ).toBeVisible();

    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveAttribute('content', /noindex/);
    await expect(robots).toHaveAttribute('content', /nofollow/);
  });

  test('renders English maintenance page with noindex and retry control', async ({ page }) => {
    await page.goto('/en/maintenance');

    await expect(page).toHaveTitle("We'll be back soon");
    await expect(page.getByRole('heading', { level: 1, name: "We'll be back soon" })).toBeVisible();
    await expect(
      page.getByText('The system is currently under maintenance. Please check back shortly.'),
    ).toBeVisible();
    await expect(page.getByRole('button', { name: 'Retry' })).toBeVisible();
    await expect(
      page.getByText('This page refreshes automatically when the system is back online.'),
    ).toBeVisible();

    const robots = page.locator('meta[name="robots"]');
    await expect(robots).toHaveAttribute('content', /noindex/);
    await expect(robots).toHaveAttribute('content', /nofollow/);
  });
});
