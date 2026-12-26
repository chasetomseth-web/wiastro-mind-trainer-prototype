// Full program completion: enroll, initial assessment, all 10 Foundation sessions,
// final assessment and the before/after comparison, checked again after a reload.
//
// This test runs 36 real exercises (about 8-12 minutes), so it is opt-in and not
// part of the default CI sweep. Run it with:
//   FULL_PROGRAM=1 npx playwright test e2e/program-full.spec.js --project=desktop-chromium
//   FULL_PROGRAM=1 npm run test:e2e -- e2e/program-full.spec.js --project=desktop-chromium --reporter=line
//
// Memory Foundations is used because it is free for every account. Its exercises
// run on two engines (memory match and memory matrix), which keeps the long run practical.
import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, getExport, trackPageErrors, PASSWORD } from './helpers.js';
import { ENGINE_PLAYERS } from './engineHelpers.js';
import { GAME_MAP } from '../src/data.js';
import { PROGRAM_MAP } from '../src/programs.js';

const PROGRAM_ID = 'memory-foundations';
const PROGRAM = PROGRAM_MAP[PROGRAM_ID];
const SESSIONS = 10; // Foundation difficulty
const STEPS = PROGRAM.assessment.pre.length;

test.skip(process.env.FULL_PROGRAM !== '1', 'set FULL_PROGRAM=1 to run the full program completion test');

async function waitForExport(page, token, predicate, label, timeout = 20_000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    const exp = await getExport(page, token);
    if (exp.status === 200) {
      last = exp.body;
      try { if (predicate(exp.body)) return exp.body; } catch (e) { /* keep polling */ }
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`Timed out waiting for ${label}. Last version: ${last && last.progress && last.progress.version}`);
}

async function stepOver(page, marker) {
  return page.evaluate((m) => {
    const text = document.body.innerText;
    return text.includes(m) || /(ASSESSMENT|WORKOUT) (COMPLETE|ENDED)/.test(text);
  }, marker);
}

async function playStep(page, engine, nextMarker) {
  const player = ENGINE_PLAYERS[engine];
  expect(player, `engine helper for ${engine}`).toBeTruthy();
  await player(page, (p) => stepOver(p, nextMarker));
}

async function backToProgram(page) {
  await page.getByRole('link', { name: 'Back to program' }).click();
  await page.waitForURL(new RegExp(`/app/programs/${PROGRAM_ID}`), { timeout: 15_000 });
  await expect(page.getByRole('heading', { level: 1, name: PROGRAM.name })).toBeVisible({ timeout: 20_000 });
}

