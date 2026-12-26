// Phase 10 cross-browser and viewport check (automated emulation only).
// Opens public pages on the chosen site in real Chromium and Firefox engines at
// phone, tablet, laptop and desktop sizes. It does not create accounts and does
// not change data. WebKit can be requested with BROWSERS=chromium,firefox,webkit
// where the host has the graphics libraries WebKit needs.
//
//   node scripts/phase10-cross-device.mjs
//   BASE_URL=http://127.0.0.1:3000 BROWSERS=chromium node scripts/phase10-cross-device.mjs
import { chromium, firefox, webkit } from 'playwright';
import { existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

function findLibDirs(root, out = []) {
  try { if (!statSync(root).isDirectory()) return out; } catch (e) { return out; }
  const files = readdirSync(root);
  if (files.some((f) => f.includes('.so'))) out.push(root);
  for (const f of files) {
    if (f === 'share' || f === 'doc' || f === 'man' || f === 'include') continue;
    const p = join(root, f);
    try { if (statSync(p).isDirectory()) findLibDirs(p, out); } catch (e) { /* ignore */ }
  }
  return out;
}

// Same no-root shared library fallback as e2e/run.mjs.
const libRoot = process.env.PLAYWRIGHT_LIB_PATH || '/tmp/pwlibs';
if (existsSync(libRoot) && process.platform === 'linux') {
  const dirs = findLibDirs(libRoot);
  if (dirs.length) process.env.LD_LIBRARY_PATH = [dirs.join(':'), process.env.LD_LIBRARY_PATH || ''].filter(Boolean).join(':');
  if (!process.env.FONTCONFIG_FILE && existsSync('/tmp/pwfonts/fonts.conf')) process.env.FONTCONFIG_FILE = '/tmp/pwfonts/fonts.conf';
}

const BASE = (process.env.BASE_URL || 'https://app.wiastro.com').replace(/\/+$/, '');
const browserNames = (process.env.BROWSERS || 'chromium,firefox').split(',').map((s) => s.trim()).filter(Boolean);
const ENGINES = { chromium, firefox, webkit };

const VIEWPORTS = [
  { name: 'small phone 320x568', width: 320, height: 568, touch: true },
  { name: 'iPhone 13 390x844', width: 390, height: 844, touch: true },
  { name: 'Android 412x915', width: 412, height: 915, touch: true },
  { name: 'tablet portrait 768x1024', width: 768, height: 1024, touch: true },
  { name: 'tablet landscape 1024x768', width: 1024, height: 768, touch: true },
  { name: 'laptop 1366x768', width: 1366, height: 768, touch: false },
  { name: 'desktop 1440x900', width: 1440, height: 900, touch: false },
];

const ROUTES = ['/', '/login', '/privacy'];

async function checkViewport(browserName, browser, vp) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    hasTouch: vp.touch,
    isMobile: browserName === 'chromium' ? vp.touch : undefined,
  });
  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  const failed = [];
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)); });
  page.on('pageerror', (e) => pageErrors.push(String(e.message || e).slice(0, 200)));
  page.on('requestfailed', (r) => failed.push(r.url().slice(0, 160)));

  const routes = [];
  for (const route of ROUTES) {
    const errorsBefore = consoleErrors.length + pageErrors.length;
    let response;
    let navigationError = null;
    try {
      response = await page.goto(BASE + route, { waitUntil: 'load', timeout: 30_000 });
      await page.locator('h1').first().waitFor({ state: 'visible', timeout: 10_000 }).catch(() => {});
      await page.waitForTimeout(300);
    } catch (e) { navigationError = String(e.message || e).slice(0, 200); }
    const info = await page.evaluate(() => {
      const h1 = document.querySelector('h1');
      const hero = document.querySelector('img.lp-photo-hero');
      // Lazy images below the fold are not loaded yet, so only flag images that
      // completed with no pixels (a real failed load).
      const broken = [...document.images].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.getAttribute('src')).slice(0, 5);
      const cta = [...document.querySelectorAll('a')].find((a) => (a.textContent || '').trim() === 'Try WiAstro for Free');
      return {
        url: location.pathname,
        title: document.title,
        h1: h1 ? h1.textContent.trim().slice(0, 120) : '',
        h1Visible: !!(h1 && h1.getBoundingClientRect().width > 0),
        overflowPx: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - window.innerWidth,
        heroLoaded: hero ? !!(hero.complete && hero.naturalWidth > 0) : null,
        brokenImages: broken,
        ctaHref: cta ? cta.getAttribute('href') : null,
      };
    }).catch(() => null);
    routes.push({
      route,
      status: response ? response.status() : null,
      navigationError,
      ...info,
      newErrors: consoleErrors.length + pageErrors.length - errorsBefore,
    });
  }

  // Signed-out /app must redirect to /login.
  let appRedirect = null;
  try {
    await page.goto(BASE + '/app', { waitUntil: 'load', timeout: 30_000 });
    await page.waitForURL(/\/login(?:$|\?)/, { timeout: 8000 }).catch(() => {});
    await page.locator('h1').first().waitFor({ state: 'visible', timeout: 5000 }).catch(() => {});
    appRedirect = { path: await page.evaluate(() => location.pathname), h1: await page.locator('h1').first().textContent({ timeout: 3000 }).catch(() => '') };
  } catch (e) { appRedirect = { error: String(e.message || e).slice(0, 160) }; }

  await context.close();
  return {
    browser: browserName,
    viewport: vp.name,
    width: vp.width,
    height: vp.height,
    touch: vp.touch,
    routes,
    appRedirect,
    consoleErrors,
    pageErrors,
    failedRequests: failed,
  };
}

