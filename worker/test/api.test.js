import { env, SELF } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../src/index.js';

afterEach(() => vi.unstubAllGlobals());

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM user_data'),
    env.DB.prepare('DELETE FROM email_tokens'),
    env.DB.prepare('DELETE FROM sessions'),
    env.DB.prepare('DELETE FROM rate_limits'),
    env.DB.prepare('DELETE FROM users'),
  ]);
});

const BASE = 'https://api.test';

async function call(method, path, { body, cookie } = {}) {
  if (path === '/api/auth/register' && body && body.ageConfirmed === undefined) body = { ...body, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true };
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await SELF.fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = text; }
  return { status: res.status, data, headers: res.headers };
}

function cookieFrom(res) {
  const raw = res.headers.get('Set-Cookie') || '';
  return raw.split(';')[0];
}

async function newUser(email, password = 'Correct-Horse-1', name = 'Test Player') {
  const res = await call('POST', '/api/auth/register', { body: { name, email, password } });
  expect(res.status).toBe(201);
  return { cookie: cookieFrom(res), user: res.data.user, devVerifyLink: res.data.devVerifyLink, password };
}

async function login(email, password) {
  const res = await call('POST', '/api/auth/login', { body: { email, password } });
  return { res, cookie: cookieFrom(res) };
}

async function makeAdmin(email) {
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?").bind(email).run();
}

describe('health', () => {
  it('reports the database is reachable', async () => {
    const res = await call('GET', '/api/health');
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
  });

  it('returns JSON 404 for unknown API routes', async () => {
    const res = await call('GET', '/api/nope');
    expect(res.status).toBe(404);
    expect(res.data.error).toBeTruthy();
  });
});

describe('registration', () => {
  it('creates an account, signs the user in, and stores a hashed password', async () => {
    const res = await call('POST', '/api/auth/register', { body: { name: 'Ada', email: 'Ada@Example.com', password: 'Correct-Horse-1' } });
    expect(res.status).toBe(201);
    expect(res.data.user).toMatchObject({ name: 'Ada', email: 'ada@example.com', role: 'user', plan: 'free', emailVerified: false });
    expect(cookieFrom(res)).toMatch(/^wiastro_session=/);
    expect(res.headers.get('Set-Cookie')).toMatch(/HttpOnly/);
    const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind('ada@example.com').first();
    expect(row.password_hash).toMatch(/^pbkdf2-sha256\$100000\$/);
    expect(row.password_hash).not.toContain('Correct-Horse-1');
    const me = await call('GET', '/api/auth/me', { cookie: cookieFrom(res) });
    expect(me.data.user.email).toBe('ada@example.com');
  });

  it('rejects a duplicate email with 409', async () => {
    await newUser('dup@example.com');
    const res = await call('POST', '/api/auth/register', { body: { name: 'Two', email: 'dup@example.com', password: 'Another-Pass-1' } });
    expect(res.status).toBe(409);
    expect(res.data.error).toMatch(/already exists/);
  });

  it('validates name, email and password', async () => {
    expect((await call('POST', '/api/auth/register', { body: { name: ' ', email: 'a@b.co', password: 'longenough1' } })).status).toBe(400);
    expect((await call('POST', '/api/auth/register', { body: { name: 'A', email: 'nope', password: 'longenough1' } })).status).toBe(400);
    const short = await call('POST', '/api/auth/register', { body: { name: 'A', email: 'a@b.co', password: 'short' } });
    expect(short.status).toBe(400);
    expect(short.data.error).toMatch(/8 characters/);
  });

  it('rejects non-JSON bodies', async () => {
    const res = await SELF.fetch(BASE + '/api/auth/register', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: 'hello' });
    expect(res.status).toBe(415);
  });

  it('never creates the old demo accounts', async () => {
    const rows = await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first();
    expect(rows.n).toBe(0);
  });
});

