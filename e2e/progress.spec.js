import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, waitForSessionRecorded, trackPageErrors } from './helpers.js';
import { playOptionEngine, waitForComplete } from './engineHelpers.js';

test.describe('progress saving', () => {
  test('Mental Math session saves to the cloud and survives a reload', async ({ page, request }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.progress') });

    await page.goto('/app/games/mental-math');
    await expect(page.getByRole('heading', { level: 1, name: 'Mental Math' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Start drill' }).click();
    await expect(page.locator('.engine')).toBeVisible();

    await playOptionEngine(page);
    const score = await waitForComplete(page);
    await expect(page.getByText('Session recorded', { exact: false }).or(page.getByText('New personal best!', { exact: false }))).toBeVisible();

    // Server copy has the round.
    const exp = await waitForSessionRecorded(page, user.token, 'mental-math');
    const saved = exp.progress.data.sessions.find((s) => s.gameSlug === 'mental-math');
    expect(saved).toBeTruthy();
    expect(saved.score).toBe(score);
    expect(saved.total).toBe(12);

    // The page shows one saved session and the same best score after a reload.
    await page.reload();
    await expect(page.locator('.stat', { hasText: 'SESSIONS' }).first()).toContainText('1', { timeout: 15_000 });
    await expect(page.locator('.stat', { hasText: 'PERSONAL BEST' }).first()).toContainText(String(score));

    // Analytics lists the session by name.
    await page.goto('/app/analytics');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByText('Mental Math').first()).toBeVisible({ timeout: 15_000 });

    errors.assertClean();
  });
});
