// Local Phase 9 acceptance smoke + screenshot capture. Uses throwaway accounts in the local dev D1 only.
import { chromium } from 'playwright';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const API = process.env.P9_API || 'http://127.0.0.1:8787';
const WEB = process.env.P9_WEB || 'http://127.0.0.1:3000';
const OUT = 'screenshots/phase9';
const stamp = Date.now();
const SQL = (cmd) => execSync(`npx wrangler d1 execute wiastro-dev -c worker/wrangler.toml --local --command ${JSON.stringify(cmd)}`, { stdio: 'pipe' });
async function call(method, path, { token, body } = {}) {
  const r = await fetch(API + path, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let d; try { d = JSON.parse(t); } catch { d = t; }
  return { status: r.status, data: d };
}
function sessionsFor(name) {
  const now = new Date().toISOString();
  return [
    { id: 's' + stamp + name.replace(/\W/g, '') + '1', gameSlug: 'mental-math', skill: 'number-skills', score: 280, accuracy: 1, minutes: 2, level: 7, finalLevel: 7, startLevel: 7, correct: 12, total: 12, medianMs: 780, date: now },
    { id: 's' + stamp + name.replace(/\W/g, '') + '2', gameSlug: 'sequence-recall', skill: 'working-memory', score: 240, accuracy: 1, minutes: 2, level: 6, finalLevel: 6, startLevel: 6, correct: 12, total: 12, medianMs: 860, date: now },
    { id: 's' + stamp + name.replace(/\W/g, '') + '3', gameSlug: 'visual-search', skill: 'attention', score: 190, accuracy: 1, minutes: 2, level: 4, finalLevel: 4, startLevel: 4, correct: 12, total: 12, medianMs: 940, date: now },
  ];
}
async function newUser(name, email) {
  const r = await call('POST', '/api/auth/register', { body: { name, email, password: 'Correct-Horse-1', ageConfirmed: true, acceptTerms: true, acceptPrivacy: true } });
  if (r.status !== 201) throw new Error('reg ' + JSON.stringify(r));
  const token = r.data.token;
  const seed = { setup: { done: true, name, birthdate: '1990-05-15', timezone: 'UTC', startLevel: 3 }, settings: { dailyGoal: 20, sessionLength: 8 }, sessions: sessionsFor(name) };
  const put = await call('PUT', '/api/data', { token, body: { data: seed, version: 0 } });
  if (put.status !== 200) throw new Error('put ' + JSON.stringify(put));
  return { name, email, token, id: r.data.user.id };
}
const a = await newUser('Ava Focus', 'ava.' + stamp + '@example.com');
const b = await newUser('Ben Logic', 'ben.' + stamp + '@example.com');
const admin = await newUser('Maya Moderator', 'mod.' + stamp + '@example.com');
const old = await newUser('Legacy Member', 'legacy.' + stamp + '@example.com');
SQL(`UPDATE users SET role='admin' WHERE id='${admin.id}'`);
SQL(`UPDATE users SET age_confirmed=0, age_confirmed_at=NULL WHERE id='${old.id}'`);
for (const u of [a, b, admin]) {
  const p = await call('PATCH', '/api/community/profile', { token: u.token, body: { displayName: u.name, avatar: u === b ? 'leaf' : 'star', bio: u === a ? 'Training my memory every day.' : 'Sharpening logic one session at a time.', publicProfile: true, leaderboardOptIn: true, leaderboardAnonymous: false } });
  if (p.status !== 200) throw new Error('profile ' + JSON.stringify(p));
}
console.log('follow', (await call('POST', '/api/community/follow/' + b.id, { token: a.token })).status);
const opts = await call('GET', '/api/community/share-options', { token: a.token });
if (opts.status !== 200) throw new Error('opts ' + JSON.stringify(opts));
console.log('options', opts.data.sessions?.length, 'sessions', opts.data.rank);
const post = await call('POST', '/api/community/posts', { token: a.token, body: { kind: 'session', shareKey: opts.data.sessions?.[0]?.shareKey, body: 'New personal best in Mental Math today!', visibility: 'public' } });
if (post.status !== 201) throw new Error('post ' + JSON.stringify(post));
const textB = await call('POST', '/api/community/posts', { token: b.token, body: { kind: 'text', body: 'Welcome to the community! What are you training today?', visibility: 'public' } });
if (textB.status !== 201) throw new Error('text ' + JSON.stringify(textB));
const streakPost = await call('POST', '/api/community/posts', { token: a.token, body: { kind: 'text', body: 'Day 7 of my daily training streak. Consistency beats intensity.', visibility: 'followers' } });
if (streakPost.status !== 201) throw new Error('streak post ' + JSON.stringify(streakPost));
console.log('react', (await call('POST', '/api/community/posts/' + post.data.post.id + '/react', { token: b.token, body: { reaction: 'clap' } })).status);
console.log('comment', (await call('POST', '/api/community/posts/' + post.data.post.id + '/comments', { token: b.token, body: { body: 'Great score - keep it up!' } })).status);
console.log('reply', (await call('POST', '/api/community/posts/' + post.data.post.id + '/comments', { token: a.token, body: { body: 'Thank you! Working toward level 8 next.', parentId: (await call('GET', '/api/community/posts/' + post.data.post.id + '/comments', { token: a.token })).data.comments?.[0]?.id } })).status);
console.log('report', (await call('POST', '/api/community/reports', { token: a.token, body: { targetType: 'post', targetId: textB.data.post.id, reason: 'spam', details: 'Local moderation screenshot test.' } })).status);
console.log('ids', JSON.stringify({ a: a.id, b: b.id, admin: admin.id, old: old.id }));

fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ headless: true, executablePath: '/workspace/homes/3a6c3c20b790b562ab217304/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome', args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'] });
async function shoot(token, viewport, items, label) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror:' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console:' + m.text()); });
  if (token) await page.addInitScript((t) => localStorage.setItem('wiastro_session_token_v1', t), token);
  for (const [path, name, waitFor] of items) {
    await page.goto(WEB + path, { waitUntil: 'networkidle' });
    if (waitFor) await page.waitForSelector(waitFor, { timeout: 15000 }).catch(() => console.log('waitFor missing', name, waitFor));
    await page.waitForTimeout(900);
    const url = page.url();
    const h1 = await page.locator('h1').first().innerText().catch(() => '(no h1)');
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    console.log(label, path, '->', url.replace(WEB, ''), 'h1=', JSON.stringify(h1), 'overflow=', overflow);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  }
  if (errs.length) console.log(label, 'errors', errs);
  await ctx.close();
}
await shoot(a.token, { width: 1440, height: 900 }, [
  ['/app/community', 'community-desktop', '.community-post'],
  ['/app/community?compose=session', 'compose-desktop', '.community-composer'],
  ['/app/leaderboards', 'leaderboards-desktop', '.podium-name, .leaderboard-member'],
  ['/app/community/u/' + b.id, 'profile-desktop', 'h1'],
  ['/app/community/settings', 'community-settings-desktop', 'h1'],
  ['/app/community/guidelines', 'guidelines-desktop', 'h1'],
  ['/app/account', 'account-desktop', 'h1'],
], 'desktop');
await shoot(a.token, { width: 390, height: 844 }, [
  ['/app/community', 'community-mobile', '.community-post'],
  ['/app/leaderboards', 'leaderboards-mobile', '.podium-name, .leaderboard-member'],
  ['/app/community/u/' + b.id, 'profile-mobile', 'h1'],
  ['/app/community/settings', 'community-settings-mobile', 'h1'],
  ['/app/community?compose=session', 'compose-mobile', '.community-composer'],
], 'mobile');
await shoot(admin.token, { width: 1440, height: 900 }, [
  ['/app/moderation', 'moderation-desktop', '.card'],
], 'admin');
await shoot(admin.token, { width: 390, height: 844 }, [
  ['/app/moderation', 'moderation-mobile', '.card'],
], 'admin-mobile');
await shoot(null, { width: 1440, height: 900 }, [
  ['/login?mode=register', 'register-desktop', 'form'],
], 'guest');
await shoot(null, { width: 390, height: 844 }, [
  ['/login?mode=register', 'register-mobile', 'form'],
], 'guest-mobile');
await shoot(old.token, { width: 1440, height: 900 }, [
  ['/app/community', 'age-confirmation-desktop', 'form'],
], 'legacy');
await shoot(old.token, { width: 390, height: 844 }, [
  ['/app/community', 'age-confirmation-mobile', 'form'],
], 'legacy-mobile');
await browser.close();
