// Phase 8: capture all 16 game engines at desktop and mobile sizes on production
// with a throwaway account, then delete the account.
// Run: node scripts/phase8-engine-screens.mjs desktop|mobile
import fs from 'node:fs';
import { chromium } from 'playwright';

const API = 'https://wiastro-api-prod.chasetomseth.workers.dev';
const APP = 'https://app.wiastro.com';
const CHROME = process.env.CHROME_PATH || '/workspace/homes/3a6c3c20b790b562ab217304/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome';
const viewportName = process.argv[2] === 'mobile' ? 'mobile' : 'desktop';
const EMAIL = `phase8.shots.${viewportName}.${Date.now()}@example.com`;
const PASSWORD = 'Phase8Shots!Pass123';

const ENGINES = [
  ['mental-math', 'Mental Math'],
  ['speed-match', 'Speed Match'],
  ['rule-switch', 'Rule Switch'],
  ['visual-search', 'Visual Search'],
  ['sequence-logic', 'Sequence Logic'],
  ['verbal-analogies', 'Verbal Analogies'],
  ['mental-rotation', 'Mental Rotation'],
  ['emotion-recognition', 'Emotion Recognition'],
  ['impulse-control', 'Impulse Control'],
  ['n-back', 'N-Back Challenge'],
  ['target-tracker', 'Target Tracker'],
  ['go-no-go', 'Go No-Go'],
  ['memory-matrix', 'Memory Matrix'],
  ['memory-match', 'Memory Match'],
  ['sequence-recall', 'Sequence Recall'],
  ['route-optimizer', 'Route Optimizer'],
];

async function api(path, opts = {}, token) {
  const headers = { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await fetch(API + path, { ...opts, headers: { ...headers, ...(opts.headers || {}) } });
  const text = await res.text();
  let data = {};
  try { data = text ? JSON.parse(text) : {}; } catch (e) { data = { raw: text }; }
  return { status: res.status, data };
}

async function main() {
  const reg = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Phase 8 Shots', email: EMAIL, password: PASSWORD }) });
  if (reg.status !== 201) throw new Error(`register failed ${reg.status}`);
  const token = reg.data.token;
  const now = new Date().toISOString();
  await api('/api/data', { method: 'PUT', body: JSON.stringify({ data: { setup: { done: true, timezone: 'UTC', startLevel: 3 }, profile: { createdAt: now, dailyGoal: 15, sessionLength: 15, setUp: true }, settings: { dailyGoal: 15, sessionLength: 15 } }, version: 0 }) }, token);
  const viewport = viewportName === 'mobile' ? { width: 390, height: 844 } : { width: 1440, height: 900 };
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  const errors = [];
  const results = [];
  try {
    const context = await browser.newContext({ viewport, isMobile: viewportName === 'mobile', deviceScaleFactor: 1 });
    await context.addInitScript((t) => { try { localStorage.setItem('wiastro_session_token_v1', t); } catch (e) { /* ignore */ } }, token);
    const page = await context.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    fs.mkdirSync('screenshots/phase8/engines', { recursive: true });
    for (let i = 0; i < ENGINES.length; i++) {
      const [slug, label] = ENGINES[i];
      const n = String(i + 1).padStart(2, '0');
      await page.goto(`${APP}/app/games/${slug}`, { waitUntil: 'load', timeout: 45000 });
      await page.waitForSelector('h1', { timeout: 20000 });
      await page.waitForTimeout(500);
      await page.screenshot({ path: `screenshots/phase8/engines/${n}-${slug}-${viewportName}-intro.png`, fullPage: false });
      const start = page.locator('button.game-start-btn').first();
      await start.click({ timeout: 15000 });
      await page.waitForSelector('.game-play', { timeout: 15000 });
      await page.waitForTimeout(700);
      await page.screenshot({ path: `screenshots/phase8/engines/${n}-${slug}-${viewportName}-play.png`, fullPage: false });
      results.push({ engine: i + 1, slug, label, ok: true });
      console.log(`${viewportName} ${n} ${label}`);
    }
    await context.close();
  } finally {
    await browser.close();
    const del = await api('/api/account', { method: 'DELETE', body: JSON.stringify({ password: PASSWORD }) }, token);
    fs.mkdirSync('docs/phase8-evidence', { recursive: true });
    fs.writeFileSync(`docs/phase8-evidence/engine-screens-${viewportName}.json`, JSON.stringify({ generatedAt: new Date().toISOString(), viewport: viewportName, engines: results, pageErrors: errors, cleanup: { deleteStatus: del.status } }, null, 2));
    console.log('done', viewportName, 'engines', results.length, 'errors', errors.length, 'delete', del.status);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
