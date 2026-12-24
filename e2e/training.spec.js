import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, getExport, trackPageErrors } from './helpers.js';
import { ENGINE_PLAYERS, waitForComplete } from './engineHelpers.js';
import { GAME_MAP } from '../src/data.js';
import { PROGRAM_MAP } from '../src/programs.js';

async function waitForExport(page, token, predicate, label, timeout = 12_000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    const exp = await getExport(page, token);
    if (exp.status === 200) {
      last = exp.body;
      try {
        if (predicate(exp.body)) return exp.body;
      } catch (e) { /* keep polling */ }
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`Timed out waiting for ${label}. Last version: ${last && last.progress && last.progress.version}`);
}

// True when this exercise's turn is over: the next exercise marker is shown or a
// workout / assessment summary has appeared.
async function stepOver(page, nextMarker) {
  return page.evaluate((marker) => {
    const text = document.body.innerText;
    return text.includes(marker) || /(ASSESSMENT|WORKOUT) (COMPLETE|ENDED)/.test(text);
  }, nextMarker);
}

async function playStep(page, engine, nextMarker) {
  const player = ENGINE_PLAYERS[engine];
  expect(player, `engine helper for ${engine}`).toBeTruthy();
  await player(page, (p) => stepOver(p, nextMarker));
}