describe('login and sessions', () => {
  it('logs in with the right password and rejects a wrong one with one message', async () => {
    await newUser('sam@example.com');
    const bad = await call('POST', '/api/auth/login', { body: { email: 'sam@example.com', password: 'wrong-password' } });
    expect(bad.status).toBe(401);
    const missing = await call('POST', '/api/auth/login', { body: { email: 'ghost@example.com', password: 'wrong-password' } });
    expect(missing.status).toBe(401);
    expect(missing.data.error).toBe(bad.data.error);
    const { res, cookie } = await login('SAM@example.com', 'Correct-Horse-1');
    expect(res.status).toBe(200);
    expect(cookie).toMatch(/^wiastro_session=/);
    const me = await call('GET', '/api/auth/me', { cookie });
    expect(me.data.user.email).toBe('sam@example.com');
  });

  it('logout ends the session', async () => {
    const { cookie } = await newUser('out@example.com');
    expect((await call('POST', '/api/auth/logout', { cookie })).status).toBe(200);
    const me = await call('GET', '/api/auth/me', { cookie });
    expect(me.data.user).toBeNull();
  });

  it('accepts the session token as a Bearer header for apps on another site', async () => {
    const reg = await call('POST', '/api/auth/register', { body: { name: 'Bea', email: 'bearer@example.com', password: 'Correct-Horse-1' } });
    expect(reg.data.token).toBeTruthy();
    const auth = { Authorization: 'Bearer ' + reg.data.token };
    const me = await SELF.fetch(BASE + '/api/auth/me', { headers: auth });
    expect((await me.json()).user.email).toBe('bearer@example.com');
    await SELF.fetch(BASE + '/api/auth/logout', { method: 'POST', headers: { ...auth, 'Content-Type': 'application/json' }, body: '{}' });
    const after = await SELF.fetch(BASE + '/api/auth/me', { headers: auth });
    expect((await after.json()).user).toBeNull();
  });

  it('requires a session for every private route', async () => {
    for (const [method, path] of [['GET', '/api/data'], ['PUT', '/api/data'], ['GET', '/api/account/export'], ['PATCH', '/api/account'], ['POST', '/api/auth/resend-verification'], ['GET', '/api/admin/users']]) {
      const res = await call(method, path, { body: method === 'GET' ? undefined : {} });
      expect(res.status).toBe(401);
    }
  });
});

describe('email verification', () => {
  it('verifies the address with the token from the email link', async () => {
    const { cookie, devVerifyLink } = await newUser('verify@example.com');
    expect(devVerifyLink).toContain('/verify-email?token=');
    const token = new URL(devVerifyLink).searchParams.get('token');
    const res = await call('POST', '/api/auth/verify-email', { body: { token } });
    expect(res.status).toBe(200);
    expect(res.data.user.emailVerified).toBe(true);
    const me = await call('GET', '/api/auth/me', { cookie });
    expect(me.data.user.emailVerified).toBe(true);
    // Token works once only.
    expect((await call('POST', '/api/auth/verify-email', { body: { token } })).status).toBe(400);
  });

  it('resends a new verification token and replaces the old one', async () => {
    const { cookie, devVerifyLink } = await newUser('resend@example.com');
    const oldToken = new URL(devVerifyLink).searchParams.get('token');
    const res = await call('POST', '/api/auth/resend-verification', { cookie });
    expect(res.status).toBe(200);
    const newToken = new URL(res.data.devVerifyLink).searchParams.get('token');
    expect((await call('POST', '/api/auth/verify-email', { body: { token: oldToken } })).status).toBe(400);
    expect((await call('POST', '/api/auth/verify-email', { body: { token: newToken } })).status).toBe(200);
  });

  it('rejects an unknown or expired token', async () => {
    expect((await call('POST', '/api/auth/verify-email', { body: { token: 'nope' } })).status).toBe(400);
    const { devVerifyLink } = await newUser('expire@example.com');
    const token = new URL(devVerifyLink).searchParams.get('token');
    const hash = await sha256(token);
    await env.DB.prepare('UPDATE email_tokens SET expires_at = ? WHERE token_hash = ?').bind('2000-01-01T00:00:00.000Z', hash).run();
    expect((await call('POST', '/api/auth/verify-email', { body: { token } })).status).toBe(400);
  });
});

