import { test, expect } from '@playwright/test';
import {
  PASSWORD, TOKEN_KEY, NAME, uniqueEmail, loginViaUi, logoutViaUi,
  testClientIp, trackPageErrors,
} from './helpers.js';

/* ---------- Phase 9 helpers: independent accounts through the API ---------- */

async function registerApi(request, { name = NAME, email = uniqueEmail('e2e.p9'), password = PASSWORD } = {}) {
  const res = await request.post('/api/auth/register', {
    headers: { 'CF-Connecting-IP': testClientIp() },
    data: { name, email, password, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true },
  });
  expect(res.status(), `register ${email}`).toBe(201);
  const body = await res.json();
  return { name, email, password, token: body.token, id: body.user.id, user: body.user };
}

function validSession(id, overrides = {}) {
  return {
    id,
    gameSlug: 'mental-math',
    skill: 'number-skills',
    score: 210,
    accuracy: 0.92,
    minutes: 2,
    level: 5,
    finalLevel: 5,
    startLevel: 5,
    correct: 11,
    total: 12,
    medianMs: 820,
    date: new Date().toISOString(),
    ...overrides,
  };
}

async function seedProgress(request, token, name, sessions = []) {
  const data = {
    setup: { done: true, name, timezone: 'UTC', startLevel: 3 },
    settings: { dailyGoal: 20, sessionLength: 8 },
    sessions,
  };
  const put = await request.put('/api/data', {
    headers: { Authorization: `Bearer ${token}` },
    data: { data, version: 0 },
  });
  expect(put.status(), 'seed progress').toBe(200);
}

async function createSocialUser(request, { name = NAME, email = uniqueEmail('e2e.p9'), sessions = [], profile = null } = {}) {
  const user = await registerApi(request, { name, email });
  await seedProgress(request, user.token, name, sessions.length ? sessions : [validSession('sess_' + user.id.replace(/\W/g, ''))]);
  if (profile) {
    const res = await request.patch('/api/community/profile', {
      headers: { Authorization: `Bearer ${user.token}` },
      data: profile,
    });
    expect(res.status(), 'profile update').toBe(200);
  }
  return user;
}

async function useToken(page, token) {
  await page.goto('/login');
  await page.evaluate(([key, value]) => { try { localStorage.setItem(key, value); } catch (e) { /* ignore */ } }, [TOKEN_KEY, token]);
}

async function api(request, method, path, token, data) {
  const res = await request.fetch(path, {
    method,
    headers: { Authorization: `Bearer ${token}` },
    ...(data !== undefined ? { data } : {}),
  });
  let body = null;
  try { body = await res.json(); } catch (e) { body = null; }
  return { status: res.status(), body };
}

/* ---------- 1. Age and policy acceptance ---------- */

test.describe('Phase 9 age and policy acceptance', () => {
  test('registration requires an explicit 18+ confirmation and policy acceptance', async ({ page, request }) => {
    const errors = trackPageErrors(page);
    const email = uniqueEmail('e2e.p9.age');
    await page.goto('/login');
    await page.getByRole('button', { name: 'Register an account' }).click();
    await page.getByPlaceholder('Enter your name').fill('Adult Tester');
    await page.getByPlaceholder('Enter your email').fill(email);
    await page.getByPlaceholder('Enter Password').fill(PASSWORD);

    // Incomplete: no age confirmation.
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.locator('.error')).toContainText(/18 and older/i);
    await expect(page).toHaveURL(/\/login/);

    // Age confirmed, policies not accepted.
    await page.getByLabel(/I confirm that I am 18 years of age or older/).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.locator('.error')).toContainText(/accept the Terms of Service and Privacy Policy/i);
    await expect(page).toHaveURL(/\/login/);

    // Complete: account is created and age method is self-attestation.
    await page.getByLabel(/I have read and accept the/).check();
    await page.getByRole('button', { name: 'Create account' }).click();
    await page.waitForURL(/\/welcome/, { timeout: 20_000 });
    const me = await page.evaluate(async () => {
      const res = await fetch('/api/auth/me');
      return res.json();
    });
    expect(me.user.ageConfirmed).toBe(true);
    expect(me.user.ageMethod).toBe('self_attestation');
    expect(me.user.needsPolicyAcceptance).toBe(false);
    expect(me.user.termsVersion).toBeTruthy();
    errors.assertClean();

    // API rejects ineligible, incomplete and unaccepted registrations.
    const base = { name: 'Api Tester', password: PASSWORD };
    const under = await request.post('/api/auth/register', {
      headers: { 'CF-Connecting-IP': testClientIp() },
      data: { ...base, email: uniqueEmail('e2e.p9.under'), ageConfirmed: false, acceptTerms: true, acceptPrivacy: true },
    });
    expect(under.status()).toBe(403);
    expect((await under.json()).code).toBe('age_ineligible');

    const missing = await request.post('/api/auth/register', {
      headers: { 'CF-Connecting-IP': testClientIp() },
      data: { ...base, email: uniqueEmail('e2e.p9.missing') },
    });
    expect(missing.status()).toBe(400);
    expect((await missing.json()).code).toBe('age_required');

    const noPolicy = await request.post('/api/auth/register', {
      headers: { 'CF-Connecting-IP': testClientIp() },
      data: { ...base, email: uniqueEmail('e2e.p9.policy'), ageConfirmed: true, acceptTerms: false, acceptPrivacy: false },
    });
    expect(noPolicy.status()).toBe(400);
    expect((await noPolicy.json()).code).toBe('policy_not_accepted');
  });
});

