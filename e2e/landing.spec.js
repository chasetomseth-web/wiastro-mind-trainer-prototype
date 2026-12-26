import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createReadyUser, uniqueEmail, trackPageErrors } from './helpers.js';

test.describe('public landing page', () => {
  test('loads at the root without authentication and shows the main offer', async ({ page }) => {
    const errors = trackPageErrors(page);
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Train your brain.');
    await expect(page.getByRole('heading', { level: 2, name: 'Try it right now.' })).toBeVisible();
    await expect(page.getByText('$0 forever', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('126 engaging brain exercises', { exact: false })).toBeVisible();
    await expect(page.getByText('12 cognitive skills', { exact: false }).first()).toBeVisible();

    const register = page.locator('.lp-hero-copy a.cta-primary');
    await expect(register).toBeVisible();
    await expect(register).toHaveAttribute('href', '/login?mode=register');
    await expect(register).toHaveText('Try WiAstro for Free');
    const start = page.locator('.lp-header-cta');
    await expect(start).toBeVisible();
    await expect(start).toHaveAttribute('href', '/login?mode=register');
    await expect(start).toHaveText('Try WiAstro for Free');
    errors.assertClean();
  });

  test('keeps every legal and support route working for signed-out visitors', async ({ page }) => {
    for (const path of ['/privacy', '/terms', '/subscription-policy', '/disclaimer', '/contact', '/data-requests']) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(path.replace('/', '\\/') + '$'));
      await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 15_000 });
    }
  });

  test('register CTA opens the registration form and the sign-in route still works', async ({ page }) => {
    await page.goto('/');
    await page.locator('.lp-hero-copy a.cta-primary').click();
    await expect(page).toHaveURL(/\/login\?mode=register/);
    await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Create account' })).toBeVisible();

    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome to WIASTRO' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole('button', { name: 'Log in', exact: true })).toBeVisible();
  });

  test('interactive Pattern Recall preview starts, takes input and gates guest play with real auth links', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = trackPageErrors(page);
    // Deterministic tiles: every generated sequence uses tile 1 (index 0).
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    await page.getByRole('button', { name: /Play Free Round/ }).click();
    await expect(page.locator('.lp-game-status')).toContainText(/Watch the pattern/);
    await expect(page.locator('.lp-game-status')).toContainText('Your turn', { timeout: 15_000 });
    const tile = page.locator('.lp-pattern-grid .lp-tile').first();
    await tile.click();
    await tile.click();
    await expect(page.locator('.lp-game-status')).toContainText(/Free round complete/, { timeout: 10_000 });

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByRole('heading', { name: 'Keep playing free.' })).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Create free account' })).toHaveAttribute('href', '/login?mode=register');
    await expect(dialog.getByRole('link', { name: 'Log in' })).toHaveAttribute('href', '/login');
    await dialog.getByRole('button', { name: 'Keep exploring the page' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Sign In Free to Keep Playing/ })).toBeVisible();
    errors.assertClean();
  });

  test('experience preview opens and the interactive examples respond', async ({ page }) => {
    test.setTimeout(60_000);
    await page.goto('/');
    const body = page.locator('#experience-body');
    await expect(body).toBeHidden();
    const toggle = page.locator('.lp-toggle-btn');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(body).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'See your progress take shape.' })).toBeVisible();

    // Daily workout checklist toggles and updates progress.
    await expect(body.getByText('3 of 6 complete')).toBeVisible();
    await body.getByRole('button', { name: /Reasoning drill/ }).click();
    await expect(body.getByText('4 of 6 complete')).toBeVisible();
    await expect(body.getByRole('button', { name: /Reasoning drill/ })).toHaveAttribute('aria-pressed', 'true');

    // Adaptive level explorer updates the sample card.
    const levels = body.getByRole('group', { name: 'Difficulty levels 1 to 10' });
    await levels.getByRole('button', { name: '7', exact: true }).click();
    await expect(body.getByRole('heading', { level: 4, name: 'Level 7 of 10' })).toBeVisible();
    await expect(levels.getByRole('button', { name: '7', exact: true })).toHaveAttribute('aria-pressed', 'true');

    // Flashcard flips.
    const flashcard = body.locator('.lp-flashcard');
    await expect(flashcard).toHaveAttribute('aria-pressed', 'false');
    await flashcard.click();
    await expect(flashcard).toHaveAttribute('aria-pressed', 'true');

    // FAQ accordion opens.
    const faq = page.getByRole('button', { name: 'Is WiAstro MindTrainer really free?' });
    await faq.click();
    await expect(faq).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Yes. Core daily brain training is $0 forever', { exact: false })).toBeVisible();

    // Hide details collapses the section again.
    const hide = page.locator('.lp-hide-btn');
    await hide.scrollIntoViewIfNeeded();
    await hide.click();
    await expect(body).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('a wrong tap ends the guest round with clear feedback and the sign-up prompt', async ({ page }) => {
    test.setTimeout(60_000);
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    await page.getByRole('button', { name: /Play Free Round/ }).click();
    await expect(page.locator('.lp-game-status')).toContainText('Your turn', { timeout: 15_000 });
    await page.locator('.lp-pattern-grid .lp-tile').nth(2).click();
    await expect(page.locator('.lp-tile.is-wrong')).toHaveCount(1);
    await expect(page.locator('.lp-game-status')).toContainText(/Good try! That was your free round/);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByText('Preview best on this device')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('homepage passes accessibility checks and works by keyboard with reduced motion', async ({ page }) => {
    test.setTimeout(60_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);

    const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
    const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    expect(serious, `axe serious/critical violations: ${JSON.stringify(serious, null, 2)}`).toEqual([]);

    const motion = await page.evaluate(() => ({
      cta: getComputedStyle(document.querySelector('.lp-hero-copy .cta-primary')).animationName,
      tile: getComputedStyle(document.querySelector('.lp-tile')).transitionDuration,
    }));
    expect(motion.cta).toBe('none');
    expect(motion.tile.split(',').every((d) => parseFloat(d) <= 0.01)).toBe(true);

    // Keyboard focus starts at the brand link and shows a visible outline.
    await page.locator('body').focus();
    await page.keyboard.press('Tab');
    const focus = await page.evaluate(() => {
      const el = document.activeElement;
      const s = el ? getComputedStyle(el) : null;
      return { tag: el ? el.tagName : '', outline: s ? s.outlineStyle : '', width: s ? parseFloat(s.outlineWidth) : 0 };
    });
    expect(focus.tag).toBe('A');
    expect(focus.outline).not.toBe('none');
    expect(focus.width).toBeGreaterThanOrEqual(2);

    // The game and sign-up dialog work with the keyboard only; Escape closes the dialog.
    const firstTile = page.locator('.lp-pattern-grid .lp-tile').first();
    await page.getByRole('button', { name: /Play Free Round/ }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.lp-game-status')).toContainText('Your turn', { timeout: 15_000 });
    await firstTile.focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible({ timeout: 8_000 });
    await expect(dialog.getByRole('button', { name: 'Close sign-up prompt' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
  });

  test('homepage has no horizontal overflow at mobile, tablet and desktop widths', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport sweep runs once on desktop');
    for (const width of [320, 375, 430, 768, 1024, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
      const overflow = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(overflow.scroll, `page overflow at ${width}px`).toBeLessThanOrEqual(overflow.client + 1);
    }
  });

  test('signed-in visitors can open the app from the public homepage', async ({ page, request }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Header CTA is checked once on desktop');
    const user = await createReadyUser(request, page, { email: uniqueEmail('e2e.landing') });
    expect(user.token).toBeTruthy();
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Train your brain.');
    const open = page.locator('.lp-header-cta');
    await expect(open).toHaveText('Open WiAstro');
    await expect(open).toHaveAttribute('href', '/app');
    await open.click();
    await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
  });
});
