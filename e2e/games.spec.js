import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, waitForSessionRecorded, getTokenFromPage, trackPageErrors } from './helpers.js';
import { ENGINE_PLAYERS, waitForComplete } from './engineHelpers.js';

// One representative exercise per engine (16 engines). Desktop project only.
test.describe('all 16 game engines play to completion and save to the cloud', () => {
  test.skip(({ isMobile }) => !!isMobile, 'The 16-engine sweep runs on the desktop project');

  const engines = [
    { engine: 'mental-math', slug: 'mental-math', name: 'Mental Math' },
    { engine: 'speed-match', slug: 'speed-match', name: 'Speed Match' },
    { engine: 'rule-switch', slug: 'rule-switch', name: 'Rule Switch' },
    { engine: 'visual-search', slug: 'visual-search', name: 'Visual Search' },
    { engine: 'sequence-logic', slug: 'sequence-logic', name: 'Sequence Logic' },
    { engine: 'word-analogy', slug: 'verbal-analogies', name: 'Verbal Analogies' },
    { engine: 'spatial-rotation', slug: 'mental-rotation', name: 'Mental Rotation' },
    { engine: 'emotion-recognition', slug: 'emotion-recognition', name: 'Emotion Recognition' },
    { engine: 'stroop', slug: 'impulse-control', name: 'Impulse Control' },
    { engine: 'n-back', slug: 'n-back', name: 'N-Back Challenge' },
    { engine: 'target-tracker', slug: 'target-tracker', name: 'Target Tracker' },
    { engine: 'go-no-go', slug: 'go-no-go', name: 'Go No-Go' },
    { engine: 'memory-matrix', slug: 'memory-matrix', name: 'Memory Matrix' },
    { engine: 'memory-match', slug: 'memory-match', name: 'Memory Match' },
    { engine: 'sequence-recall', slug: 'sequence-recall', name: 'Sequence Recall' },
    { engine: 'path-planner', slug: 'route-optimizer', name: 'Route Optimizer' },
  ];

  for (const { engine, slug, name } of engines) {
    test(`${engine}: ${name} (${slug})`, async ({ page, request }) => {
      test.setTimeout(180_000);
      const errors = trackPageErrors(page);
      const user = await createReadyUser(request, page, { email: uniqueEmail(`e2e.${engine}`) });
      await page.goto(`/app/games/${slug}`);
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible({ timeout: 20_000 });
      await page.getByRole('button', { name: 'Start drill' }).click();
      await expect(page.locator('.engine')).toBeVisible();

      const player = ENGINE_PLAYERS[engine];
      expect(player, `helper for engine ${engine}`).toBeTruthy();
      await player(page);

      const score = await waitForComplete(page);
      expect(Number.isFinite(score)).toBe(true);
      await expect(page.getByText('Session recorded', { exact: false }).or(page.getByText('New personal best!', { exact: false }))).toBeVisible();

      // Results reach the cloud (the save is debounced by 400 ms in the app).
      const exp = await waitForSessionRecorded(page, user.token, slug);
      const sessions = exp.progress.data.sessions;
      expect(sessions[0].gameSlug).toBe(slug);
      expect(sessions[0].score).toBe(score);

      // The game card now shows one saved session.
      await page.goto(`/app/games/${slug}`);
      await expect(page.locator('.stat', { hasText: 'SESSIONS' }).first()).toContainText('1', { timeout: 10_000 });

      errors.assertClean();
    });
  }
});
