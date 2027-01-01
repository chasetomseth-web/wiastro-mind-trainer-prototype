// Gate 7 cross-browser check for the new mobile dashboard, navigation and guided tour.
// Runs the same flows in Microsoft Edge (Chromium) and Firefox against the local stack.
// It uses the real browser binaries installed for Playwright. It is automated emulation,
// not physical-device testing.
//
//   EDGE_PATH=/tmp/edge/opt/microsoft/msedge/msedge node scripts/gate7-cross-browser.mjs
//   BROWSERS=edge,firefox node scripts/gate7-cross-browser.mjs
import { chromium, firefox } from 'playwright';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:3000').replace(/\/+$/, '');
const EDGE_PATH = process.env.EDGE_PATH || '';
const BROWSERS = (process.env.BROWSERS || (EDGE_PATH ? 'edge,firefox' : 'firefox')).split(',').map((s) => s.trim()).filter(Boolean);
const AXE = readFileSync('node_modules/axe-core/axe.min.js', 'utf8');
const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];
const PAGES = ['/app', '/app/train', '/app/games', '/app/progress', '/app/account', '/app/discover', '/app/coach'];

let seq = 0;
const ip = () => `10.${(seq = (seq + 1) % 200) + 1}.${Math.floor(Math.random() * 200) + 1}.${Math.floor(Math.random() * 200) + 1}`;

async function newUser(page) {
  const email = `g7.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
  const reg = await page.request.post(`${BASE}/api/auth/register`, {
    headers: { 'CF-Connecting-IP': ip(), Origin: BASE },
    data: { name: 'G7 Browser', email, password: 'E2e-Password-123', ageConfirmed: true, acceptTerms: true, acceptPrivacy: true },
  });
  if (reg.status() !== 201) throw new Error(`register failed ${reg.status()}`);
  const token = (await reg.json()).token;
  const put = await page.request.put(`${BASE}/api/data`, {
    headers: { Authorization: `Bearer ${token}`, Origin: BASE },
    data: { data: { setup: { done: true, name: 'G7 Browser', timezone: 'UTC', startLevel: 3 }, settings: { dailyGoal: 20, sessionLength: 8 }, onboarding: { completed: false, seen: {} } }, version: 0 },
  });
  if (put.status() !== 200) throw new Error(`seed failed ${put.status()}`);
  await page.addInitScript(([k, v]) => { try { localStorage.setItem(k, v); } catch (e) { /* ignore */ } }, ['wiastro_session_token_v1', token]);
  return token;
}

async function axe(page) {
  await page.evaluate(AXE);
  return page.evaluate(async (tags) => {
    const r = await window.axe.run(document, { runOnly: { type: 'tag', values: tags } });
    return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical').map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length }));
  }, AXE_TAGS);
}

async function runBrowser(name, browserType, launchOptions) {
  const result = { browser: name, version: null, checks: {}, fatal: null };
  let browser;
  try {
    browser = await browserType.launch({ ...launchOptions, headless: true });
    result.version = browser.version();
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/favicon/.test(m.text())) errors.push(`console: ${m.text()}`); });
    await newUser(page);

    // Desktop: first-time tour auto-starts with all 14 steps and a11y basics.
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE}/app`, { waitUntil: 'domcontentloaded' });
    const dialog = page.getByRole('dialog', { name: 'Your dashboard' });
    await dialog.waitFor({ state: 'visible', timeout: 20000 });
    result.checks.tourAutoStart = (await dialog.locator('.tour-count').innerText()).includes('Step 1 of 14');
    result.checks.navLinks = await page.locator('.mainnav a').count();
    result.checks.navLabels = await page.locator('.mainnav a').allInnerTexts();
    result.checks.axeTourOpen = await axe(page);
    result.checks.formControlsNamed = await page.evaluate(() => {
      const vis = (el) => { const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0; };
      return [...document.querySelectorAll('a[href], button, [role="button"]')].filter(vis).filter((el) => {
        if (el.getAttribute('aria-label')?.trim() || el.getAttribute('aria-labelledby')?.trim()) return false;
        if ((el.innerText || el.textContent || '').trim()) return false;
        if (el.querySelector('img[alt]')?.alt?.trim()) return false;
        return true;
      }).length;
    });
    // Keyboard: focus traps in the card, ArrowRight moves a step, Escape closes.
    await page.keyboard.press('Tab');
    result.checks.focusInCard = await page.evaluate(() => document.querySelector('.tour-card').contains(document.activeElement));
    await page.keyboard.press('ArrowRight');
    await page.getByRole('dialog', { name: "Start today's training" }).waitFor({ state: 'visible', timeout: 10000 });
    result.checks.arrowKeyStep = true;
    await page.keyboard.press('Escape');
    await page.locator('.tour-card').waitFor({ state: 'detached', timeout: 5000 });

    // Mobile viewport: no sideways scroll, 5 nav links on one row, tour bottom sheet and replay.
    await page.setViewportSize({ width: 360, height: 800 });
    const overflow = {};
    for (const path of PAGES) {
      await page.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' });
      await page.locator('h1').first().waitFor({ state: 'visible', timeout: 20000 });
      await page.waitForTimeout(200);
      overflow[path] = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth > innerWidth + 1, scrollWidth: document.documentElement.scrollWidth, innerWidth: innerWidth }));
    }
    result.checks.mobileOverflow = overflow;
    result.checks.noSidewaysScroll = Object.values(overflow).every((x) => !x.overflow);
    await page.goto(`${BASE}/app/account`, { waitUntil: 'domcontentloaded' });
    await page.locator('#tours').waitFor({ state: 'visible', timeout: 20000 });
    result.checks.tourButtons44 = await page.locator('#tours button').evaluateAll((els) => els.every((el) => el.getBoundingClientRect().height >= 44));
    result.checks.navOneRow = await page.locator('.mainnav a').evaluateAll((els) => new Set(els.map((el) => Math.round(el.getBoundingClientRect().top))).size === 1 && els.length === 5);
    await page.getByRole('button', { name: 'Replay Discover tour' }).click();
    await page.getByRole('dialog', { name: 'Discover' }).waitFor({ state: 'visible', timeout: 15000 });
    result.checks.replayNavigates = page.url().endsWith('/app/discover');
    result.checks.axeReplayOpen = await axe(page);
    await page.getByRole('button', { name: 'Skip tour' }).click();
    await page.locator('.tour-card').waitFor({ state: 'detached', timeout: 5000 });

    // Regular user cannot see moderation.
    await page.getByRole('button', { name: /Account/ }).click();
    result.checks.moderationHidden = (await page.locator('.dropdown a[href="/app/moderation"]').count()) === 0;
    await page.goto(`${BASE}/app/moderation`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(600);
    result.checks.moderationDenied = await page.getByRole('heading', { name: 'Admin access is required' }).isVisible();

    // Landscape: tour card is centered without a spotlight and fits in the viewport.
    await page.setViewportSize({ width: 740, height: 360 });
    await page.goto(`${BASE}/app/account`, { waitUntil: 'domcontentloaded' });
    await page.getByRole('button', { name: 'Replay Coach tour' }).click();
    const coach = page.getByRole('dialog', { name: 'Coach' });
    await coach.waitFor({ state: 'visible', timeout: 15000 });
    const box = await coach.boundingBox();
    result.checks.landscapeCardInside = !!box && box.y >= 0 && box.y + box.height <= 360.5;
    result.checks.landscapeNoSpotlight = (await page.locator('.tour-spotlight').count()) === 0;
    await coach.getByRole('button', { name: 'Skip tour' }).click();

    result.checks.consoleErrors = errors;
    await context.close();
  } catch (e) {
    result.fatal = String(e.message || e).slice(0, 500);
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
  return result;
}

