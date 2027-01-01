import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, getExport, trackPageErrors } from './helpers.js';
import { ENGINE_PLAYERS } from './engineHelpers.js';

// One short check in order: one exercise for each of the 12 skills.
const SHORT_STEPS = [
  { engine: 'sequence-recall', name: 'Sequence Recall' },
  { engine: 'memory-match', name: 'Memory Match' },
  { engine: 'visual-search', name: 'Visual Search' },
  { engine: 'speed-match', name: 'Speed Match' },
  { engine: 'rule-switch', name: 'Rule Switch' },
  { engine: 'sequence-logic', name: 'Sequence Logic' },
  { engine: 'path-planner', name: 'Route Optimizer' },
  { engine: 'spatial-rotation', name: 'Mental Rotation' },
  { engine: 'word-analogy', name: 'Reading Comprehension' },
  { engine: 'mental-math', name: 'Mental Math' },
  { engine: 'stroop', name: 'Impulse Control' },
  { engine: 'emotion-recognition', name: 'Emotion Recognition' },
];

async function waitForCloud(page, token, predicate, timeout = 12_000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    const exp = await getExport(page, token);
    if (exp.status === 200) {
      last = exp.body.progress && exp.body.progress.data;
      if (last && predicate(last)) return last;
    }
    await page.waitForTimeout(250);
  }
  throw new Error('Cloud data did not match in time: ' + JSON.stringify({ assessments: last && (last.skillAssessments || []).length, sessions: last && (last.sessions || []).length }));
}

async function runShortCheck(page) {
  for (let i = 0; i < SHORT_STEPS.length; i++) {
    const step = SHORT_STEPS[i];
    const total = SHORT_STEPS.length;
    await expect(page.locator('.cardhead .pill').first()).toHaveText(`${i + 1} of ${total}`, { timeout: 15_000 });
    await expect(page.getByRole('heading', { level: 1, name: step.name })).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.engine')).toBeVisible({ timeout: 15_000 });
    const player = ENGINE_PLAYERS[step.engine];
    expect(player, `helper for ${step.engine}`).toBeTruthy();
    const stopCheck = async () => {
      try {
        return (await page.locator('.cardhead .pill').first().innerText()).trim() !== `${i + 1} of ${total}`;
      } catch (e) {
        return true;
      }
    };
    await player(page, stopCheck);
  }
  await expect(page.getByRole('heading', { level: 1, name: 'Your 12-skill practice result' })).toBeVisible({ timeout: 20_000 });
}

