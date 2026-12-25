import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, trackPageErrors } from './helpers.js';

test.describe('public landing page', () => {
  test('loads at the root without authentication and shows the main offer', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Build a daily brain habit');
    await expect(page.getByRole('heading', { level: 2, name: /See what your mind can do/ })).toBeVisible();
    await expect(page.getByText('126 exercises', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('12 cognitive skills', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('16 game types', { exact: false }).first()).toBeVisible();

    const register = page.locator('.lp-hero-copy a.lp-btn-primary');
    await expect(register).toBeVisible();
    await expect(register).toHaveAttribute('href', '/login?mode=register');
    const start = page.locator('.lp-header-actions a.lp-btn');
    await expect(start).toBeVisible();
    await expect(start).toHaveAttribute('href', '/login?mode=register');
    errors.assertClean();
  });

  test('keeps every legal and support route working for signed-out visitors', async ({ page }) => {
    for (const path of ['/privacy', '/terms', '/subscription-policy', '/disclaimer', '/contact', '/data-requests']) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(path.replace('/', '\\/') + '$'));
      await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 15_000 });
    }
  });

  test('register CTA opens the registration form and the sign-in route still works', async ({ page }) => {
    await page.goto('/');
    await page.locator('.lp-hero-copy a.lp-btn-primary').click();
    await expect(page).toHaveURL(/\/login\?mode=register/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome to WIASTRO' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  });

  test('interactive Pattern Recall preview starts, takes input and completes a round', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = trackPageErrors(page);
    // Deterministic tiles: every generated sequence uses tile 1 (index 0).
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    await page.getByRole('button', { name: /Start Free Game/ }).click();
    await expect(page.locator('.lp-game-status')).toContainText(/Round 1\. Watch the tiles/);
    await expect(page.locator('.lp-game-status')).toContainText('Your turn', { timeout: 15_000 });
    const tile = page.locator('.lp-pattern-grid .lp-tile').first();
    await tile.click();
    await tile.click();
    await tile.click();
    await expect(page.locator('.lp-game-status')).toContainText(/Round 1 clear/, { timeout: 10_000 });
    await expect(page.locator('.lp-game-status')).toContainText(/Round 1 clear/);
    errors.assertClean();
  });

  test('homepage has no horizontal overflow at mobile, tablet and desktop widths', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport sweep runs once on desktop');
    for (const width of [375, 430, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(overflow.scroll, `page overflow at ${width}px`).toBeLessThanOrEqual(overflow.client + 1);
    }
  });

  test('signed-in visitors can open the app from the public homepage', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Header login link is hidden on the small mobile header');
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.landing') });
    expect(user.token).toBeTruthy();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Build a daily brain habit');
    const open = page.locator('.lp-header-actions a.lp-link');
    await expect(open).toHaveText('Open app');
    await open.click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
  });
});