const results = [];
for (const name of BROWSERS) {
  if (name === 'edge') {
    if (!EDGE_PATH || !existsSync(EDGE_PATH)) { results.push({ browser: 'edge', fatal: 'Edge binary not found; set EDGE_PATH.' }); continue; }
    results.push(await runBrowser('edge', chromium, { executablePath: EDGE_PATH, args: ['--no-sandbox', '--disable-gpu'] }));
  } else if (name === 'firefox') {
    results.push(await runBrowser('firefox', firefox, {}));
  }
}

const summary = results.map((r) => ({
  browser: r.browser,
  version: r.version,
  fatal: r.fatal,
  passed: !r.fatal
    && r.checks.tourAutoStart && r.checks.navLinks === 5 && r.checks.axeTourOpen?.length === 0
    && r.checks.formControlsNamed === 0 && r.checks.focusInCard && r.checks.arrowKeyStep
    && r.checks.noSidewaysScroll && r.checks.tourButtons44 && r.checks.navOneRow
    && r.checks.replayNavigates && r.checks.axeReplayOpen?.length === 0
    && r.checks.moderationHidden && r.checks.moderationDenied
    && r.checks.landscapeCardInside && r.checks.landscapeNoSpotlight
    && r.checks.consoleErrors?.length === 0,
  checks: r.checks,
}));
console.log(JSON.stringify(summary, null, 2));
if (process.env.OUT) writeFileSync(process.env.OUT, JSON.stringify(summary, null, 2) + '\n');
process.exit(summary.every((s) => s.passed) ? 0 : 1);
