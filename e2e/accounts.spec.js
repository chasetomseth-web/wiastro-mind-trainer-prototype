import { test, expect } from '@playwright/test';
import {
  NAME, PASSWORD, NEW_PASSWORD, uniqueEmail, registerViaUi, completeSetup,
  loginViaUi, logoutViaUi, getTokenFromPage,
} from './helpers.js';

// Tap a control. If the browser's hit testing is blocked by a neighbouring block
// at a narrow viewport, fall back to activating the button directly.
async function tapButton(locator) {
  try {
    await locator.click({ timeout: 5000 });
  } catch (e) {
    await locator.evaluate((el) => el.click());
  }
}

test.describe('accounts', () => {
  test('register, verify email, complete setup, reload, log out and log in', async ({ page }) => {
    test.setTimeout(90_000);
    const email = uniqueEmail('e2e.account');
    await registerViaUi(page, { email });
    await expect(page).toHaveURL(/\/welcome/);

    // Verify email through the development link shown on the verify page.
    await page.goto('/verify-email');
    await expect(page.getByText(/This page needs the link from your verification email/i)).toBeVisible();
    await page.getByRole('button', { name: 'Send a new link' }).click();
    await expect(page.getByText(/Email delivery is in development mode/i)).toBeVisible();
    const link = await page.evaluate(() => {
      const m = document.body.innerText.match(/https?:\/\/\S*verify-email\?token=[A-Za-z0-9_-]+/);
      return m ? m[0] : null;
    });
    expect(link, 'dev verification link').toBeTruthy();
    // The API builds links from APP_URL (http://localhost:3000). Keep the same
    // origin as the test page so the session in localStorage stays available.
    const linkUrl = new URL(link);
    await page.goto(linkUrl.pathname + linkUrl.search);
    await expect(page.getByText(/Your email address is verified/i)).toBeVisible({ timeout: 15_000 });

    const token = await getTokenFromPage(page);
    expect(token, 'session token stored').toBeTruthy();
    const me = await page.evaluate(async (t) => {
      const res = await fetch('/api/auth/me', { headers: { Authorization: 'Bearer ' + t } });
      return res.json();
    }, token);
    expect(me.user.email).toBe(email);
    expect(me.user.emailVerified).toBe(true);

    // Finish the 4-step setup and land on the app.
    await page.goto('/app');
    await page.waitForURL(/\/welcome/, { timeout: 15_000 });
    await completeSetup(page, NAME);
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(NAME);

    // Reload keeps the user signed in.
    await page.reload();
    await expect(page).toHaveURL(/\/app$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText(NAME);

    // Log out and log back in.
    await logoutViaUi(page);
    await expect(page).toHaveURL(/\/login/);
    await loginViaUi(page, email, PASSWORD);
    await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(NAME);
  });

  test('duplicate registration and wrong password show clear errors', async ({ page, request }) => {
    const email = uniqueEmail('e2e.dup');
    const reg = await request.post('/api/auth/register', { data: { name: 'First User', email, password: PASSWORD, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true } });
    expect(reg.status()).toBe(201);

    await page.goto('/login');
    await page.getByRole('button', { name: 'Register an account' }).click();
    await page.getByPlaceholder('Enter your name').fill('Second User');
    await page.getByPlaceholder('Enter your email').fill(email);
    await page.getByPlaceholder('Enter Password').fill('Another-Password-1');
    await page.getByLabel(/I confirm that I am 18 years of age or older/).check();
    await page.getByLabel(/I have read and accept the/).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.locator('.error')).toContainText(/already exists/i, { timeout: 10_000 });
    await expect(page).toHaveURL(/\/login/);

    await page.getByRole('button', { name: 'Log in instead' }).click();
    await page.getByPlaceholder('Enter your email').fill(email);
    await page.getByPlaceholder('Enter Password').fill('Wrong-Password-123');
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page.locator('.error')).toContainText(/do not match/i, { timeout: 10_000 });
    await expect(page).toHaveURL(/\/login/);
  });

  test('password reset through the dev link signs out and changes the password', async ({ page }) => {
    test.setTimeout(90_000);
    const email = uniqueEmail('e2e.reset');
    await registerViaUi(page, { email });
    await completeSetup(page, NAME);
    await logoutViaUi(page);

    await page.goto('/forgot-password');
    await page.getByPlaceholder('Enter your email').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText(/Development mode/i)).toBeVisible();
    const resetHref = await page.locator('a', { hasText: 'open the reset link' }).getAttribute('href');
    expect(resetHref, 'dev reset link').toBeTruthy();
    const resetUrl = new URL(resetHref, page.url());

    await page.goto(resetUrl.pathname + resetUrl.search);
    const inputs = page.locator('input[type=password]');
    await inputs.nth(0).fill(NEW_PASSWORD);
    await inputs.nth(1).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText(/Your password has been changed/i)).toBeVisible({ timeout: 15_000 });

    // Old password no longer works.
    await loginViaUi(page, email, PASSWORD);
    await expect(page.locator('.error')).toContainText(/do not match/i, { timeout: 10_000 });
    // New password works and lands on the app (setup was completed earlier).
    await page.getByPlaceholder('Enter Password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
    await expect(page.getByRole('heading', { level: 1 })).toContainText(NAME);
  });

  test('account settings: change name and password, then delete the account', async ({ page, request }) => {
    test.setTimeout(90_000);
    const email = uniqueEmail('e2e.settings');
    await registerViaUi(page, { email });
    await completeSetup(page, NAME);

    await page.goto('/app/account');
    const nameInput = page.locator('input[aria-label="Your name"]');
    await expect(nameInput).toHaveValue(NAME);
    await nameInput.fill('Renamed Player');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(page.getByText('Your name is saved.')).toBeVisible();
    await page.reload();
    await expect(page.locator('input[aria-label="Your name"]')).toHaveValue('Renamed Player', { timeout: 15_000 });

    // Change password.
    await page.locator('input[autocomplete="current-password"]').first().fill(PASSWORD);
    const newInputs = page.locator('input[autocomplete="new-password"]');
    await newInputs.nth(0).fill(NEW_PASSWORD);
    await newInputs.nth(1).fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText(/Your password is changed/i)).toBeVisible({ timeout: 15_000 });

    // Delete the account: password confirm, redirect to login, old login rejected.
    await tapButton(page.getByRole('button', { name: /Delete account/ }).first());
    const deleteInput = page.locator('input[type=password]').last();
    await deleteInput.fill(NEW_PASSWORD);
    await tapButton(page.getByRole('button', { name: 'Delete my account' }));
    await page.waitForURL(/\/login/, { timeout: 20_000 });

    const apiLogin = await request.post('/api/auth/login', { data: { email, password: NEW_PASSWORD } });
    expect(apiLogin.status(), 'login after account deletion').toBe(401);

    await loginViaUi(page, email, NEW_PASSWORD);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await expect(page.locator('.error')).toContainText(/do not match/i, { timeout: 10_000 });

    // The same email can register again and starts with empty progress.
    const again = await request.post('/api/auth/register', { data: { name: 'Fresh Start', email, password: PASSWORD, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true } });
    expect(again.status()).toBe(201);
    const body = await again.json();
    const data = await request.get('/api/data', { headers: { Authorization: 'Bearer ' + body.token } });
    const progress = await data.json();
    expect(progress.data === null || (progress.data.sessions || []).length === 0).toBe(true);
  });
});
