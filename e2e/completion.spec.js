import { test, expect } from '@playwright/test';
import {
  uniqueEmail, registerViaUi, completeSetup, createReadyUser, getExport,
} from './helpers.js';

test.describe('recent completion flows', () => {
  test('setup updates the account name, shows the baseline prompt and remembers dismissal', async ({ page }) => {
    test.setTimeout(90_000);
    const email = uniqueEmail('e2e.completion');
    await registerViaUi(page, { email, name: 'Original Name' });
    await completeSetup(page, 'Chosen Name');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Chosen Name');

    const prompt = page.getByRole('heading', { name: 'Start with your baseline check' });
    await expect(prompt).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('link', { name: 'Start baseline check' })).toBeVisible();
    await page.getByRole('button', { name: 'Not now' }).click();
    await expect(prompt).toHaveCount(0);

    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Chosen Name', { timeout: 20_000 });
    await expect(prompt).toHaveCount(0);

    await page.goto('/app/account');
    await expect(page.locator('input[aria-label="Your name"]')).toHaveValue('Chosen Name');
  });

  test('account time zone and preferred reminder days save and survive reload', async ({ page, request }) => {
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.prefs') });
    await page.goto('/app/account');
    await expect(page.getByRole('heading', { level: 1, name: 'Account settings' })).toBeVisible({ timeout: 20_000 });

    await page.getByLabel('Time zone').selectOption('Asia/Tokyo');
    await page.getByRole('button', { name: 'Mon', exact: true }).click();
    await page.getByRole('button', { name: 'Wed', exact: true }).click();
    await page.waitForTimeout(1000);
    await page.reload();

    await expect(page.getByLabel('Time zone')).toHaveValue('Asia/Tokyo', { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Mon', exact: true })).toHaveClass(/on/);
    await expect(page.getByRole('button', { name: 'Wed', exact: true })).toHaveClass(/on/);
    const exp = await getExport(page, user.token);
    expect(exp.status).toBe(200);
    expect(exp.body.progress.data.setup.timezone).toBe('Asia/Tokyo');
    expect(exp.body.progress.data.personalize.weekdays).toEqual(['mon', 'wed']);
  });

  test('failed save shows the recovery banner and manual retry clears it', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.recovery') });
    await page.goto('/app/account');
    const slider = page.getByLabel('Daily goal in minutes');
    await expect(slider).toBeVisible({ timeout: 20_000 });

    let failPut = true;
    await page.route('**/api/data', async (route) => {
      if (route.request().method() === 'PUT' && failPut) return route.abort();
      return route.continue();
    });

    await slider.focus();
    await page.keyboard.press('ArrowRight');
    const alert = page.getByRole('alert');
    await expect(alert).toContainText(/Could not save your progress/i, { timeout: 12_000 });
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();

    failPut = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect(alert).toHaveCount(0, { timeout: 12_000 });
  });
});
