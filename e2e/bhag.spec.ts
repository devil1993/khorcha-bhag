import { test, expect } from '@playwright/test';

test.describe('Khorcha-Bhag — splitting', () => {
  test('creates a Bhag, adds a split expense, and shows a balance', async ({
    page,
  }) => {
    await page.goto('/bhag');

    // Create a Bhag with two members.
    await page.getByRole('button', { name: /create a bhag/i }).first().click();
    const create = page.getByRole('dialog');
    await expect(create).toBeVisible();

    await create.locator('#bhag-name').fill('Goa Trip');
    await create.getByLabel('Member 1 name').fill('Alice');
    await create.getByRole('button', { name: /add member/i }).click();
    await create.getByLabel('Member 2 name').fill('Bob');
    await create.getByRole('button', { name: /create bhag/i }).click();

    await expect(create).toBeHidden();

    // Open the new Bhag.
    await page.getByText('Goa Trip').first().click();
    await expect(page).toHaveURL(/\/bhag\/.+/);
    await expect(page.getByRole('heading', { name: 'Goa Trip' })).toBeVisible();

    // Add an equal-split expense paid by Alice. The detail page opens on the
    // Balances tab, so switch to Expenses first.
    await page.getByRole('tab', { name: /^expenses$/i }).click();
    await page.getByRole('button', { name: /add (an )?expense/i }).first().click();
    const exp = page.getByRole('dialog');
    await expect(exp).toBeVisible();
    await exp.locator('#exp-desc').fill('Dinner');
    await exp.locator('#exp-amount').fill('1000');
    await exp.getByRole('button', { name: /add expense|save/i }).click();
    await expect(exp).toBeHidden();

    // The expense is listed, and the Balances tab shows a settle-up suggestion.
    await expect(page.getByText('Dinner').first()).toBeVisible();
    await page.getByRole('tab', { name: /^balances$/i }).click();
    await expect(page.getByText(/pays/i).first()).toBeVisible();
  });
});