/* ---------- 2. Community, privacy, sharing and interactions ---------- */

test.describe('Phase 9 community', () => {
  test('shares chosen results, enforces followers visibility, and supports reactions, comments, follow and reporting', async ({ page, request, isMobile }) => {
    test.skip(!!isMobile, 'Desktop flow; mobile layout is covered separately.');
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    const suffix = String(Date.now());
    const ava = await createSocialUser(request, {
      name: `Ava ${suffix}`,
      profile: { displayName: `Ava ${suffix}`, avatar: 'star', bio: 'Training every day.', publicProfile: true, leaderboardOptIn: true },
    });
    const ben = await createSocialUser(request, {
      name: `Ben ${suffix}`,
      profile: { displayName: `Ben ${suffix}`, avatar: 'target', bio: 'Logic fan.', publicProfile: true, leaderboardOptIn: true },
    });

    // Ben publishes a followers-only text post directly through the API.
    const followersPost = `Followers only note ${suffix}`;
    const created = await api(request, 'POST', '/api/community/posts', ben.token, { kind: 'text', body: followersPost, visibility: 'followers' });
    expect(created.status).toBe(201);

    await useToken(page, ava.token);
    await page.goto('/app/community');
    await expect(page.getByRole('heading', { level: 1, name: 'Better together' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(followersPost)).toHaveCount(0);

    // Publish a text post through the composer.
    const textPost = `Hello community ${suffix}`;
    await page.getByRole('button', { name: 'New post' }).click();
    await page.getByPlaceholder('Share a training tip, ask a question or cheer someone on.').fill(textPost);
    await page.getByRole('button', { name: 'Publish post' }).click();
    await expect(page.getByText(textPost)).toBeVisible({ timeout: 10_000 });
    await expect(page.locator('.community-composer')).toHaveCount(0);

    // Share a training result through the server-built share card.
    await page.getByRole('button', { name: 'New post' }).click();
    await expect(page.locator('.community-composer')).toBeVisible();
    await page.getByRole('button', { name: 'Training result' }).click();
    await expect(page.locator('.community-composer .share-option').first()).toBeVisible({ timeout: 10_000 });
    await page.locator('.community-composer .share-option').first().click();
    await page.getByPlaceholder('Add a short note about this share.').fill(`New best ${suffix}`);
    await page.getByRole('button', { name: 'Publish post' }).click();
    await expect(page.locator('.community-composer')).toHaveCount(0);
    const resultCard = page.locator('article.community-post', { hasText: `New best ${suffix}` });
    await expect(resultCard).toContainText('Mental Math');
    await expect(resultCard).toContainText('210');

    // Follow Ben from his public profile, then see his followers-only post in Following.
    await page.goto(`/app/community/u/${ben.id}`);
    await expect(page.getByRole('heading', { level: 1, name: `Ben ${suffix}` })).toBeVisible({ timeout: 15_000 });
    await page.getByRole('button', { name: 'Follow', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Following', exact: true })).toBeVisible();
    await page.goto('/app/community');
    await page.getByRole('button', { name: 'Following', exact: true }).click();
    const benPost = page.locator('article.community-post', { hasText: followersPost });
    await expect(benPost).toBeVisible({ timeout: 10_000 });

    // React and comment on Ben's post.
    await benPost.getByRole('button', { name: /^Like/ }).click();
    await expect(benPost.getByRole('button', { name: /^Like/ })).toHaveAttribute('aria-pressed', 'true');
    await benPost.locator('.comment-toggle').click();
    await benPost.getByPlaceholder('Add a supportive comment…').fill(`Great work ${suffix}`);
    await benPost.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect(benPost.getByText(`Great work ${suffix}`)).toBeVisible({ timeout: 10_000 });

    // Edit and delete an own text post.
    await page.getByRole('button', { name: 'Community feed', exact: true }).click();
    const ownText = page.locator('article.community-post', { hasText: textPost });
    await expect(ownText).toBeVisible({ timeout: 10_000 });
    await ownText.getByRole('button', { name: 'Edit', exact: true }).click();
    await ownText.locator('textarea').fill(`${textPost} edited`);
    await ownText.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`${textPost} edited`)).toBeVisible({ timeout: 10_000 });
    await ownText.getByRole('button', { name: 'Delete', exact: true }).click();
    await ownText.getByRole('button', { name: 'Yes, delete' }).click();
    await expect(page.getByText(`${textPost} edited`)).toHaveCount(0);

    // Report Ben's followers-only post and see status tracking in settings.
    await page.goto('/app/community');
    await page.getByRole('button', { name: 'Following', exact: true }).click();
    const benAgain = page.locator('article.community-post', { hasText: followersPost });
    await benAgain.getByRole('button', { name: 'Report', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.locator('select').selectOption('spam');
    await dialog.getByPlaceholder('Add short details for the moderator.').fill('Automated local test report.');
    await dialog.getByRole('button', { name: 'Send report' }).click();
    await expect(dialog.getByText(/Thanks\. A moderator will review this report/)).toBeVisible();
    await dialog.getByRole('link', { name: 'View my reports' }).click();
    await expect(page.getByRole('heading', { name: /My reports/i })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Automated local test report.').or(page.getByText('Open')).first()).toBeVisible();
    // Privacy: another member's email address is never shown in the community UI.
    // (The signed-in member's own address appears only in their private account banner.)
    const settingsText = await page.locator('body').innerText();
    expect(settingsText).not.toContain(ben.email);
    errors.assertClean();
  });

  test('community, leaderboard, profile and settings layouts have no horizontal overflow', async ({ page, request }) => {
    const suffix = String(Date.now());
    const user = await createSocialUser(request, {
      name: `Layout ${suffix}`,
      profile: { displayName: `Layout ${suffix}`, avatar: 'brain', publicProfile: true, leaderboardOptIn: true },
    });
    await api(request, 'POST', '/api/community/posts', user.token, { kind: 'text', body: `Layout post ${suffix}`, visibility: 'public' });
    await useToken(page, user.token);
    for (const path of ['/app/community', '/app/leaderboards', '/app/community/settings', `/app/community/u/${user.id}`, '/app/community/guidelines', '/app/account']) {
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeVisible({ timeout: 20_000 });
      await page.waitForTimeout(400);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      expect(overflow, `horizontal overflow on ${path}`).toBe(false);
    }
    // Main nav keeps five links on one row; Community is in the Account menu.
    const nav = page.locator('.mainnav a');
    await expect(nav).toHaveCount(5);
    for (const label of ['Home', 'Train', 'Discover', 'Coach', 'Progress']) {
      await expect(nav.filter({ hasText: label })).toBeVisible();
    }
    await page.getByRole('button', { name: /Account/ }).click();
    await expect(page.locator('.dropdown').getByRole('link', { name: 'Community', exact: true })).toBeVisible();
  });
});

/* ---------- 3. Leaderboards UI, privacy, movement and reporting ---------- */

test.describe('Phase 9 leaderboards', () => {
  test('shows opted-in and anonymous members, personal rank, rules, filters and empty state without leaking email', async ({ page, request, isMobile }) => {
    test.skip(!!isMobile, 'Desktop flow; mobile layout is covered separately.');
    test.setTimeout(120_000);
    const errors = trackPageErrors(page);
    const suffix = String(Date.now());
    const ava = await createSocialUser(request, {
      name: `RankA ${suffix}`,
      sessions: [validSession('sess_a_' + suffix, { score: 340, level: 8, finalLevel: 8, startLevel: 8, accuracy: 1, correct: 12, total: 12 })],
      profile: { displayName: `RankA ${suffix}`, avatar: 'star', publicProfile: true, leaderboardOptIn: true, leaderboardAnonymous: false },
    });
    const ben = await createSocialUser(request, {
      name: `RankB ${suffix}`,
      sessions: [validSession('sess_b_' + suffix, { score: 280, level: 6, finalLevel: 6, startLevel: 6, accuracy: 0.9167, correct: 11, total: 12 })],
      profile: { displayName: `RankB ${suffix}`, avatar: 'shield', publicProfile: true, leaderboardOptIn: true, leaderboardAnonymous: true },
    });

    await useToken(page, ava.token);
    await page.goto('/app/leaderboards');
    await expect(page.getByRole('heading', { level: 1, name: 'Train. Rank. Celebrate.' })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(`RankA ${suffix}`).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.locator('.podium-name, .leaderboard-member', { hasText: 'Anonymous Trainer' }).first()).toBeVisible();
    await expect(page.getByText('Better than 100% of participants').or(page.getByText(/Better than \d+% of participants/)).first()).toBeVisible();
    await expect(page.locator('.leaderboard-badge').first()).toBeVisible();
    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toContain(ben.email);
    expect(bodyText).not.toContain(`RankB ${suffix}`);

    // Period, board and empty state filters.
    await page.getByRole('button', { name: 'All-time' }).click();
    await expect(page.locator('.podium-name, .leaderboard-member', { hasText: 'Anonymous Trainer' }).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Monthly', exact: true }).click();
    await page.getByRole('button', { name: 'By skill' }).click();
    await page.getByLabel('Cognitive skill').selectOption('number-skills');
    await expect(page.getByText(`RankA ${suffix}`).first()).toBeVisible({ timeout: 10_000 });
    await page.getByRole('button', { name: 'By exercise' }).click();
    await page.getByLabel('Exercise').selectOption('n-back');
    await expect(page.getByRole('heading', { name: 'No ranked results here yet' })).toBeVisible({ timeout: 10_000 });
    await expect(page.getByText(/WiAstro never creates fake users, fake ranks or fake activity/)).toBeVisible();

    // Rules are explained.
    await page.locator('details.leaderboard-rules summary').click();
    await expect(page.getByText('How points are scored')).toBeVisible();
    await expect(page.getByText('How we keep it fair')).toBeVisible();
    await expect(page.getByText(/best attempt per exercise/i).first()).toBeVisible();

    // Report a suspicious entry.
    await page.getByRole('button', { name: 'Global' }).click();
    await page.getByRole('button', { name: 'Weekly' }).click();
    const reportBtn = page.getByRole('button', { name: /Report suspicious score|^Report$/ }).first();
    await expect(reportBtn).toBeVisible({ timeout: 10_000 });
    await reportBtn.click();
    const dialog = page.getByRole('dialog');
    await dialog.locator('select').selectOption('other');
    await dialog.getByPlaceholder('Add short details for the moderator.').fill('Automated leaderboard report.');
    await dialog.getByRole('button', { name: 'Send report' }).click();
    await expect(dialog.getByText(/Thanks\. A moderator will review/)).toBeVisible();
    errors.assertClean();
  });

  test('privacy settings persist and leaderboard opt-out hides the member while viewing still works', async ({ page, request, isMobile }) => {
    test.skip(!!isMobile, 'Desktop flow; mobile layout is covered separately.');
    const errors = trackPageErrors(page);
    const suffix = String(Date.now());
    const user = await createSocialUser(request, { name: `Privacy ${suffix}` });
    await useToken(page, user.token);
    await page.goto('/app/community/settings');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/self-reported|self-confirmed/i).first()).toBeVisible();
    await page.getByPlaceholder('e.g. FocusFox').fill(`Private ${suffix}`);
    await page.getByRole('button', { name: 'Save settings' }).click();
    await expect(page.getByText(/saved/i).first()).toBeVisible({ timeout: 10_000 });

    // Opt in through the API, then verify the member appears, then opt out and verify removal.
    const on = await api(request, 'PATCH', '/api/community/profile', user.token, { displayName: `Private ${suffix}`, publicProfile: true, leaderboardOptIn: true });
    expect(on.status).toBe(200);
    await page.goto('/app/leaderboards');
    await expect(page.getByText(`Private ${suffix}`).first()).toBeVisible({ timeout: 15_000 });
    const off = await api(request, 'PATCH', '/api/community/profile', user.token, { leaderboardOptIn: false });
    expect(off.status).toBe(200);
    await page.reload();
    await expect(page.getByText('You are training privately')).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(`Private ${suffix}`)).toHaveCount(0);
    // Still able to view rankings and the join CTA.
    await expect(page.getByRole('link', { name: 'Join leaderboards' })).toBeVisible();
    errors.assertClean();
  });
});

/* ---------- 4. Moderation access, account deletion and cleanup ---------- */

test.describe('Phase 9 account and moderation', () => {
  test('admin dashboard is protected, and account deletion removes community content and rankings', async ({ page, request, browser, isMobile }) => {
    test.skip(!!isMobile, 'Desktop flow; mobile layout is covered separately.');
    test.setTimeout(150_000);
    const errors = trackPageErrors(page);
    const suffix = String(Date.now());
    const leaver = await createSocialUser(request, {
      name: `Leaver ${suffix}`,
      profile: { displayName: `Leaver ${suffix}`, publicProfile: true, leaderboardOptIn: true },
    });
    const viewer = await createSocialUser(request, {
      name: `Viewer ${suffix}`,
      profile: { displayName: `Viewer ${suffix}`, publicProfile: true, leaderboardOptIn: true },
    });
    const post = await api(request, 'POST', '/api/community/posts', leaver.token, { kind: 'text', body: `Delete me ${suffix}`, visibility: 'public' });
    expect(post.status).toBe(201);

    // Normal members cannot open moderation; the API also refuses.
    await useToken(page, viewer.token);
    await page.goto('/app/moderation');
    await expect(page.getByRole('heading', { name: 'Admin access is required' })).toBeVisible({ timeout: 20_000 });
    const denied = await api(request, 'GET', '/api/admin/moderation', viewer.token);
    expect(denied.status).toBe(403);

    // Viewer sees the post in the feed.
    await page.goto('/app/community');
    await expect(page.getByText(`Delete me ${suffix}`)).toBeVisible({ timeout: 20_000 });

    // Leaver deletes the account through the UI, which removes their community content.
    await useToken(page, leaver.token);
    await page.goto('/app/account');
    await page.getByRole('button', { name: 'Delete account…' }).click();
    await page.getByLabel('Enter your password to confirm').fill(PASSWORD);
    await page.getByRole('button', { name: 'Delete my account' }).click();
    await page.waitForURL(/\/login/, { timeout: 20_000 });

    const gone = await api(request, 'POST', '/api/auth/login', null, {});
    expect(gone.status).toBeGreaterThanOrEqual(400);
    const profile = await api(request, 'GET', `/api/community/users/${leaver.id}`, viewer.token);
    expect(profile.status).toBe(404);
    const exportLeaver = await api(request, 'GET', '/api/account/export', leaver.token);
    expect(exportLeaver.status).toBe(401);
    const feed = await api(request, 'GET', '/api/community/feed?tab=all', viewer.token);
    expect(JSON.stringify(feed.body)).not.toContain(`Delete me ${suffix}`);
    const board = await api(request, 'GET', '/api/leaderboards?board=global&period=weekly', viewer.token);
    expect(JSON.stringify(board.body)).not.toContain(leaver.id);
    expect(JSON.stringify(board.body)).not.toContain(`Leaver ${suffix}`);
    errors.assertClean();
  });

  test('blocking hides content in both directions and unblocking restores it', async ({ page, request, isMobile }) => {
    test.skip(!!isMobile, 'Desktop flow; mobile layout is covered separately.');
    const suffix = String(Date.now());
    const a = await createSocialUser(request, { name: `Blocker ${suffix}`, profile: { displayName: `Blocker ${suffix}`, publicProfile: true } });
    const b = await createSocialUser(request, { name: `Blocked ${suffix}`, profile: { displayName: `Blocked ${suffix}`, publicProfile: true } });
    await api(request, 'POST', '/api/community/posts', b.token, { kind: 'text', body: `Visible first ${suffix}`, visibility: 'public' });
    const blocked = await api(request, 'POST', `/api/community/block/${b.id}`, a.token);
    expect(blocked.status).toBe(200);
    const feedA = await api(request, 'GET', '/api/community/feed?tab=all', a.token);
    expect(JSON.stringify(feedA.body)).not.toContain(`Visible first ${suffix}`);
    const postByA = await api(request, 'POST', '/api/community/posts', a.token, { kind: 'text', body: `From blocker ${suffix}`, visibility: 'public' });
    const feedB = await api(request, 'GET', '/api/community/feed?tab=all', b.token);
    expect(JSON.stringify(feedB.body)).not.toContain(`From blocker ${suffix}`);
    // Blocked member cannot follow or react.
    const follow = await api(request, 'POST', `/api/community/follow/${a.id}`, b.token);
    expect(follow.status).toBe(403);
    const react = await api(request, 'POST', `/api/community/posts/${postByA.body.post.id}/react`, b.token, { reaction: 'like' });
    expect([403, 404]).toContain(react.status);
    const unblock = await api(request, 'DELETE', `/api/community/block/${b.id}`, a.token);
    expect(unblock.status).toBe(200);
    const feedAgain = await api(request, 'GET', '/api/community/feed?tab=all', a.token);
    expect(JSON.stringify(feedAgain.body)).toContain(`Visible first ${suffix}`);
  });
});
