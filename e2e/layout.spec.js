import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail } from './helpers.js';

async function horizontalOverflow(page) {
  return page.evaluate(() => ({
    innerWidth: window.innerWidth,
    scrollWidth: document.documentElement.scrollWidth,
    overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
}

test.describe('layout on mobile and desktop', () => {
  test('login page loads with no horizontal overflow', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome to WIASTRO' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
    const m = await horizontalOverflow(page);
    expect(m.overflow, `login overflow: ${JSON.stringify(m)}`).toBe(false);
  });

  test('core app pages fit the viewport and show navigation', async ({ page, request }) => {
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.layout') });
    for (const path of ['/app', '/app/account', '/app/games/mental-math', '/app/progress']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(300);
      const m = await horizontalOverflow(page);
      expect(m.overflow, `${path} overflow: ${JSON.stringify(m)}`).toBe(false);
      // Top navigation stays available at every width.
      const navLinks = page.locator('.mainnav a');
      expect(await navLinks.count(), 'main navigation links').toBeGreaterThanOrEqual(5);
      await expect(navLinks.filter({ hasText: 'Home' }).first()).toBeVisible();
      await expect(page.getByRole('button', { name: /Account/ }).first()).toBeVisible();
    }
    void user;
  });
});