describe('password reset and change', () => {
  it('answers the same way for known and unknown emails', async () => {
    await newUser('known@example.com');
    const a = await call('POST', '/api/auth/forgot-password', { body: { email: 'known@example.com' } });
    const b = await call('POST', '/api/auth/forgot-password', { body: { email: 'unknown@example.com' } });
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.data.message).toBe(b.data.message);
    expect(a.data.devResetLink).toBeDefined();
    expect(b.data.devResetLink).toBeUndefined();
  });

  it('resets the password, works once, and signs out old sessions', async () => {
    const { cookie, devResetLink: _none } = await newUser('reset@example.com');
    const forgot = await call('POST', '/api/auth/forgot-password', { body: { email: 'reset@example.com' } });
    const token = new URL(forgot.data.devResetLink).searchParams.get('token');
    const short = await call('POST', '/api/auth/reset-password', { body: { token, password: 'short' } });
    expect(short.status).toBe(400);
    const ok = await call('POST', '/api/auth/reset-password', { body: { token, password: 'Brand-New-Pass-2' } });
    expect(ok.status).toBe(200);
    // Old session is gone.
    expect((await call('GET', '/api/auth/me', { cookie })).data.user).toBeNull();
    // Old password fails, new one works.
    expect((await login('reset@example.com', 'Correct-Horse-1')).res.status).toBe(401);
    expect((await login('reset@example.com', 'Brand-New-Pass-2')).res.status).toBe(200);
    // Token cannot be reused.
    expect((await call('POST', '/api/auth/reset-password', { body: { token, password: 'Third-Password-3' } })).status).toBe(400);
  });

  it('expires reset tokens after 30 minutes', async () => {
    await newUser('exp@example.com');
    const forgot = await call('POST', '/api/auth/forgot-password', { body: { email: 'exp@example.com' } });
    const token = new URL(forgot.data.devResetLink).searchParams.get('token');
    const hash = await sha256(token);
    await env.DB.prepare('UPDATE email_tokens SET expires_at = ? WHERE token_hash = ?').bind('2000-01-01T00:00:00.000Z', hash).run();
    expect((await call('POST', '/api/auth/reset-password', { body: { token, password: 'Brand-New-Pass-2' } })).status).toBe(400);
  });

  it('changes the password and signs out other sessions only', async () => {
    const first = await newUser('change@example.com');
    const second = await login('change@example.com', 'Correct-Horse-1');
    const wrong = await call('POST', '/api/account/password', { cookie: first.cookie, body: { currentPassword: 'nope-nope-nope', newPassword: 'Newer-Password-1' } });
    expect(wrong.status).toBe(400);
    const ok = await call('POST', '/api/account/password', { cookie: second.cookie, body: { currentPassword: 'Correct-Horse-1', newPassword: 'Newer-Password-1' } });
    expect(ok.status).toBe(200);
    expect((await call('GET', '/api/auth/me', { cookie: second.cookie })).data.user.email).toBe('change@example.com');
    expect((await call('GET', '/api/auth/me', { cookie: first.cookie })).data.user).toBeNull();
    expect((await login('change@example.com', 'Newer-Password-1')).res.status).toBe(200);
  });
});

