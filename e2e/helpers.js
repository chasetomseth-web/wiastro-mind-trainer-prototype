import { expect } from '@playwright/test';

export const PASSWORD = 'E2e-Password-123';
export const NEW_PASSWORD = 'E2e-New-Password-456';
export const NAME = 'E2E Tester';
export const TOKEN_KEY = 'wiastro_session_token_v1';

let counter = 0;
export function uniqueEmail(prefix = 'e2e') {
  counter += 1;
  return `${prefix}.${Date.now()}.${counter}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

/* ---------- UI helpers ---------- */

export async function nextSetupStep(page) {
  await page.getByRole('button', { name: /Next/ }).click();
  await page.waitForTimeout(120);
}

// Walks through the 3-step setup flow that every new account sees after registering.
export async function completeSetup(page, name = NAME) {
  await expect(page.getByText(/Step 1 of 3/)).toBeVisible();
  const nameInput = page.locator('input[placeholder="e.g. Alex"]');
  if (await nameInput.count()) await nameInput.fill(name);
  const tz = page.locator('select').first();
  if (await tz.count()) {
    const value = await tz.inputValue();
    if (!value) await tz.selectOption({ index: 1 });
  }
  await nextSetupStep(page);

  // Step 2: goals and session length. Pick the first goal.
  await page.locator('.chips').first().locator('.chip').first().click();
  await nextSetupStep(page);

  // Step 3: starting level.
  await page.locator('.optionbtn').first().click();
  await page.getByRole('button', { name: 'Finish setup' }).click();
  await page.waitForURL(/\/app$/, { timeout: 20_000 });
  await dismissTour(page);
}

// New users see the first-time guided tour. Most tests skip it unless they test the tour.
export async function dismissTour(page) {
  const skip = page.getByRole('button', { name: 'Skip tour' });
  try {
    await skip.waitFor({ state: 'visible', timeout: 1500 });
    await skip.click();
    await page.waitForTimeout(150);
  } catch (e) { /* no tour on this page or account */ }
}

export async function registerViaUi(page, { name = NAME, email = uniqueEmail(), password = PASSWORD } = {}) {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Register an account' }).click();
  await page.getByPlaceholder('Enter your name').fill(name);
  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter Password').fill(password);
  await page.getByLabel(/I confirm that I am 18 years of age or older/).check();
  await page.getByLabel(/I have read and accept the/).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await page.waitForURL(/\/welcome/, { timeout: 20_000 });
  return { email, password, name };
}

export async function loginViaUi(page, email, password) {
  await page.goto('/login');
  await page.getByPlaceholder('Enter your email').fill(email);
  await page.getByPlaceholder('Enter Password').fill(password);
  await page.getByRole('button', { name: 'Log in', exact: true }).click();
}

export async function logoutViaUi(page) {
  await page.getByRole('button', { name: /Account/ }).first().click();
  await page.getByRole('button', { name: 'Log out' }).click();
  await page.waitForURL(/\/login/, { timeout: 15_000 });
}

/* ---------- API helpers (through the Vite /api proxy) ---------- */

// Creates an account and marks setup complete through the API, then stores the
// session token so the page loads signed in. Much faster than the UI setup flow
// for tests that are not about registration itself.
// A fresh simulated client address for API-created accounts, so the Worker's
// per-address register limit does not lump every test together.
export function testClientIp() {
  return `10.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}.${Math.floor(Math.random() * 250) + 1}`;
}

export async function apiRegister(request, email, password = PASSWORD, name = NAME) {
  return request.post('/api/auth/register', {
    headers: { 'CF-Connecting-IP': testClientIp() },
    data: { name, email, password, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true },
  });
}

export async function createReadyUser(request, page, { name = NAME, email = uniqueEmail(), password = PASSWORD, onboardingCompleted = true } = {}) {
  const reg = await apiRegister(request, email, password, name);
  expect(reg.status(), 'register API status').toBe(201);
  const body = await reg.json();
  const token = body.token;
  expect(token, 'session token from register').toBeTruthy();

  const seed = {
    setup: { done: true, name, timezone: 'UTC', startLevel: 3 },
    settings: { dailyGoal: 20, sessionLength: 8 },
    onboarding: { completed: onboardingCompleted, seen: {} },
  };
  const put = await request.put('/api/data', {
    headers: { Authorization: `Bearer ${token}` },
    data: { data: seed, version: 0 },
  });
  expect(put.status(), 'seed progress status').toBe(200);

  await page.addInitScript(([key, value]) => {
    try { localStorage.setItem(key, value); } catch (e) { /* ignore */ }
  }, [TOKEN_KEY, token]);

  return { email, password, name, token };
}

export async function getExport(page, token) {
  return page.evaluate(async (t) => {
    const res = await fetch('/api/account/export', { headers: { Authorization: 'Bearer ' + t } });
    return { status: res.status, body: res.ok ? await res.json() : await res.text() };
  }, token);
}

export async function getTokenFromPage(page) {
  return page.evaluate((key) => localStorage.getItem(key), TOKEN_KEY);
}

export async function waitForSessionRecorded(page, token, slug, count = 1, timeout = 8_000) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeout) {
    const exp = await getExport(page, token);
    if (exp.status === 200) {
      last = exp.body;
      const sessions = (exp.body.progress && exp.body.progress.data && exp.body.progress.data.sessions) || [];
      const matches = sessions.filter((s) => s.gameSlug === slug);
      if (matches.length >= count) return last;
    }
    await page.waitForTimeout(250);
  }
  throw new Error(`Session for ${slug} was not saved within ${timeout} ms. Last export: ${JSON.stringify(last && last.progress && last.progress.version)}`);
}

/* ---------- Console and network error tracking ---------- */

export function trackPageErrors(page) {
  const errors = [];
  const failed = [];
  page.on('pageerror', (err) => errors.push(`pageerror: ${err.message || err}`));
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    const text = msg.text();
    // Browser noise that is not caused by the app.
    if (/favicon|Failed to load resource: net::ERR_ABORTED/i.test(text) && !/api\//.test(text)) return;
    errors.push(`console.error: ${text}`);
  });
  page.on('response', (res) => {
    if (res.status() < 400) return;
    // A 409 on progress save is the normal conflict reply; the app merges and retries.
    if (res.status() === 409 && res.request().method() === 'PUT' && res.url().includes('/api/data')) return;
    failed.push(`${res.status()} ${res.request().method()} ${res.url()}`);
  });
  return {
    errors,
    failed,
    assertClean() {
      expect(errors, 'console or page errors').toEqual([]);
      expect(failed, 'failed network requests').toEqual([]);
    },
  };
}
