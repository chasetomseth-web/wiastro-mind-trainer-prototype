import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, trackPageErrors, waitForSessionRecorded } from './helpers.js';
import { playOptionEngine, waitForComplete } from './engineHelpers.js';

// Phase 3 launch-readiness checks: honest payment state, free/premium gates,
// pause/resume, legal links and reminder consent. Runs on desktop and mobile.
test.describe('Phase 3 launch readiness', () => {
  test('premium page shows honest payment state, feature matrix and no fake checkout', async ({ page, request }) => {
    test.setTimeout(90_000);
    const errors = trackPageErrors(page);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.premium') });

    await page.goto('/app/premium');
    await expect(page.getByRole('heading', { level: 1, name: 'Premium' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Payments not open yet' })).toHaveCount(2);
    await expect(page.getByRole('button', { name: /Subscribe/ })).toHaveCount(0);
    await expect(page.getByRole('heading', { level: 2, name: 'Free plan' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Premium adds' })).toBeVisible();
    await expect(page.getByText('Card payments are not open yet').first()).toBeVisible();
    await expect(page.getByText('The coach is rule-based, not AI')).toBeVisible();
    await expect(page.getByText('does not claim to raise IQ')).toBeVisible();

    await page.goto('/app/premium/thank-you');
    await expect(page.getByText('Payment not confirmed yet')).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText('Welcome to Premium')).toHaveCount(0);
    errors.assertClean();
  });

  test('free account sees premium locks for 10 programs, short workout cap and locked advanced insights', async ({ page, request }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.free') });

    await page.goto('/app/workouts');
    await expect(page.getByRole('heading', { level: 1, name: /Workouts and programs/i })).toBeVisible({ timeout: 20_000 });
    const workoutSlider = page.getByLabel(/Workout length in minutes/);
    await expect(workoutSlider).toHaveAttribute('max', '10');
    await page.getByRole('button', { name: 'Programs', exact: true }).click();
    await expect(page.getByRole('link', { name: 'View program' })).toHaveCount(12);
    await expect(page.locator('.pill', { hasText: /^Premium$/ }).first()).toBeVisible();

    await page.goto('/app/programs/clear-logic');
    await expect(page.getByRole('heading', { level: 1, name: 'Clear Logic' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 2, name: 'This program is part of Premium' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Enroll in/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'See Premium' })).toBeVisible();

    await page.goto('/app/programs/memory-foundations');
    await expect(page.getByRole('heading', { level: 1, name: 'Memory Foundations' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: /Enroll in Memory Foundations/ })).toBeVisible();

    await page.goto('/app/analytics');
    await expect(page.getByRole('heading', { level: 1, name: 'Performance analytics' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 2, name: 'Advanced insights' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'See Premium' })).toBeVisible();
    await expect(page.getByText('CHANGE VS EARLIER')).toHaveCount(0);
    errors.assertClean();
  });

  test('pause freezes the drill, resume continues the same session and the score saves', async ({ page, request }) => {
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.pause') });

    await page.goto('/app/games/mental-math');
    await expect(page.getByRole('heading', { level: 1, name: 'Mental Math' })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Start drill' }).click();
    await expect(page.locator('.engine')).toBeVisible();

    await page.getByRole('button', { name: 'Pause drill' }).click();
    const dialog = page.getByRole('dialog', { name: 'Drill paused' });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume drill' })).toBeFocused();
    await expect(page.locator('.engine-wrap')).toHaveClass(/paused/);
    await expect(page.locator('.engine-wrap')).toHaveAttribute('aria-hidden', 'true');

    // Waiting while paused must not spend the session or record anything.
    await page.waitForTimeout(1200);
    await page.getByRole('button', { name: 'Resume drill' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.engine-wrap')).not.toHaveClass(/paused/);
    await expect(page.locator('.engine')).toBeVisible();

    await playOptionEngine(page);
    await waitForComplete(page);
    await expect(page.getByText('Session recorded', { exact: false }).or(page.getByText('New personal best!', { exact: false }))).toBeVisible();
    const exp = await waitForSessionRecorded(page, user.token, 'mental-math');
    const saved = exp.progress.data.sessions.find((s) => s.gameSlug === 'mental-math');
    expect(saved).toBeTruthy();
    expect(saved.total).toBe(12);

    // Bind the extra confirmation to real saved progress (not a UI-only result).
    await page.getByRole('button', { name: 'Play again' }).click();
    await expect(page.locator('.engine')).toBeVisible();
    await page.getByRole('button', { name: 'Pause drill' }).click();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Drill paused' })).toBeHidden();
    await expect(page.locator('.engine')).toBeVisible();
    errors.assertClean();
  });

  test('legal links appear in signup and the app footer, and reminder consent saves and persists', async ({ page, request }) => {
    const errors = trackPageErrors(page);

    await page.goto('/login');
    await page.getByRole('button', { name: 'Register an account' }).click();
    await expect(page.getByRole('link', { name: 'Terms of Service' }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'Privacy Policy', exact: true }).first()).toBeVisible();
    await page.getByRole('link', { name: 'Privacy Policy', exact: true }).first().click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible();

    await createReadyUser(request, page, { email: uniqueEmail('e2e.legal') });
    await page.goto('/app/account');
    await expect(page.getByRole('heading', { level: 1, name: 'Account settings' })).toBeVisible({ timeout: 20_000 });
    const footer = page.locator('footer');
    await expect(footer.getByRole('link', { name: 'Privacy Policy', exact: true })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Terms of Service', exact: true })).toBeVisible();
    await expect(footer.getByRole('link', { name: 'Subscription & Billing Policy', exact: true })).toBeVisible();

    const accountSlider = page.getByLabel(/Session length in minutes/);
    await expect(accountSlider).toHaveAttribute('max', '10');
    await expect(page.getByText('Card payments are not open yet')).toBeVisible();

    const reminders = page.getByLabel('Email me a training reminder on days I have not trained');
    await expect(reminders).not.toBeChecked();
    // The checkbox is controlled by the server reply, so click and wait for the saved state.
    await reminders.click();
    await expect(page.getByText('Daily training reminders are on')).toBeVisible({ timeout: 10_000 });
    await expect(reminders).toBeChecked();

    await page.reload();
    await expect(page.getByLabel('Email me a training reminder on days I have not trained')).toBeChecked({ timeout: 20_000 });
    await page.getByLabel('Email me a training reminder on days I have not trained').click();
    await expect(page.getByText('Daily training reminders are off')).toBeVisible({ timeout: 10_000 });
    await expect(page.getByLabel('Email me a training reminder on days I have not trained')).not.toBeChecked();
    errors.assertClean();
  });

  test('pause and resume work inside a plan workout, and exit saves the place', async ({ page, request }) => {
    test.setTimeout(90_000);
    const errors = trackPageErrors(page);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.workoutpause') });
    await page.goto('/app/workout?source=plan');
    await expect(page.locator('.engine')).toBeVisible({ timeout: 25_000 });
    await expect(page.getByText(/Exercise 1 of \d+/)).toBeVisible();

    await page.getByRole('button', { name: 'Pause exercise' }).click();
    const dialog = page.getByRole('dialog', { name: 'Exercise paused' });
    await expect(dialog).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume exercise' })).toBeFocused();
    await expect(page.locator('.engine-wrap')).toHaveClass(/paused/);
    await page.getByRole('button', { name: 'Resume exercise' }).click();
    await expect(dialog).toBeHidden();
    await expect(page.locator('.engine')).toBeVisible();

    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Pause exercise' }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    await page.getByRole('button', { name: 'Exit and save' }).click();
    await expect(page).toHaveURL(/\/app\/workouts$/);
    await expect(page.getByText('Workout in progress:')).toBeVisible({ timeout: 15_000 });
    errors.assertClean();
  });
});