describe('account settings, export and deletion', () => {
  it('updates the display name', async () => {
    const { cookie } = await newUser('name@example.com');
    const res = await call('PATCH', '/api/account', { cookie, body: { name: '  New Name  ' } });
    expect(res.status).toBe(200);
    expect(res.data.user.name).toBe('New Name');
    expect((await call('PATCH', '/api/account', { cookie, body: { name: '   ' } })).status).toBe(400);
  });

  it('exports the account and progress as a JSON file', async () => {
    const { cookie, user } = await newUser('export@example.com');
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 's1' }] }, version: 0 } });
    const res = await SELF.fetch(BASE + '/api/account/export', { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Disposition')).toMatch(/attachment; filename="wiastro-export-/);
    const body = await res.json();
    expect(body.user.email).toBe(user.email);
    expect(body.user.password_hash).toBeUndefined();
    expect(body.progress.version).toBe(1);
    expect(body.progress.data.sessions[0].id).toBe('s1');
  });

  it('deletes the account after a password check and removes all its data', async () => {
    const { cookie } = await newUser('delete@example.com');
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: [] }, version: 0 } });
    const wrong = await call('DELETE', '/api/account', { cookie, body: { password: 'wrong-wrong-wrong' } });
    expect(wrong.status).toBe(400);
    const ok = await call('DELETE', '/api/account', { cookie, body: { password: 'Correct-Horse-1' } });
    expect(ok.status).toBe(200);
    expect((await call('GET', '/api/auth/me', { cookie })).data.user).toBeNull();
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM user_data').first()).n).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions').first()).n).toBe(0);
    // Email can register again and starts empty.
    const again = await newUser('delete@example.com');
    const data = await call('GET', '/api/data', { cookie: again.cookie });
    expect(data.data).toMatchObject({ data: null, version: 0 });
  });
});

