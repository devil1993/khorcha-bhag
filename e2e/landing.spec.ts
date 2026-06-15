import { test, expect } from '@playwright/test';

test.describe('Landing page', () => {
  test('shows the tagline and routes into the tracker', async ({ page }) => {
    await page.goto('/');

    // The hero tagline (split across styled spans).
    await expect(page.locator('h1').first()).toContainText('khorcha', {
      ignoreCase: true,
    });

    // Primary CTA leads to the Khorcha dashboard.
    await page.getByRole('link', { name: /start tracking/i }).first().click();
    await expect(page).toHaveURL(/\/khorcha$/);
  });

  test('offers a path into Bhags', async ({ page }) => {
    await page.goto('/');
    const bhagLink = page.getByRole('link', { name: /create a bhag/i }).first();
    await expect(bhagLink).toHaveAttribute('href', '/bhag');
  });
});
