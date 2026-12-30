import { test, expect } from '@playwright/test';

test('the page starts and shows the expected version', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'AZ-401 web' })).toBeVisible();
  await expect(page.getByText(`Version: ${process.env.EXPECTED_VERSION || 'local'}`)).toBeVisible();
  expect(errors).toEqual([]);
});

test('a missing configuration gives a readable message', async ({ page }) => {
  await page.route('**/config.json', (route) => route.fulfill({ status: 500 }));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('config.json returned 500');
});