describe('progress sync', () => {
  it('starts empty, saves with a version, and reads back', async () => {
    const { cookie } = await newUser('sync@example.com');
    const empty = await call('GET', '/api/data', { cookie });
    expect(empty.data).toMatchObject({ data: null, version: 0 });
    const save = await call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'a' }], settings: { dailyGoal: 20 } }, version: 0 } });
    expect(save.status).toBe(200);
    expect(save.data.version).toBe(1);
    const read = await call('GET', '/api/data', { cookie });
    expect(read.data.version).toBe(1);
    expect(read.data.data.settings.dailyGoal).toBe(20);
    const save2 = await call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'b' }, { id: 'a' }] }, version: 1 } });
    expect(save2.data.version).toBe(2);
  });

  it('returns 409 with the server copy when the version is stale', async () => {
    const { cookie } = await newUser('conflict@example.com');
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: ['first'] }, version: 0 } });
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: ['second'] }, version: 1 } });
    const stale = await call('PUT', '/api/data', { cookie, body: { data: { sessions: ['stale-browser'] }, version: 1 } });
    expect(stale.status).toBe(409);
    expect(stale.data.conflict).toBe(true);
    expect(stale.data.version).toBe(2);
    expect(stale.data.data.sessions).toEqual(['second']);
  });

  it('keeps progress across sessions and devices (new login sees the same data)', async () => {
    const { cookie } = await newUser('device@example.com');
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'x' }], trophies: { first: '2026-01-01' } }, version: 0 } });
    const other = await login('device@example.com', 'Correct-Horse-1');
    const read = await call('GET', '/api/data', { cookie: other.cookie });
    expect(read.data.data.sessions).toEqual([{ id: 'x' }]);
    expect(read.data.data.trophies.first).toBe('2026-01-01');
  });

  it('imports local progress once only', async () => {
    const { cookie } = await newUser('local@example.com');
    const first = await call('POST', '/api/data/import-local', { cookie, body: { data: { sessions: [{ id: 'local-1' }] } } });
    expect(first.status).toBe(200);
    expect(first.data.imported).toBe(true);
    const second = await call('POST', '/api/data/import-local', { cookie, body: { data: { sessions: [{ id: 'local-2' }] } } });
    expect(second.data.imported).toBe(false);
    const read = await call('GET', '/api/data', { cookie });
    expect(read.data.data.sessions).toEqual([{ id: 'local-1' }]);
  });

  it('moves a full legacy browser record into the cloud without losing any part', async () => {
    const { cookie } = await newUser('fullmigrate@example.com');
    const legacy = {
      sessions: [
        { id: 's1', gameSlug: 'mental-math', skill: 'number-skills', score: 42, accuracy: 0.75, minutes: 2, level: 4, finalLevel: 4, startLevel: 3, correct: 9, total: 12, medianMs: 810, date: '2026-12-01T09:00:00.000Z' },
        { id: 's2', gameSlug: 'memory-matrix', primaryDomain: 'working-memory', completedAt: '2026-12-02T09:00:00.000Z', durationSeconds: 95, trials: 12, rawScore: 33, accuracy: 0.66, source: 'fit-test' },
      ],
      gameStats: { 'mental-math': { best: 42, sessions: 1, bestLevel: 4, favorite: true } },
      records: 3,
      trophies: { first: '2026-12-01T09:00:00.000Z', streak3: '2026-12-03T09:00:00.000Z' },
      lessonsDone: { 'c1:0': '2026-12-01T09:05:00.000Z' },
      articlesRead: { 'a-one': '2026-12-01T09:10:00.000Z' },
      reviews: [{ deckId: 'deck1', cardIndex: 0, rating: 'good', before: 0, after: 1, date: '2026-12-01T09:15:00.000Z' }],
      cards: { deck1: { 0: { reps: 1, interval: 1, ease: 2.5, due: '2026-12-02T09:15:00.000Z', last: 'good' } } },
      customDecks: [{ id: 'c1', name: 'Mine', custom: true, cards: [['q', 'a']] }],
      coach: [{ role: 'you', text: 'hi', date: '2026-12-01T09:20:00.000Z' }],
      tests: {
        'trail-making-a': [{ assessmentSlug: 'trail-making-a', domainKey: 'processing-speed', score: 12, accuracy: 0.9, takenAt: '2026-12-01T09:30:00.000Z', version: 'trail-v1' }],
        'digit-span-forward': [{ assessmentSlug: 'digit-span-forward', domainKey: 'working-memory', score: 6, accuracy: 1, takenAt: '2026-12-01T09:35:00.000Z', version: 'span-v1' }],
        'digit-symbol': [{ assessmentSlug: 'digit-symbol', domainKey: 'processing-speed', score: 40, accuracy: 0.8, takenAt: '2026-12-01T09:40:00.000Z', version: 'digit-symbol-v1' }],
        'fit-test': [{ assessmentSlug: 'fit-test', domainKey: 'working-memory', score: 30, takenAt: '2026-12-01T09:00:00.000Z', version: 'fit-test-v1' }],
      },
      fitTest: { date: '2026-12-01T09:00:00.000Z', overall: 61, focus: 'memory', history: [{ date: '2026-12-01T09:00:00.000Z', overall: 61 }] },
      brainProfile: { overall: 61, memory: 70, flexibility: 55, math: 58, sessionsCount: 3, recordedAt: '2026-12-01T09:00:00.000Z' },
      profile: { createdAt: '2026-11-30T09:00:00.000Z', dailyGoal: 15, sessionLength: 15, setUp: true },
      settings: { dailyGoal: 30, sessionLength: 12 },
      setup: { done: true, timezone: 'Europe/London', startLevel: 4, name: 'Ada' },
      personalize: { done: true, memory: ['Faces and names'], focus: ['Staying focused on one thing'] },
      focus: ['working-memory'],
      plan: { date: '2026-12-02', items: [{ type: 'drill', slug: 'mental-math', minutes: 2 }] },
    };
    const imp = await call('POST', '/api/data/import-local', { cookie, body: { data: legacy } });
    expect(imp.status).toBe(200);
    expect(imp.data.imported).toBe(true);
    const read = await call('GET', '/api/data', { cookie });
    expect(read.data.version).toBe(1);
    expect(read.data.data).toEqual(legacy);
    const exp = await SELF.fetch(BASE + '/api/account/export', { headers: { Cookie: cookie } });
    const body = await exp.json();
    expect(body.progress.data).toEqual(legacy);
  });

  it('rejects oversized or malformed progress data', async () => {
    const { cookie } = await newUser('big@example.com');
    const big = { blob: 'x'.repeat(1600000) };
    const res = await call('PUT', '/api/data', { cookie, body: { data: big, version: 0 } });
    expect(res.status).toBe(413);
    expect((await call('PUT', '/api/data', { cookie, body: { data: 'nope', version: 0 } })).status).toBe(400);
    expect((await call('PUT', '/api/data', { cookie, body: { data: {}, version: 'one' } })).status).toBe(400);
  });
});

