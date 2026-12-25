// Phase 7 live acceptance check for spaced-repetition card scheduling.
// Runs against the production site with a throwaway account, checks the deck UI
// flow, saves evidence to screenshots/after/phase7-sr-*.png and deletes the account.
// Usage: node scripts/phase7-sr-acceptance.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.SR_BASE_URL || 'https://app.wiastro.com';
const API = process.env.SR_API_URL || 'https://wiastro-api-prod.chasetomseth.workers.dev';
const email = `acceptance.sr.${Date.now()}@example.com`;
const password = 'Sr-Acceptance-Pass-123';
const name = 'Spaced Acceptance';
const OUT = 'screenshots/after';
const result = { email, startedAt: new Date().toISOString(), checks: [], errors: [] };
const ok = (label, value) => { result.checks.push({ label, value }); console.log('OK', label, typeof value === 'string' ? value : JSON.stringify(value)); };

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource/i.test(m.text())) pageErrors.push('console: ' + m.text()); });

const shot = async (file) => page.screenshot({ path: `${OUT}/${file}`, fullPage: true });
let token = null;

// Poll the cloud export until the predicate matches the saved progress data.
async function waitForCloud(predicate, label, timeout = 15000) {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    try {
      const r = await fetch(API + '/api/account/export', { headers: { Authorization: 'Bearer ' + token } });
      if (r.ok) {
        const j = await r.json();
        if (predicate(j.progress.data || {})) return j.progress.data;
      }
    } catch (e) { /* retry */ }
    await page.waitForTimeout(250);
  }
  throw new Error('Timed out waiting for cloud save: ' + label);
}

