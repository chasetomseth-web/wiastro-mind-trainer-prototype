// Phase 8: measure cold-load performance of authenticated pages on production
// with a throwaway account, then delete the account. Writes JSON evidence.
// Run: node scripts/phase8-auth-performance.mjs
import fs from 'node:fs';
import { chromium } from 'playwright';

const API = 'https://wiastro-api-prod.chasetomseth.workers.dev';
const APP = 'https://app.wiastro.com';
const EMAIL = `phase8.perf.${Date.now()}@example.com`;
const PASSWORD = 'Phase8Perf!Pass123';
const CHROME = process.env.CHROME_PATH || '/workspace/homes/3a6c3c20b790b562ab217304/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome';

const PAGES = [
  ['dashboard', '/app', 'h1'],
  ['library', '/app/games', 'h1'],
  ['gameplay-intro', '/app/games/visual-search', 'h1'],
  ['daily-plan', '/app/plan', 'h1'],
  ['assessment', '/app/assessment', 'h1'],
  ['progress-analytics', '/app/analytics', 'h1'],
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
  const reg = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ name: 'Phase 8 Perf', email: EMAIL, password: PASSWORD }) });
  if (reg.status !== 201) throw new Error(`register failed ${reg.status} ${JSON.stringify(reg.data)}`);
  const token = reg.data.token;
  const now = new Date().toISOString();
  const data = {
    setup: { done: true, timezone: 'UTC', startLevel: 3 },
    profile: { createdAt: now, dailyGoal: 15, sessionLength: 15, setUp: true },
    settings: { dailyGoal: 15, sessionLength: 15 },
  };
  const put = await api('/api/data', { method: 'PUT', body: JSON.stringify({ data, version: 0 }) }, token);
  if (put.status !== 200) throw new Error(`seed failed ${put.status}`);

  const results = { generatedAt: new Date().toISOString(), baseUrl: APP, browser: 'Chromium headless (Playwright)', network: 'no throttling; cold full page load per route', pages: [] };
  const browser = await chromium.launch({ headless: true, executablePath: CHROME, args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  try {
    for (const [vpName, viewport, isMobile] of [['desktop', { width: 1440, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true]]) {
      const context = await browser.newContext({ viewport, isMobile, deviceScaleFactor: 1 });
      await context.addInitScript((t) => {
        try { localStorage.setItem('wiastro_session_token_v1', t); } catch (e) { /* ignore */ }
        window.__p8 = { lcp: 0, cls: 0 };
        try {
          new PerformanceObserver((list) => { for (const e of list.getEntries()) window.__p8.lcp = e.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
          new PerformanceObserver((list) => { for (const e of list.getEntries()) if (!e.hadRecentInput) window.__p8.cls += e.value; }).observe({ type: 'layout-shift', buffered: true });
        } catch (e) { /* ignore */ }
      }, token);
      for (const [name, path, sel] of PAGES) {
        const page = await context.newPage();
        const errors = [];
        page.on('pageerror', (e) => errors.push(e.message));
        const t0 = Date.now();
        await page.goto(APP + path, { waitUntil: 'load', timeout: 45000 });
        await page.waitForSelector(sel, { timeout: 20000 });
        await page.waitForTimeout(1200);
        const m = await page.evaluate(() => {
          const nav = performance.getEntriesByType('navigation')[0] || {};
          const paints = performance.getEntriesByType('paint');
          const fcp = paints.find((p) => p.name === 'first-contentful-paint');
          const res = performance.getEntriesByType('resource');
          return {
            fcp: fcp ? Math.round(fcp.startTime) : null,
            lcp: Math.round(window.__p8.lcp || 0),
            cls: Number((window.__p8.cls || 0).toFixed(4)),
            ttfb: Math.round(nav.responseStart || 0),
            domContentLoaded: Math.round(nav.domContentLoadedEventEnd || 0),
            load: Math.round(nav.loadEventEnd || 0),
            resources: res.length,
            transferKB: Math.round(res.reduce((n, r) => n + (r.transferSize || 0), 0) / 1024),
          };
        });
        results.pages.push({ viewport: vpName, page: name, path, wallMs: Date.now() - t0, ...m, pageErrors: errors });
        if (vpName === 'mobile') {
          await page.screenshot({ path: `screenshots/phase8/pages/${name}-mobile.png`, fullPage: false }).catch(() => {});
        }
        await page.close();
      }
      await context.close();
    }
  } finally {
    await browser.close();
    const del = await api('/api/account', { method: 'DELETE', body: JSON.stringify({ password: PASSWORD }) }, token);
    results.cleanup = { deleteStatus: del.status };
    const check = await api('/api/auth/me', {}, token);
    results.cleanup.sessionAfterDelete = check.status;
    fs.mkdirSync('docs/phase8-evidence', { recursive: true });
    fs.writeFileSync('docs/phase8-evidence/auth-performance.json', JSON.stringify(results, null, 2));
    console.log(JSON.stringify(results, null, 2));
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