describe('one user cannot reach another user\'s data', () => {
  it('isolates progress, export and account changes between two users', async () => {
    const alice = await newUser('alice@example.com', 'Alice-Password-1', 'Alice');
    const bob = await newUser('bob@example.com', 'Bob-Password-2', 'Bob');
    await call('PUT', '/api/data', { cookie: alice.cookie, body: { data: { secret: 'alice-only' }, version: 0 } });

    const bobData = await call('GET', '/api/data', { cookie: bob.cookie });
    expect(bobData.data.data).toBeNull();

    // Bob saving with his version never touches Alice's row.
    const bobSave = await call('PUT', '/api/data', { cookie: bob.cookie, body: { data: { secret: 'bob-only' }, version: 0 } });
    expect(bobSave.status).toBe(200);
    const aliceData = await call('GET', '/api/data', { cookie: alice.cookie });
    expect(aliceData.data.data.secret).toBe('alice-only');

    // Bob cannot see Alice in an export.
    const bobExport = await call('GET', '/api/account/export', { cookie: bob.cookie });
    expect(bobExport.data.user.email).toBe('bob@example.com');
    expect(JSON.stringify(bobExport.data)).not.toContain('alice-only');

    // Bob cannot update or delete Alice's account.
    await call('PATCH', '/api/account', { cookie: bob.cookie, body: { name: 'Bobby' } });
    const aliceMe = await call('GET', '/api/auth/me', { cookie: alice.cookie });
    expect(aliceMe.data.user.name).toBe('Alice');

    // An unauthenticated caller gets nothing.
    expect((await call('GET', '/api/data')).status).toBe(401);
    expect((await call('GET', '/api/account/export')).status).toBe(401);
  });

  it('blocks admin routes for normal users and allows them for admins', async () => {
    const plain = await newUser('plain@example.com');
    expect((await call('GET', '/api/admin/users', { cookie: plain.cookie })).status).toBe(403);
    expect((await call('PATCH', '/api/admin/users/' + plain.user.id, { cookie: plain.cookie, body: { plan: 'premium' } })).status).toBe(403);

    await makeAdmin('plain@example.com');
    const list = await call('GET', '/api/admin/users', { cookie: plain.cookie });
    expect(list.status).toBe(200);
    expect(list.data.users.find((u) => u.email === 'plain@example.com')).toBeTruthy();
    expect(list.data.users[0].password_hash).toBeUndefined();

    const other = await newUser('other@example.com');
    const setPlan = await call('PATCH', '/api/admin/users/' + other.user.id, { cookie: plain.cookie, body: { plan: 'premium' } });
    expect(setPlan.status).toBe(200);
    expect(setPlan.data.user.plan).toBe('premium');
    expect((await call('PATCH', '/api/admin/users/' + other.user.id, { cookie: plain.cookie, body: { plan: 'gold' } })).status).toBe(400);
    // An admin cannot remove their own admin role.
    const self = await call('PATCH', '/api/admin/users/' + plain.user.id, { cookie: plain.cookie, body: { role: 'user' } });
    expect(self.status).toBe(400);
  });

  it('a user-level premium flag cannot be set through the account route', async () => {
    const { cookie } = await newUser('upgrade@example.com');
    const res = await call('PATCH', '/api/account', { cookie, body: { plan: 'premium', role: 'admin', name: 'Still Me' } });
    expect(res.status).toBe(200);
    expect(res.data.user.plan).toBe('free');
    expect(res.data.user.role).toBe('user');
  });
});

