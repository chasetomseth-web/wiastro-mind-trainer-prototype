import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { createReadyUser, uniqueEmail } from './helpers.js';

// Accessibility and responsive checks (WCAG 2.2 AA practices).
// Runs in both Playwright projects: desktop-chromium (1440x900) and mobile-chromium (390x844).
// The skip-link test expects `a.skip-link[href="#main-content"]` and `<main id="main-content">`
// in AppLayout (src/pages.jsx). The main agent adds that markup; see ACCESSIBILITY.md.

const AXE_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function axeSerious(page, label) {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  return bad.map((v) => ({
    id: v.id,
    impact: v.impact,
    help: v.help,
    nodes: v.nodes.slice(0, 5).map((n) => ({ target: n.target, summary: (n.failureSummary || '').replace(/\s+/g, ' ').slice(0, 240) })),
  }));
}

async function unnamedControls(page) {
  return page.evaluate(() => {
    const nameOf = (el) => {
      const aria = el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
      if (aria) return aria.trim();
      const text = (el.innerText || el.textContent || '').trim();
      if (text) return text;
      const img = el.querySelector('img[alt]');
      if (img && img.alt.trim()) return img.alt.trim();
      const title = el.getAttribute('title');
      return (title || '').trim();
    };
    const list = [...document.querySelectorAll('a[href], button, [role="button"]')].filter((el) => {
      const style = window.getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') return false;
      if (el.disabled) return false;
      if (el.getAttribute('aria-hidden') === 'true') return false;
      return true;
    });
    return list.filter((el) => !nameOf(el)).map((el) => el.outerHTML.slice(0, 140));
  });
}

