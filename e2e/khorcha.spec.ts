import { test, expect } from '@playwright/test';

// Each Playwright test gets a fresh browser context, so IndexedDB is isolated
// and the app seeds its starter categories on first bootstrap.
test.describe('Khorcha — spend tracker', () => {
  test('records an expense and shows it in the list', async ({ page }) => {
    await page.goto('/khorcha/expenses');

    // Open the add-expense modal (header button).
    await page.getByRole('button', { name: /add expense/i }).first().click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    await dialog.locator('#exp-amount').fill('250');
    // Starter categories are seeded on first run.
    await dialog.locator('#exp-category').selectOption({ label: 'Food & Drink' });
    await dialog.locator('#exp-note').fill('Lunch with team');

    await dialog.getByRole('button', { name: /add expense/i }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Lunch with team')).toBeVisible();
    await expect(page.getByText(/250\.00/)).toBeVisible();
  });

  test('dashboard reflects spend after adding an expense', async ({ page }) => {
    await page.goto('/khorcha/expenses');
    await page.getByRole('button', { name: /add expense/i }).first().click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('#exp-amount').fill('99');
    await dialog.locator('#exp-category').selectOption({ label: 'Transport' });
    await dialog.getByRole('button', { name: /add expense/i }).click();
    await expect(dialog).toBeHidden();

    await page.goto('/khorcha');
    await expect(page.getByText(/99\.00/).first()).toBeVisible();
  });
});