const results = [];
const summary = { base: BASE, startedAt: new Date().toISOString(), browsers: {}, skippedBrowsers: {}, checks: 0, passed: 0, failed: 0, issues: [] };

for (const name of browserNames) {
  const engine = ENGINES[name];
  if (!engine) { summary.skippedBrowsers[name] = 'unknown browser name'; continue; }
  let browser;
  try {
    browser = await engine.launch();
  } catch (e) {
    summary.skippedBrowsers[name] = String(e.message || e).split('\n').slice(0, 4).join(' ').slice(0, 400);
    continue;
  }
  let passed = 0;
  let failed = 0;
  for (const vp of VIEWPORTS) {
    const result = await checkViewport(name, browser, vp);
    results.push(result);
    const routeProblems = result.routes.filter((r) => r.status !== 200 || r.navigationError || !r.h1Visible || (r.overflowPx || 0) > 1 || (r.newErrors || 0) > 0 || (r.brokenImages && r.brokenImages.length > 0));
    const appOk = result.appRedirect && (result.appRedirect.path === '/login' || /train sharper/i.test(result.appRedirect.h1 || ''));
    const ok = routeProblems.length === 0 && !!appOk && result.consoleErrors.length === 0 && result.pageErrors.length === 0;
    if (ok) passed += 1; else {
      failed += 1;
      summary.issues.push({
        browser: name,
        viewport: vp.name,
        problemRoutes: routeProblems.map((r) => ({ route: r.route, status: r.status, overflowPx: r.overflowPx, newErrors: r.newErrors, h1Visible: r.h1Visible, brokenImages: r.brokenImages })),
        appRedirect: result.appRedirect,
        consoleErrors: result.consoleErrors.slice(0, 3),
        pageErrors: result.pageErrors.slice(0, 3),
      });
    }
  }
  await browser.close();
  summary.browsers[name] = { viewports: VIEWPORTS.length, passed, failed };
  summary.checks += VIEWPORTS.length;
  summary.passed += passed;
  summary.failed += failed;
}

summary.finishedAt = new Date().toISOString();
summary.note = 'Automated headless viewport emulation, not physical-device testing.';
const outDir = 'docs/phase10-evidence';
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, 'cross-device.json'), JSON.stringify({ summary, results }, null, 2) + '\n');
console.log(JSON.stringify(summary, null, 2));
process.exit(summary.failed > 0 || summary.passed === 0 ? 1 : 0);