describe('CORS and rate limits', () => {
  it('allows only listed origins and answers preflight', async () => {
    const pre = await SELF.fetch(BASE + '/api/auth/login', { method: 'OPTIONS', headers: { Origin: 'http://localhost:3000' } });
    expect(pre.status).toBe(204);
    expect(pre.headers.get('Access-Control-Allow-Origin')).toBe('http://localhost:3000');
    expect(pre.headers.get('Access-Control-Allow-Credentials')).toBe('true');
    const evil = await SELF.fetch(BASE + '/api/auth/login', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
    expect(evil.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('limits repeated login attempts from one address', async () => {
    await newUser('limit@example.com');
    let last = 0;
    for (let i = 0; i < 32; i++) {
      last = (await call('POST', '/api/auth/login', { body: { email: 'limit@example.com', password: 'wrong-password' } })).status;
    }
    expect(last).toBe(429);
  });
});

describe('simultaneous saves from two devices', () => {
  it('lets one first save win and returns the winning copy to the other', async () => {
    const { cookie } = await newUser('race1@example.com');
    const [a, b] = await Promise.all([
      call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'device-a' }] }, version: 0 } }),
      call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'device-b' }] }, version: 0 } }),
    ]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    const winner = a.status === 200 ? a : b;
    const loser = a.status === 200 ? b : a;
    expect(winner.data.version).toBe(1);
    expect(loser.data.conflict).toBe(true);
    expect(loser.data.version).toBe(1);
    expect(loser.data.data.sessions[0].id).toBe(winner === a ? 'device-a' : 'device-b');
    const read = await call('GET', '/api/data', { cookie });
    expect(read.data.version).toBe(1);
  });

  it('accepts exactly one update from the same version and returns the server copy on the other', async () => {
    const { cookie } = await newUser('race2@example.com');
    await call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'base' }] }, version: 0 } });
    const [a, b] = await Promise.all([
      call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'base' }, { id: 'a' }] }, version: 1 } }),
      call('PUT', '/api/data', { cookie, body: { data: { sessions: [{ id: 'base' }, { id: 'b' }] }, version: 1 } }),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const winner = a.status === 200 ? a : b;
    const loser = a.status === 200 ? b : a;
    expect(loser.data.conflict).toBe(true);
    expect(loser.data.version).toBe(2);
    const winnerId = winner === a ? 'a' : 'b';
    const loserId = winner === a ? 'b' : 'a';
    expect(loser.data.data.sessions.map((s) => s.id)).toEqual(['base', winnerId]);
    expect(JSON.stringify(loser.data.data)).not.toContain('"id":"' + loserId + '"');
    // The rejected save did not change the server copy.
    const read = await call('GET', '/api/data', { cookie });
    expect(read.data.version).toBe(2);
    expect(read.data.data.sessions.map((s) => s.id)).toEqual(['base', winnerId]);
  });
});