try {
  // 1. Register through the UI.
  await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('button', { name: 'Register an account' }).click();
  await page.getByPlaceholder('Enter your name').fill(name);
  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/welcome/, { timeout: 30000 });

  // 2. Complete the 4-step setup.
  await page.getByText(/Step 1 of 4/).waitFor({ timeout: 15000 });
  await page.locator('input[type=date]').fill('1990-05-15');
  const nameInput = page.locator('input[placeholder="e.g. Alex"]');
  if (await nameInput.count()) await nameInput.fill(name);
  const tz = page.locator('select').first();
  if (await tz.count()) { const v = await tz.inputValue(); if (!v) await tz.selectOption({ index: 1 }); }
  await page.getByRole('button', { name: /Next/ }).click();
  await page.getByText(/Step 2 of 4/).waitFor({ timeout: 10000 });
  await page.locator('.chips').first().locator('.chip').first().click();
  await page.getByRole('button', { name: /Next/ }).click();
  await page.getByText(/Step 3 of 4/).waitFor({ timeout: 10000 });
  const groups = await page.locator('.chips').count();
  for (let i = 0; i < groups; i++) {
    const chip = page.locator('.chips').nth(i).locator('.chip').first();
    if (await chip.count()) await chip.click();
  }
  await page.getByRole('button', { name: /Next/ }).click();
  await page.getByText(/Step 4 of 4/).waitFor({ timeout: 10000 });
  await page.locator('.optionbtn').first().click();
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await page.waitForURL(/\/app$/, { timeout: 30000 });
  token = await page.evaluate(() => localStorage.getItem('wiastro_session_token_v1'));
  // Wait for the setup save to reach the cloud database before any full page load.
  let setupSaved = false;
  for (let i = 0; i < 60 && !setupSaved; i++) {
    try {
      const r = await fetch(API + '/api/account/export', { headers: { Authorization: 'Bearer ' + token } });
      if (r.ok) { const j = await r.json(); setupSaved = !!(j.progress && j.progress.data && j.progress.data.setup && j.progress.data.setup.done); }
    } catch (e) { /* retry */ }
    if (!setupSaved) await page.waitForTimeout(250);
  }
  if (!setupSaved) throw new Error('setup did not save to cloud');
  ok('register_and_setup', 'reached /app and setup saved');

  // 3. Create a custom deck with one card through the UI.
  await page.goto(`${BASE}/app/memory/new`, { waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Write a deck' }).waitFor({ timeout: 20000 });
  await page.getByPlaceholder('For example: Decision making').fill('SR Acceptance Deck');
  await page.getByPlaceholder('What is a pre-mortem?').fill('What is spaced repetition?');
  await page.getByPlaceholder('Imagine the plan has failed and ask why.').fill('Reviewing material at growing intervals.');
  await page.getByRole('button', { name: 'Create deck' }).click();
  await page.getByText(/is saved in your library with 1 card/).waitFor({ timeout: 10000 });
  ok('custom_deck_created', 'SR Acceptance Deck with 1 card');
  await page.getByRole('link', { name: 'Open the deck' }).click();
  await page.waitForURL(/\/app\/memory\/c/, { timeout: 10000 });
  await page.getByText('Card 1 of 1').waitFor({ timeout: 15000 });
  // New card: Good gives 1 day.
  await page.getByRole('button', { name: 'Show answer' }).click();
  const optionTexts = (await page.getByRole('button').allTextContents()).filter((t) => /Again|Hard|Good|Easy/.test(t));
  ok('new_card_rating_buttons', optionTexts);
  await shot('phase7-sr-custom-card-revealed.png');
  await page.getByRole('button', { name: /^Good ·/ }).click();
  const notice1 = (await page.locator('.page > .notice').innerText()).replace(/\s+/g, ' ').trim();
  ok('custom_card_good_notice', notice1);
  await page.getByText('Deck finished for now').waitFor({ timeout: 10000 });
  const finished1 = (await page.locator('.card.empty').innerText()).replace(/\s+/g, ' ').trim();
  ok('custom_card_finished', finished1);
  await shot('phase7-sr-custom-deck-finished.png');

  // 4. Review a built-in 8-card deck to test queue, Again requeue and later scheduling.
  // Use in-app links (the normal user path). Wait for the cloud save of the custom deck first.
  await waitForCloud((d) => Object.keys(d.cards || {}).some((k) => k.startsWith('c')) && (
    (d.customDecks || []).length === 1
  ), 'custom deck and rating to save');
  await page.getByRole('link', { name: /Back to memory library/ }).click();
  await page.getByRole('heading', { name: 'Your memory library' }).waitFor({ timeout: 20000 });
  const builtinCard = page.locator('.deckcard', { hasText: 'Memory fundamentals' });
  await builtinCard.getByRole('link', { name: 'Open deck' }).click();
  await page.getByRole('heading', { name: 'Memory fundamentals' }).waitFor({ timeout: 20000 });
  await page.getByText('Card 1 of 8').waitFor({ timeout: 15000 });
  ok('builtin_deck_start', 'Card 1 of 8');

  // Card 1: Good -> 1 day.
  await page.getByRole('button', { name: 'Show answer' }).click();
  const q1 = (await page.locator('.reviewcard h2').innerText()).trim();
  await page.getByRole('button', { name: /^Good ·/ }).click();
  const n1 = (await page.locator('.page > .notice').innerText()).replace(/\s+/g, ' ').trim();
  ok('card1_good', { question: q1, notice: n1 });

  // Card 2: Again -> 10 min, requeued at the end of the queue.
  await page.getByRole('button', { name: 'Show answer' }).click();
  const q2 = (await page.locator('.reviewcard h2').innerText()).trim();
  await page.getByRole('button', { name: /^Again ·/ }).click();
  const n2 = (await page.locator('.page > .notice').innerText()).replace(/\s+/g, ' ').trim();
  const afterAgain = await page.locator('.reviewcard .muted.small').first().innerText();
  ok('card2_again', { question: q2, notice: n2, queueAfter: afterAgain.replace(/\s+/g, ' ').trim() });
  await shot('phase7-sr-again-requeued.png');

  // Cards 3-5: Hard (1 day on first review), card 6: Easy (3 days), cards 7-8: Good (1 day).
  const plan = ['Hard', 'Hard', 'Hard', 'Easy', 'Good', 'Good'];
  for (const rating of plan) {
    await page.getByRole('button', { name: 'Show answer' }).click();
    await page.getByRole('button', { name: new RegExp('^' + rating + ' ·') }).click();
    await page.waitForTimeout(150);
  }
  // Final queued card is the Again card (card 2's question); rate Good now that reps=1, interval 0.
  await page.getByText('Card 9 of 9').waitFor({ timeout: 10000 });
  const q9 = (await page.locator('.reviewcard h2').innerText()).trim();
  await page.getByRole('button', { name: 'Show answer' }).click();
  const btns9 = (await page.getByRole('button').allTextContents()).filter((t) => /Again|Hard|Good|Easy/.test(t));
  ok('requeued_card_buttons', { question: q9, buttons: btns9 });
  await page.getByRole('button', { name: /^Good ·/ }).click();
  const n9 = (await page.locator('.page > .notice').innerText()).replace(/\s+/g, ' ').trim();
  await page.getByText('Deck finished for now').waitFor({ timeout: 10000 });
  const finished2 = (await page.locator('.card.empty').innerText()).replace(/\s+/g, ' ').trim();
  ok('builtin_deck_finished', { finalQuestion: q9, notice: n9, text: finished2 });
  await shot('phase7-sr-builtin-deck-finished.png');

  // 5. Wait for the cloud save, then open the memory library: due counts, recent reviews and schedule labels.
  await waitForCloud((d) => (d.reviews || []).length === 10, 'all 10 reviews to save');
  await page.getByRole('link', { name: 'Back to memory library' }).click();
  await page.getByRole('heading', { name: 'Your memory library' }).waitFor({ timeout: 20000 });
  const stats = (await page.locator('.statgrid').innerText()).replace(/\s+/g, ' ').trim();
  ok('memory_library_stats', stats);
  const recent = (await page.locator('.historyrow').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok('recent_reviews_after_10_ratings', recent.slice(0, 8));
  const customDeckText = (await page.locator('.deckcard', { hasText: 'SR Acceptance Deck' }).innerText()).replace(/\s+/g, ' ').trim();
  ok('custom_deck_library_row', customDeckText);
  await shot('phase7-sr-memory-library.png');

  // 6. Reload: review log and card schedules persist from the cloud.
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.getByRole('heading', { name: 'Your memory library' }).waitFor({ timeout: 20000 });
  await page.locator('.historyrow').first().waitFor({ timeout: 15000 });
  const recentReload = (await page.locator('.historyrow').allInnerTexts()).map((t) => t.replace(/\s+/g, ' ').trim());
  ok('recent_reviews_after_reload', recentReload.length > 0 && recentReload[0] === recent[0]);
  await shot('phase7-sr-memory-library-reloaded.png');

  // 7. Cloud export shows card schedules and the review log.
  token = await page.evaluate(() => localStorage.getItem('wiastro_session_token_v1'));
  const exp = await page.evaluate(async ({ api, t }) => {
    const r = await fetch(api + '/api/account/export', { headers: { Authorization: 'Bearer ' + t } });
    return { status: r.status, body: r.ok ? await r.json() : await r.text() };
  }, { api: API, t: token });
  if (exp.status !== 200) throw new Error('export status ' + exp.status);
  const d = exp.body.progress.data;
  const customId = Object.keys(d.cards || {}).find((k) => k.startsWith('c'));
  result.cloud = {
    exportStatus: exp.status,
    progressVersion: exp.body.progress.version,
    customDeck: (d.customDecks || []).map((x) => ({ id: x.id, name: x.name, cards: x.cards.length })),
    customCardSchedule: customId ? d.cards[customId]['0'] : null,
    builtinCards: d.cards['7'],
    reviewsCount: (d.reviews || []).length,
    reviewsNewestFirst: (d.reviews || []).slice(0, 12).map((r) => ({ deckId: r.deckId, cardIndex: r.cardIndex, rating: r.rating, before: r.before, after: r.after, date: r.date })),
  };
  console.log('CLOUD', JSON.stringify(result.cloud, null, 2));

  result.pageErrors = pageErrors;
  result.spacedRepetitionOk = pageErrors.length === 0
    && optionTexts.join('|') === 'Again · 10 min|Hard · 1 day|Good · 1 day|Easy · 3 days'
    && notice1.includes('10 min → 1 day')
    && notice1.includes('next review in 1 day')
    && n2.includes('10 min → 10 min')
    && n2.includes('next review in 10 minutes')
    && result.cloud.builtinCards['0'].interval === 1
    && result.cloud.builtinCards['1'].interval === 1 && result.cloud.builtinCards['1'].reps === 2
    && result.cloud.builtinCards['3'].interval === 1
    && result.cloud.builtinCards['5'].interval === 3
    && result.cloud.reviewsCount === 10
    && result.cloud.reviewsNewestFirst[0].deckId === '7' && result.cloud.reviewsNewestFirst[0].rating === 'good';
  ok('spaced_repetition_ui_verified', result.spacedRepetitionOk);
} catch (e) {
  result.errors.push(String(e && e.stack || e));
  console.error('ERROR', e);
  try { await shot('phase7-sr-error.png'); } catch (e2) {}
  result.pageErrors = pageErrors;
} finally {
  // 8. Delete the account through the UI, even if a check failed.
  try {
    await page.goto(`${BASE}/app/account`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('heading', { name: 'Account settings' }).waitFor({ timeout: 20000 });
    await page.getByRole('button', { name: 'Delete account…' }).click();
    await page.getByLabel('Enter your password to confirm').fill(password);
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.waitForURL(/\/login/, { timeout: 20000 });
    ok('account_deleted_via_ui', 'redirected to /login');
    const login = await fetch(API + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
    ok('login_after_delete_status', login.status);
    const me = await fetch(API + '/api/auth/me', { headers: { Authorization: 'Bearer ' + token } });
    const meBody = await me.json();
    ok('old_session_after_delete', { status: me.status, user: meBody.user });
    result.deleted = login.status === 401 && meBody.user === null;
  } catch (e) {
    result.errors.push('cleanup: ' + String(e && e.message || e));
    console.error('CLEANUP ERROR', e);
  }
  result.finishedAt = new Date().toISOString();
  fs.writeFileSync('e2e-artifacts/phase7-sr-result.json', JSON.stringify(result, null, 2));
  await browser.close();
}
if (!result.spacedRepetitionOk || !result.deleted || result.errors.length) process.exitCode = 1;