test.describe('12-skill assessment', () => {
  test.skip(({ isMobile }) => !!isMobile, 'The full 12-skill check runs on desktop');
  test('short check saves all 12 skills, reloads, compares history and feeds analytics', async ({ page, request }) => {
    test.setTimeout(540_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.assessment') });

    await page.goto('/app/assessment');
    await expect(page.getByRole('heading', { level: 1, name: '12-skill practice check' })).toBeVisible();
    await expect(page.getByText('They are not a clinical test, an IQ test, a diagnosis or a brain-age measure.', { exact: false })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start short check' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start extended check' })).toBeVisible();
    await expect(page.locator('.assesslist .historyrow')).toHaveCount(12);

    // Extended mode starts with 24 drills; exit before finishing saves nothing.
    await page.getByRole('button', { name: 'Start extended check' }).click();
    await expect(page.locator('.cardhead .pill').first()).toHaveText('1 of 24');
    await page.getByRole('button', { name: 'Exit check' }).click();
    await expect(page.getByText('You left the check before it finished. Nothing was saved.', { exact: false })).toBeVisible();

    // First full short check.
    await page.getByRole('button', { name: 'Start short check' }).click();
    await runShortCheck(page);

    await expect(page.locator('.assessrow:not(.assesshead)')).toHaveCount(12);
    await expect(page.getByText('OVERALL ACCURACY', { exact: true })).toBeVisible();
    await expect(page.getByText('RESPONSE TIME', { exact: true })).toBeVisible();
    await expect(page.getByText('Your starting in-app practice profile')).toBeVisible();
    await expect(page.getByText('First result').first()).toBeVisible();

    // Focus areas from the weakest two skills are saved to the profile.
    await page.getByRole('button', { name: 'Use weakest two as my focus' }).click();
    await expect(page.getByRole('button', { name: 'Focus areas saved' })).toBeVisible();

    const data1 = await waitForCloud(page, user.token, (d) => (d.skillAssessments || []).length === 1 && (d.sessions || []).filter((s) => s.source === 'skill-assessment').length === 12 && (d.focus || []).length === 2);
    const first = data1.skillAssessments[0];
    expect(first.mode).toBe('short');
    expect(first.skills).toHaveLength(12);
    expect(first.drills).toHaveLength(12);
    expect(first.skills.every((s) => s.total > 0 && s.medianMs > 0)).toBe(true);
    expect(first.overall.total).toBeGreaterThan(0);
    expect(first.disclaimer).toContain('not a clinical test');
    expect(data1.skillAssessments[0].overall.accuracy).toBeGreaterThanOrEqual(0);
    expect(data1.focus).toHaveLength(2);
    expect(data1.focus.every((id) => first.skills.some((s) => s.skill === id))).toBe(true);
    const rows = data1.sessions.filter((s) => s.source === 'skill-assessment');
    expect(new Set(rows.map((r) => r.skill)).size).toBe(12);
    expect(rows.every((r) => r.assessmentId === first.id && r.medianMs > 0)).toBe(true);

    // Reload: the saved result and all 12 skills come back from the cloud.
    await page.reload();
    await expect(page.getByRole('heading', { level: 1, name: 'Your 12-skill practice result' })).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.assessrow:not(.assesshead)')).toHaveCount(12);
    await expect(page.getByText('First result').first()).toBeVisible();

    // Second short check (reassessment) gives a historical comparison.
    await page.getByRole('button', { name: 'Take a new check' }).click();
    await page.getByRole('button', { name: 'Start short check' }).click();
    await runShortCheck(page);

    await expect(page.getByText('Past checks')).toBeVisible();
    await expect(page.locator('.assesspick')).toHaveCount(2);
    await expect(page.getByText('vs previous', { exact: false }).first()).toBeVisible();
    const data2 = await waitForCloud(page, user.token, (d) => (d.skillAssessments || []).length === 2 && (d.sessions || []).filter((s) => s.source === 'skill-assessment').length === 24);
    expect(data2.skillAssessments.map((r) => r.mode)).toEqual(['short', 'short']);
    expect(data2.skillAssessments[0].id).not.toBe(data2.skillAssessments[1].id);

    // Select the older check: it has no earlier check, so it shows First result.
    await page.locator('.assesspick').nth(1).click();
    await expect(page.getByText('First result').first()).toBeVisible();
    await expect(page.getByText('vs previous', { exact: false })).toHaveCount(0);

    // Analytics shows the latest 12-skill result and skills.
    await page.goto('/app/analytics');
    await expect(page.getByRole('heading', { level: 1, name: 'Performance analytics' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: '12-skill assessment' })).toBeVisible();
    await expect(page.getByText('Next check by', { exact: false })).toBeVisible();
    await expect(page.getByText('Accuracy', { exact: false }).first()).toBeVisible();
    await expect(page.getByRole('link', { name: 'View full results and history' })).toBeVisible();

    errors.assertClean();
  });

});

test.describe('12-skill assessment on a phone', () => {
  test.skip(({ isMobile }) => !isMobile, 'Phone layout check runs on mobile');
  test('works on a phone layout: intro, start and exit', async ({ page, request }) => {
    const errors = trackPageErrors(page);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.assessment.m') });
    await page.goto('/app/assessment');
    await expect(page.getByRole('heading', { level: 1, name: '12-skill practice check' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start short check' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Start extended check' })).toBeVisible();
    await page.getByRole('button', { name: 'Start short check' }).click();
    await expect(page.locator('.cardhead .pill').first()).toHaveText('1 of 12');
    await expect(page.getByRole('button', { name: 'Exit check' })).toBeVisible();
    const width = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, inner: window.innerWidth }));
    expect(width.scroll).toBeLessThanOrEqual(width.inner + 1);
    await page.getByRole('button', { name: 'Exit check' }).click();
    await expect(page.getByRole('heading', { level: 1, name: '12-skill practice check' })).toBeVisible();
    errors.assertClean();
  });
});