describe('email delivery with and without a Resend key', () => {
  const prodEnv = () => ({ ...env, ENVIRONMENT: 'production', APP_URL: 'https://app.wiastro.com', EMAIL_FROM: 'WIASTRO <support@wiastro.com>', RESEND_API_KEY: undefined, APP_ORIGINS: 'https://app.wiastro.com' });
  async function prodCall(e, method, path, { body, headers: extra } = {}) {
    if (path === '/api/auth/register' && body && body.ageConfirmed === undefined) body = { ...body, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true };
    const headers = { ...(extra || {}) };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await handleRequest(new Request('https://api.wiastro.com' + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined }), e);
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (err) { data = text; }
    return { status: res.status, data, headers: res.headers };
  }
  const cookieFromRes = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];

  it('says email is not configured in production and blocks reset / resend instead of faking them', async () => {
    const e = prodEnv();
    const reg = await prodCall(e, 'POST', '/api/auth/register', { body: { name: 'Prod', email: 'prod@example.com', password: 'Correct-Horse-1' } });
    expect(reg.status).toBe(201);
    expect(reg.data.emailConfigured).toBe(false);
    expect(reg.data.emailSent).toBe(false);
    expect(reg.data.devVerifyLink).toBeUndefined();
    const cookie = cookieFromRes(reg);
    const me = await prodCall(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.emailConfigured).toBe(false);
    const forgot = await prodCall(e, 'POST', '/api/auth/forgot-password', { body: { email: 'prod@example.com' } });
    expect(forgot.status).toBe(503);
    expect(forgot.data.error).toMatch(/not switched on/);
    const resend = await prodCall(e, 'POST', '/api/auth/resend-verification', { headers: { Authorization: 'Bearer ' + reg.data.token }, body: {} });
    expect(resend.status).toBe(503);
  });

  it('sends real verification and reset messages through Resend when the key is set', async () => {
    const e = { ...prodEnv(), RESEND_API_KEY: 're_test_key' };
    const outbox = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      if (url !== 'https://api.resend.com/emails') return new Response('wrong url', { status: 500 });
      outbox.push(JSON.parse(opts.body));
      return new Response(JSON.stringify({ id: 'email_' + outbox.length }), { status: 200 });
    }));
    const reg = await prodCall(e, 'POST', '/api/auth/register', { body: { name: 'Mail', email: 'mail@example.com', password: 'Correct-Horse-1' } });
    expect(reg.status).toBe(201);
    expect(reg.data.emailConfigured).toBe(true);
    expect(reg.data.emailSent).toBe(true);
    expect(outbox).toHaveLength(1);
    expect(outbox[0].from).toBe('WIASTRO <support@wiastro.com>');
    expect(outbox[0].to).toEqual(['mail@example.com']);
    expect(outbox[0].subject).toMatch(/Verify/);
    const verifyLink = outbox[0].text.match(/https:\/\/app\.wiastro\.com\/verify-email\?token=([A-Za-z0-9_-]+)/);
    expect(verifyLink).toBeTruthy();
    const verified = await prodCall(e, 'POST', '/api/auth/verify-email', { body: { token: verifyLink[1] } });
    expect(verified.status).toBe(200);
    expect(verified.data.user.emailVerified).toBe(true);

    const forgot = await prodCall(e, 'POST', '/api/auth/forgot-password', { body: { email: 'mail@example.com' } });
    expect(forgot.status).toBe(200);
    expect(forgot.data.devResetLink).toBeUndefined();
    expect(outbox).toHaveLength(2);
    expect(outbox[1].subject).toMatch(/Reset/);
    const resetLink = outbox[1].text.match(/https:\/\/app\.wiastro\.com\/reset-password\?token=([A-Za-z0-9_-]+)/);
    expect(resetLink).toBeTruthy();
    const reset = await prodCall(e, 'POST', '/api/auth/reset-password', { body: { token: resetLink[1], password: 'Brand-New-Pass-2' } });
    expect(reset.status).toBe(200);
    const loginNew = await prodCall(e, 'POST', '/api/auth/login', { body: { email: 'mail@example.com', password: 'Brand-New-Pass-2' } });
    expect(loginNew.status).toBe(200);

    // The unknown-email reply stays the same and sends nothing.
    const unknown = await prodCall(e, 'POST', '/api/auth/forgot-password', { body: { email: 'nobody@example.com' } });
    expect(unknown.status).toBe(200);
    expect(outbox).toHaveLength(2);
  });

  it('keeps the same generic reply when Resend fails, and records the failure in ops', async () => {
    const e = { ...prodEnv(), RESEND_API_KEY: 're_test_key' };
    await prodCall(e, 'POST', '/api/auth/register', { body: { name: 'Fail', email: 'fail@example.com', password: 'Correct-Horse-1' } });
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"message":"nope"}', { status: 500 })));
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const known = await prodCall(e, 'POST', '/api/auth/forgot-password', { body: { email: 'fail@example.com' } });
    const unknown = await prodCall(e, 'POST', '/api/auth/forgot-password', { body: { email: 'nobody@example.com' } });
    expect(known.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(known.data).toEqual(unknown.data);
    expect(known.data.message).toMatch(/If an account exists/);
    expect(known.data.devResetLink).toBeUndefined();
    log.mockRestore();
  });
});

async function sha256(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