async function playRun(page, slugs, label) {
  for (let i = 0; i < slugs.length; i++) {
    await expect(page.locator('.engine')).toBeVisible({ timeout: 25_000 });
    const nextMarker = i < slugs.length - 1 ? `Exercise ${i + 2} of ${slugs.length}` : 'WORKOUT DONE';
    await playStep(page, GAME_MAP[slugs[i]].engine, nextMarker);
    if (i < slugs.length - 1) {
      await expect(page.getByText(new RegExp(`Exercise ${i + 2} of ${slugs.length}`)).first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(300);
    }
  }
  void label;
}

test.describe('program full completion (opt-in)', () => {
  test('Memory Foundations: initial assessment, 10 Foundation sessions, final assessment and before/after comparison', async ({ page, request }) => {
    test.setTimeout(25 * 60_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.fullprogram') });
    expect(PROGRAM).toBeTruthy();

    // Open the program, pick Foundation, enroll.
    await page.goto(`/app/programs/${PROGRAM_ID}`);
    await expect(page.getByRole('heading', { level: 1, name: PROGRAM.name })).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: /Foundation · level 2 · 10 sessions/ }).click();
    await page.getByRole('button', { name: new RegExp(`Enroll in ${PROGRAM.name} \\(Foundation\\)`) }).click();
    await expect(page.getByRole('button', { name: 'Start initial assessment' })).toBeVisible({ timeout: 10_000 });

    // Initial assessment: 3 drills.
    await page.getByRole('button', { name: 'Start initial assessment' }).click();
    await page.waitForURL(/\/app\/workout/, { timeout: 15_000 });
    await playRun(page, PROGRAM.assessment.pre, 'initial assessment');
    await expect(page.getByText('ASSESSMENT COMPLETE')).toBeVisible({ timeout: 25_000 });
    await backToProgram(page);
    const baselineExp = await waitForExport(page, user.token, (e) => e.progress.data.programs && e.progress.data.programs[PROGRAM_ID] && e.progress.data.programs[PROGRAM_ID].baseline, 'program baseline to save');
    const baseline = baselineExp.progress.data.programs[PROGRAM_ID].baseline;
    expect(baseline.games).toHaveLength(STEPS);
    expect(baseline.total).toBeGreaterThan(0);

    // Ten scheduled sessions, one at a time.
    for (let s = 0; s < SESSIONS; s++) {
      const startBtn = page.getByRole('button', { name: 'Start session' });
      await expect(startBtn).toBeVisible({ timeout: 20_000 });
      await startBtn.click();
      await page.waitForURL(/\/app\/workout/, { timeout: 15_000 });
      await expect(page.locator('.engine')).toBeVisible({ timeout: 25_000 });
      await playRun(page, PROGRAM.sessions[s].steps.map((step) => step.slug), `session ${s + 1}`);
      await expect(page.getByText('WORKOUT COMPLETE')).toBeVisible({ timeout: 25_000 });
      await backToProgram(page);
      await waitForExport(page, user.token, (e) => {
        const st = e.progress.data.programs && e.progress.data.programs[PROGRAM_ID];
        return st && Array.isArray(st.completedSessions) && st.completedSessions.includes(s) && !e.progress.data.activeWorkout;
      }, `session ${s + 1} to save`);
      await expect(page.getByText(`${s + 1} of ${SESSIONS} sessions`).first()).toBeVisible({ timeout: 15_000 });
    }
    await expect(page.getByText('10 of 10 sessions').first()).toBeVisible({ timeout: 15_000 });

    // Final assessment unlocks after all sessions.
    await expect(page.getByRole('button', { name: 'Start final assessment' })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Start final assessment' }).click();
    await page.waitForURL(/\/app\/workout/, { timeout: 15_000 });
    await playRun(page, PROGRAM.assessment.post, 'final assessment');
    await expect(page.getByText('ASSESSMENT COMPLETE')).toBeVisible({ timeout: 25_000 });
    await backToProgram(page);
    const finalExp = await waitForExport(page, user.token, (e) => {
      const st = e.progress.data.programs && e.progress.data.programs[PROGRAM_ID];
      return st && st.final;
    }, 'final assessment to save');
    const st = finalExp.progress.data.programs[PROGRAM_ID];
    expect(st.final.games).toHaveLength(STEPS);
    expect(st.final.total).toBeGreaterThan(0);

    // The before/after comparison card shows real values and a delta.
    const compCard = page.locator('.card', { has: page.getByRole('heading', { name: 'Before and after' }) }).first();
    await expect(compCard).toBeVisible({ timeout: 20_000 });
    const cardText = (await compCard.innerText()).replace(/\n+/g, ' | ');
    expect(cardText).toContain('INITIAL');
    expect(cardText).toContain('FINAL');
    expect(cardText).toContain('CHANGE');
    expect(cardText).toMatch(/Overall accuracy: \d+% at the start, \d+% at the end/);
    expect(await compCard.locator('tbody tr').count()).toBe(STEPS);
    const rows = await compCard.locator('tbody tr').evaluateAll((trs) => trs.map((tr) => [...tr.querySelectorAll('td')].map((td) => td.innerText.trim())));
    for (const r of rows) {
      expect(r[1]).toMatch(/\d+%/);
      expect(r[2]).toMatch(/\d+%/);
      expect(r[3]).toMatch(/[+-]?\d+ points/);
    }
    const delta = Math.round((st.final.accuracy - st.baseline.accuracy) * 100);
    await expect(compCard.getByText(`${delta >= 0 ? '+' : ''}${delta} points accuracy`)).toBeVisible();

    const progressCard = page.locator('.card', { has: page.getByRole('heading', { name: 'Your progress' }) }).first();
    const progressText = (await progressCard.innerText()).replace(/\n+/g, ' ');
    expect(progressText).toContain('Completed');
    expect(progressText).toContain('10 of 10 sessions');

    // Reload: the comparison and completion stay identical.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: PROGRAM.name })).toBeVisible({ timeout: 25_000 });
    const compAfter = page.locator('.card', { has: page.getByRole('heading', { name: 'Before and after' }) }).first();
    await expect(compAfter).toBeVisible({ timeout: 20_000 });
    expect((await compAfter.innerText()).replace(/\n+/g, ' | ')).toBe(cardText);
    const progressAfter = (await page.locator('.card', { has: page.getByRole('heading', { name: 'Your progress' }) }).first().innerText()).replace(/\n+/g, ' ');
    expect(progressAfter).toContain('Completed');
    expect(progressAfter).toContain('10 of 10 sessions');

    // Clean up this local test account.
    const del = await request.delete('/api/account', {
      headers: { Authorization: `Bearer ${user.token}` },
      data: { password: PASSWORD },
    });
    expect(del.status()).toBe(200);
    errors.assertClean();
  });
});
