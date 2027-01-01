import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail } from './helpers.js';

test.describe('guided onboarding, simplified dashboard and navigation', () => {
  test('first-time user gets the full tour, can leave it, and Settings replays a feature tour', async ({ page, request }) => {
    test.setTimeout(90_000);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.tour'), onboardingCompleted: false });
    await page.goto('/app');
    const first = page.getByRole('dialog', { name: 'Your dashboard' });
    await expect(first).toBeVisible({ timeout: 15_000 });
    await expect(first.locator('.tour-count')).toHaveText(/Step 1 of \d+/);
    await expect(first.getByRole('button', { name: 'Back' })).toBeDisabled();
    await first.getByRole('button', { name: 'Next' }).click();
    const second = page.getByRole('dialog', { name: "Start today's training" });
    await expect(second).toBeVisible();
    await expect(second.getByRole('progressbar', { name: 'Tour progress' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // The skipped tour is saved. Reloading does not start the first-time tour again.
    await page.waitForTimeout(700);
    await page.reload();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(1400);
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/app/account');
    await page.getByRole('button', { name: 'Replay Discover tour' }).click();
    await page.waitForURL(/\/app\/discover/, { timeout: 15_000 });
    const discover = page.getByRole('dialog', { name: 'Discover' });
    await expect(discover).toBeVisible({ timeout: 15_000 });
    await expect(discover.locator('.tour-count')).toHaveText('Step 1 of 3');
    await discover.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('dialog', { name: 'Find your reading' })).toBeVisible();
    await page.getByRole('button', { name: 'Skip tour' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('landscape phone shows the tour card inside the screen without a hidden spotlight', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.tourland') });
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto('/app/account');
    await page.getByRole('button', { name: 'Replay Coach tour' }).click();
    const dialog = page.getByRole('dialog', { name: 'Coach' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.tour-spotlight')).toHaveCount(0);
    const box = await dialog.boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(360.5);
    await dialog.getByRole('button', { name: 'Skip tour' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('regular user cannot see or open moderation', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.nomod') });
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /Account/ }).click();
    const menu = page.locator('.dropdown');
    await expect(menu).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Moderation', exact: true })).toHaveCount(0);
    await expect(menu.getByRole('link', { name: 'Community', exact: true })).toBeVisible();
    await expect(menu.getByRole('link', { name: 'Learn', exact: true })).toBeVisible();
    await page.goto('/app/moderation');
    await expect(page.getByRole('heading', { name: 'Admin access is required' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'Moderation dashboard' })).toHaveCount(0);
  });

  test('dashboard has one primary action and main pages fit the screen without sideways scroll', async ({ page, request }) => {
    test.setTimeout(120_000);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.layout2') });
    await page.goto('/app');
    const start = page.getByRole('link', { name: "Start today's training" });
    await expect(start).toBeVisible({ timeout: 20_000 });
    await expect(start).toHaveClass(/primary/);
    await expect(page.locator('.home-page a.btn.primary')).toHaveCount(1);
    const nav = page.locator('.mainnav a');
    await expect(nav).toHaveCount(5);
    for (const label of ['Discover', 'Coach']) {
      await expect(nav.filter({ hasText: label })).toBeVisible();
    }
    for (const path of ['/app', '/app/account', '/app/train', '/app/games', '/app/progress', '/app/discover', '/app/coach']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(250);
      const m = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(m.overflow, `${path} sideways scroll: ${JSON.stringify(m)}`).toBe(false);
    }
  });
});
