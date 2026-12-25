// Phase 7 keyboard-only smoke check and current homepage screenshots (Chromium).
// Uses only keyboard input for the login path. It does not replace a real
// screen-reader test. Writes e2e-artifacts/phase7-keyboard-result.json.
import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = 'https://app.wiastro.com';
fs.mkdirSync('screenshots/phase7', { recursive: true });
const result = { startedAt: new Date().toISOString(), steps: [], pageErrors: [] };
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });

const focusInfo = (page) => page.evaluate(() => {
  const el = document.activeElement;
  if (!el) return null;
  const cs = getComputedStyle(el);
  return {
    tag: el.tagName.toLowerCase(),
    text: (el.innerText || el.getAttribute('aria-label') || el.getAttribute('placeholder') || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    href: el.getAttribute('href') || undefined,
    outlineStyle: cs.outlineStyle,
    outlineWidth: cs.outlineWidth,
  };
});

try {
  // Homepage screenshots.
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p.screenshot({ path: 'screenshots/phase7/homepage-desktop.png', fullPage: true });
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const p = await ctx.newPage();
    await p.goto(BASE + '/', { waitUntil: 'networkidle' });
    await p.screenshot({ path: 'screenshots/phase7/homepage-mobile.png', fullPage: true });
    await ctx.close();
  }

  // Keyboard-only path: homepage -> Log in link -> login form -> error on bad credentials.
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => result.pageErrors.push(e.message));
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.evaluate(() => { document.body.focus(); });
  let reachedLogin = false;
  for (let i = 0; i < 25 && !reachedLogin; i++) {
    await page.keyboard.press('Tab');
    const info = await focusInfo(page);
    result.steps.push({ key: 'Tab', focused: info });
    if (info && info.tag === 'a' && /log in/i.test(info.text)) reachedLogin = true;
  }
  result.loginLinkReachedByTab = reachedLogin;
  if (!reachedLogin) throw new Error('Login link was not reached with Tab within 25 presses');
  const linkFocus = await focusInfo(page);
  result.loginLinkFocusVisible = !!linkFocus && linkFocus.outlineStyle !== 'none' && parseFloat(linkFocus.outlineWidth) > 0;
  await page.keyboard.press('Enter');
  await page.waitForURL(/\/login/, { timeout: 15000 });
  result.enterActivatedLoginLink = /\/login/.test(page.url());
  await page.screenshot({ path: 'screenshots/phase7/login-desktop.png', fullPage: true });

  // Tab to the email field, type a fake address, Tab to password, type, Tab to Log in, Enter.
  let emailFocused = false;
  for (let i = 0; i < 12 && !emailFocused; i++) {
    await page.keyboard.press('Tab');
    const info = await focusInfo(page);
    if (info && info.tag === 'input' && /email/i.test(info.text)) emailFocused = true;
  }
  result.emailReachedByTab = emailFocused;
  if (!emailFocused) throw new Error('Email field was not reached with Tab');
  await page.keyboard.type('keyboard.check.nobody@example.com');
  await page.keyboard.press('Tab');
  const pwFocus = await focusInfo(page);
  result.passwordReachedByTab = !!pwFocus && pwFocus.tag === 'input';
  await page.keyboard.type('Not-A-Real-Password-1');
  let loginButtonFocused = false;
  for (let i = 0; i < 8 && !loginButtonFocused; i++) {
    await page.keyboard.press('Tab');
    const info = await focusInfo(page);
    if (info && /^log in$/i.test(info.text) && info.tag === 'button') loginButtonFocused = true;
  }
  result.loginButtonReachedByTab = loginButtonFocused;
  if (!loginButtonFocused) throw new Error('Log in button was not reached with Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const bodyText = await page.locator('body').innerText();
  result.errorShownAfterBadLogin = /email and password do not match|do not match a WIASTRO account/i.test(bodyText);
  result.finalUrl = page.url();
  await page.screenshot({ path: 'screenshots/phase7/login-keyboard-error.png', fullPage: true });
  result.passed = result.loginLinkReachedByTab && result.enterActivatedLoginLink && result.emailReachedByTab && result.passwordReachedByTab && result.loginButtonReachedByTab && result.errorShownAfterBadLogin && result.pageErrors.length === 0;
  await ctx.close();
} catch (e) {
  result.error = String(e && e.message || e);
  result.passed = false;
} finally {
  result.finishedAt = new Date().toISOString();
  fs.writeFileSync('e2e-artifacts/phase7-keyboard-result.json', JSON.stringify(result, null, 2));
  await browser.close();
}
console.log(JSON.stringify({ passed: result.passed, loginLinkReachedByTab: result.loginLinkReachedByTab, loginLinkFocusVisible: result.loginLinkFocusVisible, enterActivatedLoginLink: result.enterActivatedLoginLink, emailReachedByTab: result.emailReachedByTab, passwordReachedByTab: result.passwordReachedByTab, loginButtonReachedByTab: result.loginButtonReachedByTab, errorShownAfterBadLogin: result.errorShownAfterBadLogin, pageErrors: result.pageErrors, error: result.error }, null, 2));
if (!result.passed) process.exitCode = 1;
