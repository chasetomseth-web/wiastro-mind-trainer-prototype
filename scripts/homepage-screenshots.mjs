// Captures homepage evidence at desktop and mobile widths.
// Usage: BASE_URL=https://app.wiastro.com node scripts/homepage-screenshots.mjs
// Optional: OUT_DIR=screenshots/homepage CHROMIUM_PATH=/path/to/chrome
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const BASE = process.env.BASE_URL || 'http://localhost:3000';
const OUT = process.env.OUT_DIR || 'screenshots/homepage';
fs.mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});

const errors = [];

async function openPage(viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.addInitScript(() => { Math.random = () => 0.1; });
  return { context, page };
}

async function waitForImages(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const pending = [...document.images].filter((img) => !img.complete && img.getAttribute('loading') !== 'lazy');
    await Promise.race([
      Promise.all(pending.map((img) => new Promise((resolve) => {
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      }))),
      new Promise((resolve) => setTimeout(resolve, 2500)),
    ]);
  });
}

async function autoScroll(page) {
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 600) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(70);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(150);
}

async function shot(page, locator, filename, { scroll = true } = {}) {
  if (scroll) await locator.scrollIntoViewIfNeeded();
  await page.waitForTimeout(150);
  await locator.screenshot({ path: path.join(OUT, filename) });
}

async function playGuestRound(page) {
  await page.getByRole('button', { name: /Play Free Round/ }).click();
  await page.locator('.lp-game-status', { hasText: 'Your turn' }).waitFor({ timeout: 15_000 });
  const tile = page.locator('.lp-pattern-grid .lp-tile').first();
  await tile.click();
  await tile.click();
  await page.getByRole('dialog').waitFor({ state: 'visible', timeout: 8_000 });
  await page.waitForTimeout(150);
}

async function openExperience(page) {
  await page.locator('.lp-toggle-btn').click();
  await page.locator('.lp-exp-body:not([hidden])').waitFor({ state: 'visible' });
  await page.waitForTimeout(150);
}

// ---------- Desktop ----------
{
  const { context, page } = await openPage({ width: 1440, height: 900 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await waitForImages(page);
  await page.screenshot({ path: path.join(OUT, 'desktop-hero.png') });

  await autoScroll(page);
  await waitForImages(page);
  await page.screenshot({ path: path.join(OUT, 'desktop-full.png'), fullPage: true });

  await shot(page, page.locator('#how .lp-container'), 'desktop-how-it-works.png');
  await shot(page, page.locator('#play .lp-container'), 'desktop-guest-game.png');

  await playGuestRound(page);
  await page.screenshot({ path: path.join(OUT, 'desktop-registration-prompt.png') });
  await page.keyboard.press('Escape');

  await openExperience(page);
  const blocks = page.locator('.lp-exp-body .lp-exp-block');
  await shot(page, blocks.nth(0), 'desktop-dashboard-preview.png');
  await shot(page, blocks.nth(2), 'desktop-adaptive-explorer.png');
  await shot(page, page.locator('#pricing .lp-offer-inner'), 'desktop-pricing.png');
  await shot(page, page.locator('.lp-final .lp-container'), 'desktop-final-cta.png');
  await context.close();
}

// ---------- Mobile ----------
{
  const { context, page } = await openPage({ width: 390, height: 844 });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await waitForImages(page);
  await page.screenshot({ path: path.join(OUT, 'mobile-hero.png') });

  // Hide fixed bars for clean full-page and section captures; mobile-hero shows them in place.
  await page.addStyleTag({ content: '.lp-header, .lp-mobile-cta { visibility: hidden !important; }' });
  await autoScroll(page);
  await waitForImages(page);
  await page.screenshot({ path: path.join(OUT, 'mobile-full.png'), fullPage: true });

  await shot(page, page.locator('#how .lp-container'), 'mobile-how-it-works.png');
  await shot(page, page.locator('#play .lp-container'), 'mobile-guest-game.png');

  await playGuestRound(page);
  await page.screenshot({ path: path.join(OUT, 'mobile-registration-prompt.png') });
  await page.keyboard.press('Escape');

  await openExperience(page);
  const blocks = page.locator('.lp-exp-body .lp-exp-block');
  await shot(page, blocks.nth(0), 'mobile-dashboard-preview.png');
  await shot(page, blocks.nth(2), 'mobile-adaptive-explorer.png');
  await shot(page, page.locator('#pricing .lp-offer-inner'), 'mobile-pricing.png');
  await shot(page, page.locator('.lp-final .lp-container'), 'mobile-final-cta.png');
  await context.close();
}

await browser.close();

if (errors.length) {
  console.error('Page errors:', errors);
  process.exitCode = 1;
} else {
  console.log(`Saved homepage screenshots to ${OUT}`);
}
