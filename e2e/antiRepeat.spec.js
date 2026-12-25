import { test, expect } from '@playwright/test';
import { createReadyUser, uniqueEmail, getExport, trackPageErrors } from './helpers.js';
import { ENGINE_PLAYERS, waitForComplete } from './engineHelpers.js';

async function vocabHistory(page, token) {
  const exp = await getExport(page, token);
  expect(exp.status).toBe(200);
  const data = exp.body.progress.data;
  return (data.antiRepetition && data.antiRepetition.vocab) || [];
}

async function playVocabSession(page, token) {
  await page.goto('/app/games/vocabulary-builder');
  await expect(page.getByRole('heading', { level: 1, name: 'Vocabulary Builder' })).toBeVisible({ timeout: 20_000 });
  await page.getByRole('button', { name: 'Start drill' }).click();
  await expect(page.locator('.engine')).toBeVisible({ timeout: 15_000 });
  // The first answer shows its explanation. Read the text in one page call so
  // the check cannot race the 760 ms auto-advance to the next question.
  await page.locator('.engine .optionbtn:not([disabled])').first().click();
  const note = await page.waitForFunction(() => {
    const el = document.querySelector('.enginenote');
    const text = el ? el.textContent.trim() : '';
    return text.length > 10 ? text : false;
  }, null, { timeout: 5_000 });
  expect(String(await note.jsonValue()).length).toBeGreaterThan(10);
  await ENGINE_PLAYERS['word-analogy'](page);
  await waitForComplete(page);
}

test.describe('anti-repetition persistence', () => {
  test.skip(({ isMobile }) => !!isMobile, 'Runs on the desktop project');
  test('a vocabulary session avoids repeats, saves history to the cloud and resumes after reload', async ({ page, request }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.antirepeat') });
    let dataSaves = 0;
    page.on('request', (req) => {
      if (req.method() === 'PUT' && req.url().includes('/api/data')) dataSaves += 1;
    });

    await playVocabSession(page, user.token);
    // 12 answers in one drill must not make 12 cloud saves. The store batches keys.
    expect(dataSaves).toBeLessThanOrEqual(4);
    let history = [];
    const start = Date.now();
    while (Date.now() - start < 10_000) {
      history = await vocabHistory(page, user.token);
      if (history.length >= 12) break;
      await page.waitForTimeout(200);
    }
    expect(history).toHaveLength(12);
    expect(new Set(history).size).toBe(12);
    const firstRun = [...history];

    // Reload the app: history comes back from the account.
    await page.reload();
    await expect(page.locator('.navlink, nav').first()).toBeVisible({ timeout: 20_000 });
    await page.waitForTimeout(900);
    const afterReload = await vocabHistory(page, user.token);
    expect(afterReload).toEqual(firstRun);

    // A second session uses the saved history and does not crash when the tier is used up.
    await playVocabSession(page, user.token);
    const start2 = Date.now();
    let history2 = [];
    while (Date.now() - start2 < 10_000) {
      history2 = await vocabHistory(page, user.token);
      if (history2.length && history2[0] !== firstRun[0]) break;
      await page.waitForTimeout(200);
    }
    expect(history2).toHaveLength(24);
    expect(new Set(history2).size).toBe(24);
    expect(history2[0]).not.toBe(firstRun[0]);
    errors.assertClean();
  });
});
