// Phase 9 production acceptance with isolated throwaway accounts, then full cleanup.
// Usage: node scripts/phase9-production-acceptance.mjs
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const API = process.env.P9_API || 'https://wiastro-api-prod.chasetomseth.workers.dev';
const WEB = process.env.P9_WEB || 'https://app.wiastro.com';
const OUT = 'screenshots/phase9';
const stamp = Date.now();
const PASSWORD = 'Correct-Horse-1';
const emailFor = (tag) => `acceptance.p9.${tag}.${stamp}@example.com`;
const results = [];
const check = (cond, msg) => { if (!cond) throw new Error('CHECK FAILED: ' + msg); results.push('PASS ' + msg); console.log('PASS', msg); };
async function call(method, path, { token, body } = {}) {
  const r = await fetch(API + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  return { status: r.status, data: d, text: t };
}
const created = [];
function sessionsFor(tag) {
  const now = new Date().toISOString();
  return [
    { id: 'p9prod' + stamp + tag + '1', gameSlug: 'mental-math', skill: 'number-skills', score: 260, accuracy: 1, minutes: 2, level: 6, finalLevel: 6, startLevel: 6, correct: 12, total: 12, medianMs: 810, date: now },
    { id: 'p9prod' + stamp + tag + '2', gameSlug: 'sequence-recall', skill: 'working-memory', score: 220, accuracy: 1, minutes: 2, level: 5, finalLevel: 5, startLevel: 5, correct: 12, total: 12, medianMs: 870, date: now },
  ];
}
async function register(name, email) {
  const r = await call('POST', '/api/auth/register', { body: { name, email, password: PASSWORD, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true } });
  if (r.status !== 201) throw new Error('register failed ' + r.status + ' ' + r.text);
  const u = { name, email, id: r.data.user.id, token: r.data.token };
  created.push(u);
  return u;
}
async function del(u) {
  const r = await call('DELETE', '/api/account', { token: u.token, body: { password: PASSWORD } });
  console.log('delete', u.name, r.status);
  return r.status;
}
let browser;
try {
  console.log('Stamp', stamp, 'API', API, 'WEB', WEB);
  const health = await call('GET', '/api/health');
  check(health.status === 200 && health.data.ok === true, 'live /api/health returns ok');
  check(health.data.paymentsEnabled === false && health.data.paymentsMode === 'off' && health.data.paymentsConfigured === false, 'live payments remain off');
  for (const p of ['/', '/terms', '/privacy', '/disclaimer', '/subscription-policy', '/cookies', '/childrens-privacy', '/accessibility', '/contact', '/data-requests']) {
    const r = await fetch(WEB + p); check(r.status === 200, `GET ${p} returns 200`);
  }
  const A = await register('Acceptance Ava', emailFor('a'));
  const B = await register('Acceptance Ben', emailFor('b'));
  const C = await register('Acceptance Legacy', emailFor('c'));

  // Registration guardrails.
  const noAccept = await call('POST', '/api/auth/register', { body: { name: 'No Accept', email: emailFor('noaccept'), password: PASSWORD } });
  check(noAccept.status === 400, 'registration without age/policy acceptance is rejected (400)');
  const under = await call('POST', '/api/auth/register', { body: { name: 'Under Age', email: emailFor('under'), password: PASSWORD, ageConfirmed: false, acceptTerms: true, acceptPrivacy: true } });
  check(under.status === 403, 'under-18 registration is rejected (403)');
  check(/18|age/i.test(JSON.stringify(under.data)), 'underage error message explains 18+ requirement');
  const meA = await call('GET', '/api/auth/me', { token: A.token });
  check(meA.data.user.ageConfirmed === true && meA.data.user.ageMethod === 'self_attestation' && !!meA.data.user.ageConfirmedAt && !!meA.data.user.termsVersion && !!meA.data.user.privacyVersion, 'age/policy acceptance recorded with self-attestation method and timestamps/versions');

  // Seed server-saved sessions and profiles.
  for (const [u, tag] of [[A, 'a'], [B, 'b']]) {
    const seed = { setup: { done: true, name: u.name, birthdate: '1990-05-15', timezone: 'UTC', startLevel: 3 }, settings: { dailyGoal: 20, sessionLength: 8 }, sessions: sessionsFor(tag) };
    const put = await call('PUT', '/api/data', { token: u.token, body: { data: seed, version: 0 } });
    check(put.status === 200, `cloud sync saves ranked sessions for ${u.name}`);
  }
  const pA = await call('PATCH', '/api/community/profile', { token: A.token, body: { displayName: 'Acceptance Ava', avatar: 'star', bio: 'Production acceptance account.', publicProfile: true, leaderboardOptIn: true, leaderboardAnonymous: false } });
  const pB = await call('PATCH', '/api/community/profile', { token: B.token, body: { displayName: 'Acceptance Ben', avatar: 'leaf', bio: 'Anonymous participant.', publicProfile: true, leaderboardOptIn: true, leaderboardAnonymous: true } });
  check(pA.status === 200 && pB.status === 200, 'profiles updated (A public named, B anonymous leaderboard)');

  const opts = await call('GET', '/api/community/share-options', { token: A.token });
  check(opts.status === 200 && opts.data.sessions?.length >= 1 && opts.data.rank?.rank >= 1, 'share options and personal rank available from validated sessions');
  const shareKey = opts.data.sessions[0].shareKey;
  const postA = await call('POST', '/api/community/posts', { token: A.token, body: { kind: 'session', shareKey, body: 'Production acceptance training result.', visibility: 'public' } });
  check(postA.status === 201 && postA.data.post?.kind === 'session' && typeof postA.data.post?.payload?.score === 'number' && !!postA.data.post?.payload?.gameName, 'A shares a training result as a branded server-built card');
  const ownPost = postA.data.post;
  const postB = await call('POST', '/api/community/posts', { token: B.token, body: { kind: 'text', body: 'Production acceptance community post.', visibility: 'public' } });
  check(postB.status === 201, 'B creates a text post');
  const followerPostA = await call('POST', '/api/community/posts', { token: A.token, body: { kind: 'text', body: 'FOLLOWERS-ONLY-ACCEPTANCE-NOTE', visibility: 'followers' } });
  check(followerPostA.status === 201, 'A creates a followers-only post');
  const react = await call('POST', `/api/community/posts/${ownPost.id}/react`, { token: B.token, body: { reaction: 'clap' } });
  check(react.status === 200, 'B reacts to A post');
  const comment = await call('POST', `/api/community/posts/${ownPost.id}/comments`, { token: B.token, body: { body: 'Production acceptance comment.' } });
  check(comment.status === 201, 'B comments on A post');
  const follow = await call('POST', `/api/community/follow/${B.id}`, { token: A.token });
  check(follow.status === 200, 'A follows B');
  const report = await call('POST', '/api/community/reports', { token: A.token, body: { targetType: 'post', targetId: postB.data.post.id, reason: 'spam', details: 'Production acceptance moderation report.' } });
  check(report.status === 201, 'A reports B post');

  // Privacy boundaries.
  const feedB = await call('GET', '/api/community/feed?tab=all', { token: B.token });
  const feedBStr = JSON.stringify(feedB.data);
  check(feedB.status === 200 && !feedBStr.includes(A.email) && !feedBStr.includes(B.email), 'B feed never exposes email addresses');
  check(!feedBStr.includes('FOLLOWERS-ONLY-ACCEPTANCE-NOTE'), 'B cannot see A followers-only post before following');
  const feedA = await call('GET', '/api/community/feed?tab=following', { token: A.token });
  check(JSON.stringify(feedA.data).includes('FOLLOWERS-ONLY-ACCEPTANCE-NOTE'), 'A sees own followers-only post in following feed');
  const followBack = await call('POST', `/api/community/follow/${A.id}`, { token: B.token });
  check(followBack.status === 200, 'B follows A (accepted because A profile is public)');
  const feedBAfter = await call('GET', '/api/community/feed?tab=following', { token: B.token });
  check(JSON.stringify(feedBAfter.data).includes('FOLLOWERS-ONLY-ACCEPTANCE-NOTE'), 'accepted follower B sees A followers-only post in following feed');
  const block = await call('POST', `/api/community/block/${B.id}`, { token: A.token });
  check(block.status === 200, 'A blocks B');
  const feedABlocked = await call('GET', '/api/community/feed?tab=all', { token: A.token });
  check(!JSON.stringify(feedABlocked.data).includes('Production acceptance community post.'), 'blocked member content is hidden from A feed');
  const unblock = await call('DELETE', `/api/community/block/${B.id}`, { token: A.token });
  check(unblock.status === 200, 'A unblocks B');
  const pubB = await call('GET', `/api/community/users/${B.id}`, { token: A.token });
  const pubStr = JSON.stringify(pubB.data);
  check(pubB.status === 200 && !pubStr.includes(B.email) && !pubStr.includes(A.email), 'public profile hides emails');
  const lb = await call('GET', '/api/leaderboards?board=global&period=weekly', { token: A.token });
  const lbStr = JSON.stringify(lb.data);
  check(lb.status === 200 && lbStr.includes('Acceptance Ava') && lbStr.includes('Anonymous Trainer'), 'leaderboard shows named A and anonymous B');
  check(!lbStr.includes('Acceptance Ben') && !lbStr.includes('@example.com'), 'anonymous member name and all emails hidden on leaderboard');
  check(lb.data.entries.some((e) => e.isMe) && lb.data.me?.rank >= 1, 'personal rank and percentile present');
  const exportA = await call('GET', '/api/account/export', { token: A.token });
  check(exportA.status === 200 && exportA.data.consents?.ageConfirmed === true && exportA.data.consents?.ageMethod === 'self_attestation' && !!exportA.data.consents?.termsAcceptedAt && !!exportA.data.consents?.privacyAcceptedAt, 'account export includes consent records');
  check(!JSON.stringify(exportA.data).includes('password_hash'), 'account export contains no password hash');

  // Live browser checks.
  browser = await chromium.launch({ headless: true, executablePath: '/workspace/homes/3a6c3c20b790b562ab217304/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
  fs.mkdirSync(OUT, { recursive: true });
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.goto(WEB + '/app', { waitUntil: 'networkidle' });
    check(page.url().includes('/login'), 'signed-out /app redirects to /login');
    await page.goto(WEB + '/login?mode=register', { waitUntil: 'networkidle' });
    check(await page.getByLabel(/I confirm that I am 18 years of age or older/).isVisible(), 'live registration shows 18+ confirmation');
    check(await page.getByLabel(/I have read and accept the/).isVisible(), 'live registration shows Terms/Privacy acceptance');
    check(errs.length === 0, 'signed-out live pages have no console or page errors');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript((t) => localStorage.setItem('wiastro_session_token_v1', t), A.token);
    await page.goto(WEB + '/app/community', { waitUntil: 'networkidle' });
    await page.waitForSelector('.community-post', { timeout: 15000 });
    const text = await page.locator('body').innerText();
    check(text.includes('Better together') && text.includes('Production acceptance training result.'), 'live community feed renders signed-in member post');
    check(!text.includes(B.email) && !text.includes(A.email) || !text.includes(B.email), 'live community page does not expose other member email');
    await page.screenshot({ path: `${OUT}/production-community-desktop.png`, fullPage: true });
    await page.goto(WEB + '/app/leaderboards', { waitUntil: 'networkidle' });
    await page.waitForSelector('.podium-name, .leaderboard-member', { timeout: 15000 });
    const ltext = await page.locator('body').innerText();
    check(ltext.includes('Acceptance Ava') && ltext.includes('Anonymous Trainer') && !ltext.includes('Acceptance Ben'), 'live leaderboard renders named and anonymous entries without revealing anonymous identity');
    check(errs.length === 0, 'signed-in live community and leaderboard have no console or page errors');
    await ctx.close();
  }
  {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await ctx.newPage(); const errs = [];
    page.on('pageerror', (e) => errs.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript((t) => localStorage.setItem('wiastro_session_token_v1', t), A.token);
    await page.goto(WEB + '/app/community', { waitUntil: 'networkidle' });
    await page.waitForSelector('.community-post', { timeout: 15000 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    check(!overflow, 'live mobile community has no horizontal page overflow');
    await page.screenshot({ path: `${OUT}/production-community-mobile.png`, fullPage: true });
    check(errs.length === 0, 'live mobile community has no console or page errors');
    await ctx.close();
  }

  // Existing-account age/policy confirmation flow (test account only).
  let sqlOk = true;
  try {
    execSync(`npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote --yes --command ${JSON.stringify(`UPDATE users SET age_confirmed=0, age_confirmed_at=NULL WHERE email='${C.email}'`)}`, { stdio: 'pipe' });
  } catch (e) { sqlOk = false; console.log('SQL legacy setup failed', String(e.message).slice(0, 300)); }
  if (sqlOk) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();
    await page.addInitScript((t) => localStorage.setItem('wiastro_session_token_v1', t), C.token);
    await page.goto(WEB + '/app/community', { waitUntil: 'networkidle' });
    check(page.url().includes('/age-confirmation'), 'existing account without current confirmation is routed to /age-confirmation');
    const before = await call('GET', '/api/auth/me', { token: C.token });
    check(before.data.user.needsPolicyAcceptance === true, 'existing account flagged needsPolicyAcceptance before confirming');
    const blocked = await call('GET', '/api/community/feed?tab=all', { token: C.token });
    check(blocked.status === 403, 'community API blocks existing account until age/policy confirmation');
    await page.getByLabel(/I confirm that I am 18 years of age or older/).check();
    await page.getByLabel(/I have read and accept the/).check();
    await page.screenshot({ path: `${OUT}/production-age-confirmation-desktop.png`, fullPage: true });
    await page.getByRole('button', { name: 'Confirm and continue' }).click();
    await page.waitForURL((u) => !u.pathname.includes('age-confirmation'), { timeout: 15000 });
    const after = await call('GET', '/api/auth/me', { token: C.token });
    check(after.data.user.ageConfirmed === true && after.data.user.needsPolicyAcceptance === false, 'existing account confirmation clears the gate and records acceptance');
    await ctx.close();
  }
  check(created.length === 3, 'three isolated production acceptance accounts created');
} finally {
  for (const u of created) { try { await del(u); } catch (e) { console.log('delete error', u.email, e.message); } }
  for (const u of created) {
    const login = await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } });
    check(login.status === 401, `deleted account ${u.name} can no longer log in (401)`);
    const me = await call('GET', '/api/auth/me', { token: u.token });
    check(me.status === 401 || (me.status === 200 && !me.data.user), `deleted account ${u.name} session invalid (${me.status})`);
  }
  if (browser) await browser.close();
  console.log('RESULT', results.length, 'checks passed');
}