test.describe('workouts and programs', () => {
  test('workouts page lists a dynamic set, 12 programs and empty history', async ({ page, request }) => {
    const errors = trackPageErrors(page);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.workouts') });
    await page.goto('/app/workouts');
    await expect(page.getByRole('heading', { level: 1, name: /Workouts and programs/i })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: /Start today's workout|Start another daily workout/ }).first()).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: "Today's plan workout" })).toBeVisible();

    await page.getByRole('button', { name: 'Programs', exact: true }).click();
    await expect(page.getByText('Structured training programs')).toBeVisible();
    await expect(page.getByRole('link', { name: 'View program' })).toHaveCount(12);

    await page.getByRole('button', { name: 'History', exact: true }).click();
    await expect(page.getByText(/No workouts yet/)).toBeVisible();
    errors.assertClean();
  });

  test("plan workout starts the full multi-exercise session, resumes after exit and saves a summary", async ({ page, request }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.planworkout') });
    // Home's Begin workout button opens this URL.
    await page.goto('/app/workout?source=plan');
    await expect(page.locator('.engine')).toBeVisible({ timeout: 25_000 });
    await expect(page).toHaveURL(/\/app\/workout$/);

    const started = await waitForExport(page, user.token, (e) => e.progress.data.activeWorkout && e.progress.data.activeWorkout.steps.length >= 2, 'plan workout to start');
    const active = started.progress.data.activeWorkout;
    const total = active.steps.length;
    expect(total, 'plan workout has several exercises').toBeGreaterThanOrEqual(2);
    await expect(page.getByText(new RegExp(`Exercise 1 of ${total}`))).toBeVisible();

    // Play the first exercise to the end; the runner should move to exercise 2 by itself.
    const first = active.steps[0];
    const engine = GAME_MAP[first.slug].engine;
    await playStep(page, engine, `Exercise 2 of ${total}`);
    await expect(page.getByText(new RegExp(`Exercise 2 of ${total}`))).toBeVisible({ timeout: 30_000 });
    const afterFirst = await waitForExport(
      page, user.token,
      (e) => e.progress.data.activeWorkout && e.progress.data.activeWorkout.currentIndex === 1 && e.progress.data.activeWorkout.steps[0].status === 'done',
      'first workout step to save'
    );
    expect(afterFirst.progress.data.sessions.some((s) => s.gameSlug === first.slug)).toBe(true);

    // Exit and save, reload the workouts page, and resume where we left off.
    await page.getByRole('button', { name: 'Exit and save' }).click();
    await page.waitForURL(/\/app\/workouts/, { timeout: 15_000 });
    await expect(page.getByText(/Workout in progress:/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Workout in progress:/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole('link', { name: 'Resume workout' }).click();
    await page.waitForURL(/\/app\/workout/, { timeout: 15_000 });
    await expect(page.getByText(new RegExp(`Exercise 2 of ${total}`))).toBeVisible({ timeout: 20_000 });

    // Skip the rest of the exercises (confirm dialogs accepted) until the summary appears.
    page.on('dialog', (d) => d.accept());
    for (let i = 0; i < total + 3; i++) {
      if (await page.getByText('WORKOUT ENDED').count()) break;
      const skip = page.getByRole('button', { name: 'Skip exercise' });
      if (!(await skip.count())) break;
      await skip.click();
      await page.waitForTimeout(450);
    }
    await expect(page.getByText('WORKOUT ENDED')).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.resultscore')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Repeat workout' })).toBeVisible();

    const finished = await waitForExport(
      page, user.token,
      (e) => !e.progress.data.activeWorkout && (e.progress.data.workouts || []).length >= 1,
      'workout history to save'
    );
    const record = finished.progress.data.workouts[0];
    expect(record.status).toBe('partial');
    expect(record.steps.length).toBe(total);
    expect(record.steps[0].status).toBe('done');
    const slug = record.steps[0].slug;

    await page.getByRole('link', { name: 'Back to workouts' }).click();
    await page.getByRole('button', { name: 'History', exact: true }).click();
    await expect(page.getByText(new RegExp(`Partial|Completed`)).first()).toBeVisible();
    await expect(page.locator('.historyrow strong').first()).toBeVisible();
    void slug;
    errors.assertClean();
  });

  test('program: enroll, complete the initial assessment, and unlock the first session', async ({ page, request }) => {
    test.setTimeout(200_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.program') });
    // Free accounts can enroll in the two starter programs. Memory Foundations is one of them.
    const program = PROGRAM_MAP['memory-foundations'];
    expect(program).toBeTruthy();

    await page.goto(`/app/programs/${program.id}`);
    await expect(page.getByRole('heading', { level: 1, name: program.name })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText('Objective')).toBeVisible();
    await expect(page.getByRole('button', { name: /Enroll in/ })).toBeVisible();
    await page.getByRole('button', { name: /Enroll in/ }).click();
    await expect(page.getByRole('button', { name: 'Start initial assessment' })).toBeVisible({ timeout: 10_000 });

    await page.getByRole('button', { name: 'Start initial assessment' }).click();
    await page.waitForURL(/\/app\/workout/, { timeout: 15_000 });

    const preSlugs = program.assessment.pre;
    for (let i = 0; i < preSlugs.length; i++) {
      await expect(page.locator('.engine')).toBeVisible({ timeout: 20_000 });
      const activeExp = await waitForExport(
        page, user.token,
        (e) => e.progress.data.activeWorkout && e.progress.data.activeWorkout.currentIndex === i,
        `assessment step ${i + 1}`
      );
      const step = activeExp.progress.data.activeWorkout.steps[i];
      expect(step.slug).toBe(preSlugs[i]);
      const engine = GAME_MAP[step.slug].engine;
      const nextMarker = i < preSlugs.length - 1 ? `Exercise ${i + 2} of ${preSlugs.length}` : 'ASSESSMENT COMPLETE';
      await playStep(page, engine, nextMarker);
      if (i < preSlugs.length - 1) {
        await waitForExport(
          page, user.token,
          (e) => e.progress.data.activeWorkout && e.progress.data.activeWorkout.currentIndex === i + 1,
          `assessment step ${i + 2} to start`
        );
        await page.waitForTimeout(300);
      }
    }

    await expect(page.getByText('ASSESSMENT COMPLETE')).toBeVisible({ timeout: 20_000 });
    const saved = await waitForExport(
      page, user.token,
      (e) => e.progress.data.programs && e.progress.data.programs[program.id] && e.progress.data.programs[program.id].baseline,
      'program baseline to save'
    );
    const state = saved.progress.data.programs[program.id];
    expect(state.baseline.games).toHaveLength(preSlugs.length);
    expect(state.baseline.total).toBeGreaterThan(0);

    await page.getByRole('link', { name: 'Back to program' }).click();
    await page.waitForURL(new RegExp(`/app/programs/${program.id}`), { timeout: 15_000 });
    await expect(page.getByText(/%/).first()).toBeVisible();
    await expect(page.getByText(/Initial assessment/).first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start session' }).first()).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/Not taken/)).toHaveCount(0);
    errors.assertClean();
  });
});