test.describe('accessibility', () => {
  test('login page: labelled fields, keyboard submit, legal links, one heading', async ({ page }) => {
    await page.goto('/login');
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    await expect(page.getByLabel(/Email address/i)).toBeVisible();
    await expect(page.getByLabel(/^Password/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Show password/i })).toBeVisible();
    await expect.poll(async () => (await unnamedControls(page)).length, { message: 'unnamed controls on login' }).toBe(0);
    const imgs = await page.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('alt')));
    expect(imgs.every((alt) => typeof alt === 'string' && alt.trim().length > 0)).toBe(true);
    const legal = page.locator('nav[aria-label="Legal and support"] a');
    expect(await legal.count()).toBeGreaterThanOrEqual(6);
    await expect(page.locator('nav[aria-label="Legal and support"]').getByRole('link', { name: 'Privacy Policy', exact: true })).toBeVisible();

    // Keyboard: focus email, tab to password, tab to Show, then submit with Enter.
    await page.getByLabel(/Email address/i).focus();
    await page.keyboard.type('nobody@example.com');
    await page.keyboard.press('Tab');
    await expect(page.getByLabel(/^Password/i)).toBeFocused();
    await page.keyboard.type('Wrong-Password-1');
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: /Show password/i })).toBeFocused();
    await page.keyboard.press('Enter');
    const loginButton = page.getByRole('button', { name: 'Log in', exact: true });
    await expect(loginButton).toBeEnabled();
    await loginButton.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByText(/do not match a WIASTRO account/i)).toBeVisible({ timeout: 10_000 });

    // Register mode shows terms and privacy links.
    await page.getByRole('button', { name: 'Register an account' }).click();
    const form = page.locator('form');
    await expect(form.getByRole('link', { name: 'Terms of Service' })).toBeVisible();
    await expect(form.getByRole('link', { name: 'Privacy Policy', exact: true })).toBeVisible();
    const bad = await axeSerious(page, 'register');
    expect(bad, `axe serious/critical violations on register: ${JSON.stringify(bad, null, 2)}`).toEqual([]);
  });

  test('skip link is first in tab order and moves focus to main content', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.a11y.skip') });
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });

    const skip = page.locator('a.skip-link[href="#main-content"]');
    await expect(skip, 'AppLayout must render a skip link to #main-content').toHaveCount(1);
    await expect(page.locator('main#main-content')).toHaveCount(1);

    await page.evaluate(() => { document.body.focus(); });
    await page.keyboard.press('Tab');
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('main#main-content')).toBeFocused();
  });

  test('keyboard focus shows a visible outline', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.a11y.focus') });
    await page.goto('/app');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });

    // Tab from the top until focus lands in the main navigation.
    let found = false;
    for (let i = 0; i < 25; i++) {
      await page.keyboard.press('Tab');
      found = await page.evaluate(() => !!document.activeElement && document.activeElement.matches('.mainnav a'));
      if (found) break;
    }
    expect(found, 'keyboard can reach the main navigation').toBe(true);
    const style = await page.evaluate(() => {
      const s = window.getComputedStyle(document.activeElement);
      return { outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, boxShadow: s.boxShadow };
    });
    const visible = (style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) >= 2) || (style.boxShadow && style.boxShadow !== 'none');
    expect(visible, `focused nav link needs a visible focus ring: ${JSON.stringify(style)}`).toBe(true);
  });

  test('main pages have one h1, named controls, alt text, no serious axe issues and no overflow at 320px', async ({ page, request }) => {
    test.setTimeout(180_000);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.a11y.pages') });
    const pages = ['/app', '/app/train', '/app/workouts', '/app/progress', '/app/account', '/app/premium', '/privacy'];
    for (const path of pages) {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(400);
      await expect(page.getByRole('heading', { level: 1 }).filter({ visible: true }), `one visible h1 on ${path}`).toHaveCount(1);
      const unnamed = await unnamedControls(page);
      expect(unnamed, `unnamed controls on ${path}`).toEqual([]);
      const badAlts = await page.locator('img').evaluateAll((els) => els.filter((e) => e.getAttribute('alt') === null || !e.getAttribute('alt').trim()).map((e) => e.outerHTML.slice(0, 120)));
      expect(badAlts, `images missing alt on ${path}`).toEqual([]);
      const bad = await axeSerious(page, path);
      expect(bad, `axe serious/critical on ${path}: ${JSON.stringify(bad, null, 2)}`).toEqual([]);
    }

    // Narrow phone width: core pages and the legal page must not scroll sideways.
    for (const path of ['/app', '/app/workouts', '/app/progress', '/app/account', '/privacy']) {
      await page.setViewportSize({ width: 320, height: 700 });
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(300);
      const overflow = await page.evaluate(() => {
        const inner = window.innerWidth;
        const offenders = [...document.querySelectorAll('body *')].map((el) => {
          const r = el.getBoundingClientRect();
          return { el, r };
        }).filter(({ r }) => r.right > inner + 1 && r.width > 0 && r.height > 0)
          .slice(0, 8)
          .map(({ el, r }) => `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ').slice(0, 2).join('.')} w=${Math.round(r.width)} left=${Math.round(r.left)} right=${Math.round(r.right)}`);
        const wide = [...document.querySelectorAll('body *')].filter((el) => el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
          .slice(0, 8)
          .map((el) => `${el.tagName.toLowerCase()}.${String(el.className || '').split(' ').slice(0, 2).join('.')} client=${el.clientWidth} scroll=${el.scrollWidth}`);
        return { inner, scroll: document.documentElement.scrollWidth, bodyScroll: document.body.scrollWidth, offenders, wide };
      });
      expect(overflow.scroll, `horizontal overflow at 320px on ${path}: ${JSON.stringify(overflow)}`).toBeLessThanOrEqual(overflow.inner + 1);
    }
  });

  test('guided onboarding tour: axe scan, tab trap, keyboard steps and reduced motion', async ({ page, request }) => {
    test.setTimeout(90_000);
    await createReadyUser(request, page, { email: uniqueEmail('e2e.a11y.tour'), onboardingCompleted: false });
    await page.goto('/app');
    const dialog = page.getByRole('dialog', { name: 'Your dashboard' });
    await expect(dialog).toBeVisible({ timeout: 15_000 });
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByRole('progressbar', { name: 'Tour progress' })).toHaveAttribute('aria-valuenow', '1');
    expect(await unnamedControls(page), 'unnamed controls while the tour is open').toEqual([]);
    const bad = await axeSerious(page, 'tour step 1');
    expect(bad, `axe serious/critical violations with the tour open: ${JSON.stringify(bad, null, 2)}`).toEqual([]);

    // Tab stays inside the tour dialog.
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const inside = await page.evaluate(() => document.querySelector('.tour-card').contains(document.activeElement));
      expect(inside, 'Tab keeps focus in the tour card').toBe(true);
    }

    // Arrow keys move between steps; Escape closes the tour.
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('dialog', { name: "Start today's training" })).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('ArrowLeft');
    await expect(dialog).toBeVisible({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Reduced motion turns off the tour arrow animation and spotlight transition.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/app/account');
    await page.getByRole('button', { name: 'Replay Dashboard tour' }).click();
    const replay = page.getByRole('dialog', { name: 'Your dashboard' });
    await expect(replay).toBeVisible({ timeout: 15_000 });
    const motion = await page.evaluate(() => {
      const arrow = document.querySelector('.tour-arrow');
      const spot = document.querySelector('.tour-spotlight');
      return {
        arrow: arrow ? getComputedStyle(arrow).animationName : 'none',
        spot: spot ? parseFloat(getComputedStyle(spot).transitionDuration) : 0,
      };
    });
    expect(motion.arrow, 'tour arrow animation under reduced motion').toBe('none');
    expect(motion.spot, 'tour spotlight transition under reduced motion').toBeLessThanOrEqual(0.01);
    await replay.getByRole('button', { name: 'Skip tour' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('reduced motion cuts animations and transitions', async ({ page, request }) => {
    await createReadyUser(request, page, { email: uniqueEmail('e2e.a11y.motion') });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/app/games/mental-math');
    await expect(page.getByRole('button', { name: /Start drill/i })).toBeVisible({ timeout: 20_000 });
    const info = await page.evaluate(() => {
      const animated = [...document.querySelectorAll('*')].filter((el) => {
        const s = window.getComputedStyle(el);
        return s.animationName && s.animationName !== 'none' && parseFloat(s.animationDuration) > 0.01;
      }).map((el) => el.className).slice(0, 5);
      const btn = document.querySelector('.btn');
      const btnTransition = btn ? window.getComputedStyle(btn).transitionDuration : '';
      return { animated, btnTransition };
    });
    expect(info.animated, `animations still run under reduced motion: ${JSON.stringify(info.animated)}`).toEqual([]);
    expect(info.btnTransition.split(',').every((d) => parseFloat(d) <= 0.01), `button transition under reduced motion: ${info.btnTransition}`).toBe(true);
  });
});
