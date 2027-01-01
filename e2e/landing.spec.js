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
    await expect(page.getByText('Free core training', { exact: false }).first()).toBeVisible();
    await expect(page.getByText('126 exercises across 16 game types', { exact: false }).first()).toBeVisible();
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

  test('interactive Pattern Recall preview lets guests keep playing, with a sign-up prompt after 10 plays', async ({ page }) => {
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    // Deterministic tiles: every generated sequence uses tile 1 (index 0).
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    const status = page.locator('.lp-game-status');
    const dialog = page.getByRole('dialog');
    const goodTile = page.locator('.lp-pattern-grid .lp-tile').first();
    const wrongTile = page.locator('.lp-pattern-grid .lp-tile').nth(2);
    // The old guest wording is gone.
    await expect(page.getByText('Play free rounds with no login')).toHaveCount(0);
    await expect(page.getByText('We suggest signing up after 10 rounds')).toHaveCount(0);
    await expect(page.locator('.lp-guest-note')).toHaveCount(0);

    // A guest can clear levels and keep going inside one play.
    await page.getByRole('button', { name: /Play Free Round/ }).click();
    await expect(status).toContainText(/Watch the pattern/);
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
    await goodTile.click();
    await goodTile.click();
    await expect(status).toContainText('Level 1 cleared!', { timeout: 10_000 });
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
    await expect(page.locator('.lp-score-tile').filter({ hasText: 'Level' })).toContainText('2');
    await goodTile.click();
    await goodTile.click();
    await goodTile.click();
    await expect(status).toContainText('Level 2 cleared!', { timeout: 10_000 });
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
    // A wrong tap ends play 1 with no prompt, and Play Again is enabled.
    await wrongTile.click();
    await expect(page.locator('.lp-tile.is-wrong')).toHaveCount(1);
    await expect(status).toContainText(/Good try!/);
    await expect(dialog).toHaveCount(0);

    // Plays 2-10 each end with one wrong tap; the prompt waits until play 10 ends.
    for (let play = 2; play <= 10; play++) {
      const playAgain = page.getByRole('button', { name: /Play Again/ });
      await expect(playAgain).toBeEnabled({ timeout: 5_000 });
      await expect(dialog).toHaveCount(0);
      await playAgain.click();
      await expect(status).toContainText('Your turn', { timeout: 15_000 });
      await wrongTile.click();
      await expect(status).toContainText(/Good try!/);
      if (play < 10) await expect(dialog).toHaveCount(0);
    }

    await expect(dialog).toBeVisible({ timeout: 5_000 });
    await expect(dialog.getByRole('heading', { name: 'Want to try more games?' })).toBeVisible();
    await expect(dialog.locator('p').filter({ hasText: "Sign up here — it's free." })).toBeVisible();
    await expect(dialog.getByRole('link', { name: "Sign up — it's free" })).toHaveAttribute('href', '/login?mode=register');
    await dialog.getByRole('button', { name: 'Keep playing' }).click();
    await expect(dialog).toHaveCount(0);

    // Keep playing lets the guest continue with no repeated prompt.
    const playAgain = page.getByRole('button', { name: /Play Again/ });
    await expect(playAgain).toBeEnabled();
    await playAgain.click();
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
    await wrongTile.click();
    await expect(status).toContainText(/Good try!/);
    await expect(playAgain).toBeEnabled({ timeout: 5_000 });
    await expect(dialog).toHaveCount(0);
    await playAgain.click();
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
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
    await expect(page.getByText('Yes. Core daily brain training is free right now', { exact: false })).toBeVisible();

    // Hide details collapses the section again.
    const hide = page.locator('.lp-hide-btn');
    await hide.scrollIntoViewIfNeeded();
    await hide.click();
    await expect(body).toBeHidden();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  test('a wrong tap ends the guest round with clear feedback and lets the guest play again', async ({ page }) => {
    test.setTimeout(90_000);
    await page.addInitScript(() => { Math.random = () => 0.1; });
    await page.goto('/');
    await page.getByRole('button', { name: /Play Free Round/ }).click();
    const status = page.locator('.lp-game-status');
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
    await page.locator('.lp-pattern-grid .lp-tile').nth(2).click();
    await expect(page.locator('.lp-tile.is-wrong')).toHaveCount(1);
    await expect(status).toContainText(/Good try!/);
    await expect(status).toContainText('Tap Play to try again');
    const dialog = page.getByRole('dialog');
    const playAgain = page.getByRole('button', { name: /Play Again/ });
    await expect(playAgain).toBeEnabled({ timeout: 5_000 });
    await expect(dialog).toHaveCount(0);
    await playAgain.click();
    await expect(status).toContainText('Your turn', { timeout: 15_000 });
  });

  test('homepage passes accessibility checks and works by keyboard with reduced motion', async ({ page }) => {
    test.setTimeout(150_000);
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

    // The game works by keyboard for 10 guest plays, then the sign-up dialog opens and Escape closes it.
    const wrongTile = page.locator('.lp-pattern-grid .lp-tile').nth(2);
    const status = page.locator('.lp-game-status');
    const dialog = page.getByRole('dialog');
    for (let round = 1; round <= 10; round++) {
      const playButton = page.getByRole('button', { name: round === 1 ? /Play Free Round/ : /Play Again/ });
      await expect(playButton).toBeEnabled({ timeout: 5_000 });
      await playButton.focus();
      await page.keyboard.press('Enter');
      await expect(status).toContainText('Your turn', { timeout: 15_000 });
      await wrongTile.focus();
      await page.keyboard.press('Enter');
      await expect(status).toContainText(/Good try!/);
      if (round < 10) {
        await expect(page.getByRole('button', { name: /Play Again/ })).toBeEnabled({ timeout: 5_000 });
        await expect(dialog).toHaveCount(0);
      }
    }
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

  test('how-it-works figures pair with their steps and keep their aspect ratio', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'Viewport check runs once on desktop');
    // Centre of each figure in the 1200px wide figures-row image, as a fraction of image width.
    const FIGURE_CENTERS = [89 / 1200, 420.5 / 1200, 786 / 1200, 1053 / 1200];
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      await page.locator('#how').scrollIntoViewIfNeeded();
      await page.waitForFunction(() => [...document.querySelectorAll('#how img')]
        .filter((img) => img.getBoundingClientRect().width > 0)
        .every((img) => img.complete && img.naturalWidth > 0), null, { timeout: 15_000 });
      const info = await page.evaluate(() => {
        const box = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, top: b.top, bottom: b.bottom, w: b.width, h: b.height, cx: b.left + b.width / 2 }; };
        const comicWrap = document.querySelector('.lp-comic-wrap');
        const comic = comicWrap.querySelector('img');
        const steps = [...document.querySelectorAll('.lp-step')];
        return {
          comicVisible: getComputedStyle(comicWrap).display !== 'none',
          comic: { ...box(comic), natW: comic.naturalWidth, natH: comic.naturalHeight },
          stepCenters: steps.map((s) => box(s).cx),
          strip: steps.map((s) => {
            const img = s.querySelector('.lp-step-art');
            const h3 = s.querySelector('h3');
            const ib = box(img);
            const hb = box(h3);
            return {
              visible: getComputedStyle(img).display !== 'none' && ib.w > 0,
              ...ib, natW: img.naturalWidth, natH: img.naturalHeight, h3Cx: hb.cx, h3Top: hb.top,
            };
          }),
        };
      });
      if (width > 900) {
        expect(info.comicVisible, `figures row shown at ${width}px`).toBe(true);
        expect(info.comic.natW).toBe(1200);
        expect(Math.abs(info.comic.w / info.comic.h - info.comic.natW / info.comic.natH), `figures row not stretched at ${width}px`).toBeLessThan(0.02);
        info.strip.forEach((s, i) => expect(s.visible, `step ${i + 1} figure hidden at ${width}px`).toBe(false));
        info.stepCenters.forEach((cx, i) => {
          const figCx = info.comic.left + FIGURE_CENTERS[i] * info.comic.w;
          expect(Math.abs(cx - figCx), `step ${i + 1} under its figure at ${width}px`).toBeLessThan(info.comic.w * 0.06);
        });
      } else {
        expect(info.comicVisible, `figures row hidden at ${width}px`).toBe(false);
        info.strip.forEach((s, i) => {
          expect(s.visible, `step ${i + 1} figure shown at ${width}px`).toBe(true);
          expect(s.natW).toBeGreaterThan(0);
          expect(Math.abs(s.w / s.h - s.natW / s.natH), `step ${i + 1} figure not stretched at ${width}px`).toBeLessThan(0.02);
          expect(s.bottom, `step ${i + 1} figure above its heading at ${width}px`).toBeLessThanOrEqual(s.h3Top);
          expect(Math.abs(s.cx - s.h3Cx), `step ${i + 1} figure centred over its heading at ${width}px`).toBeLessThanOrEqual(2);
        });
      }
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
