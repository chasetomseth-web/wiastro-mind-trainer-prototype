import { env } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { handleRequest } from '../src/index.js';
import { reminderMessage } from '../src/email.js';
import { sanitizeText, sanitizeRoute } from '../src/ops.js';

const BASE = 'https://api.wiastro.com';

let ipCounter = 10;
const nextIp = () => `203.0.113.${ipCounter++}`;

beforeEach(async () => {
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  await env.DB.batch([
    env.DB.prepare('DELETE FROM ops_events'),
    env.DB.prepare('DELETE FROM billing_events'),
    env.DB.prepare('DELETE FROM stripe_operations'),
    env.DB.prepare('DELETE FROM stripe_events'),
    env.DB.prepare('DELETE FROM user_data'),
    env.DB.prepare('DELETE FROM email_tokens'),
    env.DB.prepare('DELETE FROM sessions'),
    env.DB.prepare('DELETE FROM rate_limits'),
    env.DB.prepare('DELETE FROM users'),
  ]);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function devEnv(extra = {}) {
  return {
    ...env,
    ENVIRONMENT: 'dev',
    APP_URL: 'http://localhost:3000',
    APP_ORIGINS: 'http://localhost:3000',
    EMAIL_FROM: 'WIASTRO <onboarding@resend.dev>',
    ...extra,
  };
}

function prodEnv(extra = {}) {
  return devEnv({
    ENVIRONMENT: 'production',
    APP_URL: 'https://app.wiastro.com',
    APP_ORIGINS: 'https://app.wiastro.com',
    EMAIL_FROM: 'WIASTRO <support@wiastro.com>',
    API_URL: 'https://api.wiastro.com',
    RESEND_API_KEY: 're_test_key',
    REMINDER_SIGNING_KEY: 'test-reminder-key-0123456789abcdef',
    ...extra,
  });
}

async function call(e, method, path, { body, headers: extra, raw } = {}) {
  if (path === '/api/auth/register' && body && body.ageConfirmed === undefined) body = { ...body, ageConfirmed: true, acceptTerms: true, acceptPrivacy: true };
  const headers = { ...(extra || {}) };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await handleRequest(new Request(BASE + path, {
    method,
    headers,
    body: raw !== undefined ? raw : (body !== undefined ? JSON.stringify(body) : undefined),
  }), e);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (err) { data = text; }
  return { status: res.status, data, headers: res.headers };
}

const cookieFrom = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];

async function newUser(e, email, name = 'Ops Tester', password = 'Correct-Horse-1') {
  const res = await call(e, 'POST', '/api/auth/register', {
    body: { name, email, password },
    headers: { 'CF-Connecting-IP': nextIp() },
  });
  expect(res.status).toBe(201);
  return { cookie: cookieFrom(res), user: res.data.user, password, email };
}

async function makeAdmin(email) {
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?").bind(email).run();
}

const isoDaysAgo = (days) => new Date(Date.now() - days * 86400000).toISOString();

function session(overrides = {}) {
  return {
    id: 's_' + Math.random().toString(36).slice(2),
    gameSlug: 'mental-math',
    skill: 'attention',
    score: 100,
    accuracy: 0.8,
    minutes: 2,
    level: 3,
    correct: 8,
    total: 10,
    date: new Date().toISOString(),
    ...overrides,
  };
}

/* ================= Premium insights ================= */

describe('premium insights (/api/premium/insights)', () => {
  it('requires login and a Premium plan (or admin)', async () => {
    const e = devEnv();
    const anon = await call(e, 'GET', '/api/premium/insights');
    expect(anon.status).toBe(401);

    const free = await newUser(e, 'free-insights@example.com');
    const denied = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: free.cookie } });
    expect(denied.status).toBe(403);
    expect(denied.data.code).toBe('premium_required');
    expect(denied.data.error).toMatch(/Premium/);

    const admin = await newUser(e, 'admin-insights@example.com');
    await makeAdmin(admin.email);
    const ok = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: admin.cookie } });
    expect(ok.status).toBe(200);
    expect(ok.data.totals.sessions).toBe(0);

    const premium = await newUser(e, 'prem-insights@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE email = ?").bind(premium.email).run();
    const ok2 = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: premium.cookie } });
    expect(ok2.status).toBe(200);
  });

  it('computes totals, 28-day window, skill breakdown and recommendations from saved sessions', async () => {
    const e = devEnv();
    const { cookie, email } = await newUser(e, 'stats-insights@example.com');
    const seed = {
      sessions: [
        session({ skill: 'attention', gameSlug: 'mental-math', accuracy: 0.9, score: 120, minutes: 2, date: isoDaysAgo(10) }),
        session({ skill: 'attention', gameSlug: 'mental-math', accuracy: 0.8, score: 140, minutes: 3, date: isoDaysAgo(3) }),
        session({ skill: 'working-memory', gameSlug: 'number-recall', accuracy: 0.4, score: 60, minutes: 4, date: isoDaysAgo(20) }),
        session({ skill: 'working-memory', gameSlug: 'number-recall', accuracy: 0.5, score: 80, minutes: 2, date: isoDaysAgo(2) }),
        session({ skill: 'number-skills', gameSlug: 'quick-math', accuracy: 0.7, score: 90, minutes: 1, date: isoDaysAgo(40) }),
      ],
    };
    const put = await call(e, 'PUT', '/api/data', { body: { data: seed, version: 0 }, headers: { Cookie: cookie } });
    expect(put.status).toBe(200);
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE email = ?").bind(email).run();

    const res = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const out = res.data;

    expect(out.generatedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(out.totals).toEqual({ sessions: 5, minutes: 12, accuracy: 0.66 });
    // Recent 28 days: attention (0.9, 0.8) + working-memory (0.4, 0.5) = 0.65 over 4 sessions, 4 active days.
    expect(out.window.days).toBe(28);
    expect(out.window.sessions).toBe(4);
    expect(out.window.accuracy).toBe(0.65);
    expect(out.window.previousAccuracy).toBe(0.7);
    expect(out.window.accuracyDelta).toBe(-0.05);
    expect(out.window.activeDays).toBe(4);

    expect(out.skills.map((s) => s.id)).toEqual(['working-memory', 'number-skills', 'attention']);
    const wm = out.skills[0];
    expect(wm).toMatchObject({
      name: 'Working Memory',
      sessions: 2,
      accuracy: 0.45,
      avgScore: 70,
      bestScore: 80,
      recentAccuracy: 0.5,
      previousAccuracy: 0.4,
      trend: 0.1,
    });
    expect(wm.lastPlayed).toBeTruthy();
    expect(wm.lastSlug).toBeUndefined();
    expect(out.skills[2]).toMatchObject({ id: 'attention', name: 'Attention', accuracy: 0.85, bestScore: 140 });
    expect(out.weakest).toMatchObject({ id: 'working-memory', name: 'Working Memory', accuracy: 0.45, sessions: 2 });
    expect(out.strongest).toMatchObject({ id: 'attention', name: 'Attention', accuracy: 0.85, sessions: 2 });
    expect(Array.isArray(out.recommendations)).toBe(true);
    expect(out.recommendations.length).toBeGreaterThan(0);
    expect(out.recommendations.length).toBeLessThanOrEqual(3);
    expect(out.recommendations[0].reason).toMatch(/Working Memory is your lowest accuracy skill/);
    expect(out.recommendations[0].actionSlug).toBe('number-recall');
    expect(out.recommendations.some((r) => /improved by 10 points/.test(r.reason))).toBe(true);
    for (const r of out.recommendations) {
      expect(typeof r.reason).toBe('string');
      expect(r.reason).not.toMatch(/guarantee|IQ|dementia|clinically/i);
    }
  });

  it('returns a safe empty result for accounts with no sessions or malformed progress', async () => {
    const e = devEnv();
    const { cookie, email } = await newUser(e, 'empty-insights@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE email = ?").bind(email).run();

    const empty = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: cookie } });
    expect(empty.status).toBe(200);
    expect(empty.data.totals).toEqual({ sessions: 0, minutes: 0, accuracy: 0 });
    expect(empty.data.window).toMatchObject({ sessions: 0, accuracy: 0, previousAccuracy: null, accuracyDelta: null, activeDays: 0 });
    expect(empty.data.skills).toEqual([]);
    expect(empty.data.strongest).toBeNull();
    expect(empty.data.weakest).toBeNull();
    expect(empty.data.recommendations).toHaveLength(1);
    expect(empty.data.recommendations[0].reason).toMatch(/no saved sessions yet/i);

    const put = await call(e, 'PUT', '/api/data', { body: { data: { sessions: 'not-an-array' }, version: 0 }, headers: { Cookie: cookie } });
    expect(put.status).toBe(200);
    const malformed = await call(e, 'GET', '/api/premium/insights', { headers: { Cookie: cookie } });
    expect(malformed.status).toBe(200);
    expect(malformed.data.totals.sessions).toBe(0);
    expect(malformed.data.skills).toEqual([]);
  });
});

/* ================= Client error reporting and ops view ================= */

describe('client error reports and admin ops', () => {
  it('sanitizes stored client errors and never keeps emails, query tokens or long tokens', async () => {
    expect(sanitizeText('mail a@b.co Bearer abc.def.ghi token=abcdefghijklmnopqrstuvwxyz0123456789')).toBe('mail [redacted-email] Bearer [redacted] token=[redacted]');
    expect(sanitizeRoute('/app/x?token=secret&email=a@b.co')).toBe('/app/x');
    expect(sanitizeText('word '.repeat(100), 20)).toHaveLength(20);
    expect(sanitizeText('x'.repeat(500), 20)).toBe('[redacted]');

    const e = devEnv();
    const longToken = 'abcdefghijklmnopqrstuvwxyz0123456789ABCD';
    const message = `boom email player@example.com Bearer ${longToken} token=${longToken}`;
    const res = await call(e, 'POST', '/api/client-errors', {
      headers: { 'CF-Connecting-IP': nextIp() },
      body: {
        message,
        path: '/app/x?token=leak&email=player@example.com',
        source: 'https://app.wiastro.com/assets/index-abcdefghijklmnopqrstuvwxyz012345.js',
        line: 42,
      },
    });
    expect(res.status).toBe(202);
    expect(res.data).toEqual({ ok: true });

    const row = await env.DB.prepare("SELECT * FROM ops_events WHERE kind = 'client_error' ORDER BY id DESC LIMIT 1").first();
    expect(row.level).toBe('error');
    expect(row.route).toBe('/app/x');
    expect(row.message).toContain('[redacted-email]');
    expect(row.message).toContain('[redacted]');
    expect(row.message).not.toContain('player@example.com');
    expect(row.message).not.toContain(longToken);
    expect(row.message).not.toContain('leak');
    expect(row.message).toContain('line 42');

    const empty = await call(e, 'POST', '/api/client-errors', { headers: { 'CF-Connecting-IP': nextIp() }, body: { message: '   ' } });
    expect(empty.status).toBe(400);
  });

  it('shows client errors to admins only', async () => {
    const e = devEnv();
    await call(e, 'POST', '/api/client-errors', { headers: { 'CF-Connecting-IP': nextIp() }, body: { message: 'TypeError: boom', path: '/app/workouts' } });

    const anon = await call(e, 'GET', '/api/admin/ops');
    expect(anon.status).toBe(401);
    const user = await newUser(e, 'not-admin@example.com');
    const denied = await call(e, 'GET', '/api/admin/ops', { headers: { Cookie: user.cookie } });
    expect(denied.status).toBe(403);

    const admin = await newUser(e, 'ops-admin@example.com');
    await makeAdmin(admin.email);
    const res = await call(e, 'GET', '/api/admin/ops', { headers: { Cookie: admin.cookie } });
    expect(res.status).toBe(200);
    expect(res.data.generatedAt).toBeTruthy();
    expect(res.data.health).toMatchObject({ env: 'dev', emailConfigured: true, paymentsEnabled: false, paymentsMode: 'off' });
    const ce = res.data.counts.find((c) => c.kind === 'client_error' && c.level === 'error');
    expect(ce).toMatchObject({ last24h: 1, last7d: 1 });
    expect(res.data.recent[0]).toMatchObject({ kind: 'client_error', level: 'error', route: '/app/workouts', message: 'TypeError: boom' });
    expect(res.data.email).toEqual({ failures24h: 0, lastFailureAt: null, lastFailureRoute: null });
  });

  it('rate limits repeated client error reports from one address', async () => {
    const e = devEnv();
    const ip = nextIp();
    for (let i = 0; i < 20; i++) {
      const r = await call(e, 'POST', '/api/client-errors', { headers: { 'CF-Connecting-IP': ip }, body: { message: 'same bug' } });
      expect(r.status).toBe(202);
    }
    const over = await call(e, 'POST', '/api/client-errors', { headers: { 'CF-Connecting-IP': ip }, body: { message: 'same bug' } });
    expect(over.status).toBe(429);
    const other = await call(e, 'POST', '/api/client-errors', { headers: { 'CF-Connecting-IP': nextIp() }, body: { message: 'other bug' } });
    expect(other.status).toBe(202);
  });
});

/* ================= Email failure visibility ================= */

describe('email delivery failure visibility', () => {
  it('records a sanitized email failure and shows it in admin ops', async () => {
    const dev = devEnv();
    const user = await newUser(dev, 'bounce@example.com', 'Bounce Tester');

    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"message":"nope"}', { status: 500 })));
    const prod = prodEnv();
    const forgot = await call(prod, 'POST', '/api/auth/forgot-password', {
      body: { email: user.email },
      headers: { 'CF-Connecting-IP': nextIp() },
    });
    expect(forgot.status).toBe(200);
    expect(forgot.data.message).toMatch(/If an account exists/);
    expect(forgot.data.devResetLink).toBeUndefined();

    // The unknown-address reply is identical to the failed-delivery reply.
    const unknown = await call(prod, 'POST', '/api/auth/forgot-password', {
      body: { email: 'nobody-' + Date.now() + '@example.com' },
      headers: { 'CF-Connecting-IP': nextIp() },
    });
    expect(unknown.status).toBe(200);
    expect(unknown.data).toEqual(forgot.data);

    const row = await env.DB.prepare("SELECT * FROM ops_events WHERE kind = 'email' ORDER BY id DESC LIMIT 1").first();
    expect(row.level).toBe('error');
    expect(row.route).toBe('reset');
    expect(row.message).toContain('resend failed (status 500)');
    expect(row.message).not.toContain('bounce@example.com');

    const admin = await newUser(dev, 'email-admin@example.com');
    await makeAdmin(admin.email);
    const ops = await call(dev, 'GET', '/api/admin/ops', { headers: { Cookie: admin.cookie } });
    expect(ops.status).toBe(200);
    expect(ops.data.email.failures24h).toBeGreaterThanOrEqual(1);
    expect(ops.data.email.lastFailureAt).toBeTruthy();
    expect(ops.data.email.lastFailureRoute).toBe('reset');
  });
});

/* ================= Reminder preference, cron and unsubscribe ================= */

describe('reminder preference, scheduled reminders and unsubscribe', () => {
  it('saves the explicit reminder opt-in and opt-out on the account', async () => {
    const e = devEnv();
    const { cookie } = await newUser(e, 'prefs@example.com', 'Pref Player');

    const on = await call(e, 'PATCH', '/api/account', { body: { reminders: true }, headers: { Cookie: cookie } });
    expect(on.status).toBe(200);
    expect(on.data.user.remindersEnabled).toBe(true);
    expect(on.data.user.name).toBe('Pref Player');
    const rowOn = await env.DB.prepare('SELECT reminders_enabled, reminders_consent_at FROM users WHERE email = ?').bind('prefs@example.com').first();
    expect(rowOn.reminders_enabled).toBe(1);
    expect(rowOn.reminders_consent_at).toBeTruthy();

    // Updating only the name keeps the reminder choice.
    const renamed = await call(e, 'PATCH', '/api/account', { body: { name: 'Renamed Player' }, headers: { Cookie: cookie } });
    expect(renamed.status).toBe(200);
    expect(renamed.data.user.name).toBe('Renamed Player');
    expect(renamed.data.user.remindersEnabled).toBe(true);

    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user.remindersEnabled).toBe(true);

    const off = await call(e, 'PATCH', '/api/account', { body: { reminders: false }, headers: { Cookie: cookie } });
    expect(off.status).toBe(200);
    expect(off.data.user.remindersEnabled).toBe(false);
    const rowOff = await env.DB.prepare('SELECT reminders_enabled, reminders_consent_at FROM users WHERE email = ?').bind('prefs@example.com').first();
    expect(rowOff.reminders_enabled).toBe(0);
    expect(rowOff.reminders_consent_at).toBeNull();

    const bad = await call(e, 'PATCH', '/api/account', { body: { reminders: 'yes' }, headers: { Cookie: cookie } });
    expect(bad.status).toBe(400);
    expect(bad.data.error).toMatch(/true or false/);
  });

  it('sends one reminder only to verified, opted-in users who have not trained today, and supports one-click unsubscribe', async () => {
    const dev = devEnv();
    const a = await newUser(dev, 'remind-a@example.com', 'Remind A');
    const b = await newUser(dev, 'remind-b@example.com', 'Remind B');
    const c = await newUser(dev, 'remind-c@example.com', 'Remind C');
    const d = await newUser(dev, 'remind-d@example.com', 'Remind D');

    for (const u of [a, b, d]) {
      const r = await call(dev, 'PATCH', '/api/account', { body: { reminders: true }, headers: { Cookie: u.cookie } });
      expect(r.status).toBe(200);
    }
    // A, B and C are verified. D is not.
    await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE email IN (?, ?, ?)').bind(a.email, b.email, c.email).run();
    const at = Date.parse('2027-01-02T18:00:00.000Z');
    // B already trained today.
    const put = await call(dev, 'PUT', '/api/data', {
      body: { data: { sessions: [{ date: new Date(at).toISOString(), gameSlug: 'mental-math', skill: 'number-skills', accuracy: 0.8, minutes: 2, score: 100 }] }, version: 0 },
      headers: { Cookie: b.cookie },
    });
    expect(put.status).toBe(200);

    const outbox = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      if (url !== 'https://api.resend.com/emails') return new Response('wrong url', { status: 500 });
      outbox.push({ url, headers: opts.headers, body: JSON.parse(opts.body) });
      return new Response(JSON.stringify({ id: 'email_' + outbox.length }), { status: 200 });
    }));

    const prod = prodEnv();
    const waits = [];
    const ret = worker.scheduled({ cron: '0 * * * *', scheduledTime: at }, prod, { waitUntil: (p) => waits.push(p) });
    await Promise.all([ret, ...waits]);

    expect(outbox).toHaveLength(1);
    expect(outbox[0].url).toBe('https://api.resend.com/emails');
    expect(outbox[0].body.from).toBe('WIASTRO <support@wiastro.com>');
    expect(outbox[0].body.to).toEqual([a.email]);
    expect(outbox[0].body.subject).toBe('A short WIASTRO session today?');
    expect(outbox[0].body.text).toContain('https://app.wiastro.com/app/workout?source=plan');
    expect(outbox[0].body.text).toContain('You asked for these reminders in your account settings.');
    expect(outbox[0].body.text).toContain('https://api.wiastro.com/api/reminders/unsubscribe?token=');
    expect(outbox[0].body.text).not.toMatch(/guarantee|IQ|dementia|clinically/i);

    const ops = await env.DB.prepare("SELECT * FROM ops_events WHERE kind = 'reminders' ORDER BY id DESC LIMIT 1").first();
    expect(ops.route).toBe('scheduled');
    expect(ops.message).toMatch(/candidates 2, sent 1, skipped 1, failed 0/);
    const emailOps = await env.DB.prepare("SELECT * FROM ops_events WHERE kind = 'email' AND route = 'reminder'").all();
    expect(emailOps.results.map((r) => `${r.level}:${r.message}`)).toEqual(['info:sent']);

    // One-click unsubscribe from the email link turns A's reminders off.
    const tokenMatch = outbox[0].body.text.match(/https:\/\/api\.wiastro\.com\/api\/reminders\/unsubscribe\?token=([^\s]+)/);
    expect(tokenMatch).toBeTruthy();
    const token = decodeURIComponent(tokenMatch[1]);
    expect(token).toMatch(/^u_[A-Za-z0-9]+\.[a-f0-9]{64}$/);
    const stopped = await call(prod, 'GET', `/api/reminders/unsubscribe?token=${encodeURIComponent(token)}`);
    expect(stopped.status).toBe(200);
    expect(stopped.data).toContain('Reminders stopped');
    expect(stopped.data).toContain('no longer get training reminder emails');
    const rowA = await env.DB.prepare('SELECT reminders_enabled FROM users WHERE email = ?').bind(a.email).first();
    expect(rowA.reminders_enabled).toBe(0);

    const bad = await call(prod, 'GET', '/api/reminders/unsubscribe?token=nope.bad');
    expect(bad.status).toBe(400);
    expect(bad.data).toContain('Link not valid');

    // A second run sends nothing: A opted out, B trained today, C and D never opted in / verified.
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: at }, prod, { waitUntil: () => {} });
    expect(outbox).toHaveLength(1);
  });

  it('schedules reminders at 18:00 local time with DST, preferred days and one send per local day', async () => {
    const dev = devEnv();
    const la = await newUser(dev, 'la-remind@example.com', 'LA Trainer');
    const tokyo = await newUser(dev, 'tokyo-remind@example.com', 'Tokyo Trainer');
    const derived = await newUser(dev, 'derived-remind@example.com', 'Derived Trainer');
    for (const u of [la, tokyo, derived]) {
      expect((await call(dev, 'PATCH', '/api/account', { body: { reminders: true }, headers: { Cookie: u.cookie } })).status).toBe(200);
    }
    await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE email IN (?, ?, ?)').bind(la.email, tokyo.email, derived.email).run();
    expect((await call(dev, 'PUT', '/api/data', { body: { data: { setup: { timezone: 'Pacific — Los Angeles' }, personalize: {} }, version: 0 }, headers: { Cookie: la.cookie } })).status).toBe(200);
    expect((await call(dev, 'PUT', '/api/data', { body: { data: { setup: { timezone: 'Japan — Tokyo' }, personalize: { weekdays: ['mon', 'wed', 'fri'] } }, version: 0 }, headers: { Cookie: tokyo.cookie } })).status).toBe(200);
    expect((await call(dev, 'PUT', '/api/data', { body: { data: { setup: { timezone: 'UTC' }, personalize: { days: '3 days a week' } }, version: 0 }, headers: { Cookie: derived.cookie } })).status).toBe(200);

    const outbox = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      if (url !== 'https://api.resend.com/emails') return new Response('wrong url', { status: 500 });
      outbox.push(JSON.parse(opts.body));
      return new Response(JSON.stringify({ id: 'email_' + outbox.length }), { status: 200 });
    }));
    const prod = prodEnv();
    const run = async (iso) => {
      const waits = [];
      const ret = worker.scheduled({ cron: '0 * * * *', scheduledTime: Date.parse(iso) }, prod, { waitUntil: (p) => waits.push(p) });
      await Promise.all([ret, ...waits]);
    };

    // Monday 18 Jan 2027 in Los Angeles (PST, UTC-8) is 02:00 UTC Tuesday.
    await run('2027-01-19T01:00:00Z'); // 17:00 PST: too early
    expect(outbox).toHaveLength(0);
    await run('2027-01-19T02:00:00Z'); // 18:00 PST: LA sends
    expect(outbox.map((m) => m.to)).toEqual([[la.email]]);
    await run('2027-01-19T02:00:00Z'); // same local date: no duplicate
    expect(outbox).toHaveLength(1);
    await run('2027-07-20T01:00:00Z'); // 18:00 PDT (UTC-7): LA sends in summer
    expect(outbox.map((m) => m.to)).toEqual([[la.email], [la.email]]);

    // Tokyo Monday 18 Jan 2027 18:00 is 09:00 UTC.
    await run('2027-01-18T09:00:00Z'); // Tokyo sends on Monday
    expect(outbox.map((m) => m.to)).toEqual([[la.email], [la.email], [tokyo.email]]);
    await run('2027-01-18T09:00:00Z'); // no duplicate
    expect(outbox).toHaveLength(3);
    await run('2027-01-18T18:00:00Z'); // UTC derived user sends on Monday
    expect(outbox.map((m) => m.to)).toEqual([[la.email], [la.email], [tokyo.email], [derived.email]]);
    await run('2027-01-19T09:00:00Z'); // Tokyo Tuesday is not a preferred day
    await run('2027-01-19T18:00:00Z'); // UTC derived user Tuesday is not a derived 3-day
    expect(outbox).toHaveLength(4);
  });

  it('emails one production error digest to OPS_ALERT_EMAIL only when new errors exist', async () => {
    const e = devEnv();
    const digestTime = new Date();
    digestTime.setUTCHours(19, 0, 0, 0);
    await env.DB.prepare("INSERT INTO ops_events (kind, level, route, message, created_at) VALUES ('api', 'error', 'PUT /api/data', 'sanitized failure', ?)").bind(new Date().toISOString()).run();
    await new Promise((resolve) => setTimeout(resolve, 5));
    const outbox = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      if (url !== 'https://api.resend.com/emails') return new Response('wrong url', { status: 500 });
      outbox.push(JSON.parse(opts.body));
      return new Response(JSON.stringify({ id: 'email_' + outbox.length }), { status: 200 });
    }));

    // No alert address set: nothing is sent.
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: digestTime.getTime() }, prodEnv(), { waitUntil: () => {} });
    expect(outbox).toHaveLength(0);

    const prod = prodEnv({ OPS_ALERT_EMAIL: 'owner-ops@example.com' });
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: digestTime.getTime() }, prod, { waitUntil: () => {} });
    expect(outbox).toHaveLength(1);
    expect(outbox[0].to).toEqual(['owner-ops@example.com']);
    expect(outbox[0].subject).toMatch(/WIASTRO production error digest \(1 new\)/);
    expect(outbox[0].text).toContain('api PUT /api/data: 1');
    expect(outbox[0].text).not.toContain('@example.com');

    // A second run with no newer errors sends nothing.
    await worker.scheduled({ cron: '0 * * * *', scheduledTime: digestTime.getTime() }, prod, { waitUntil: () => {} });
    expect(outbox).toHaveLength(1);
  });

  it('never sends reminders in development mode or without a Resend key', async () => {
    const dev = devEnv();
    const a = await newUser(dev, 'dev-remind@example.com');
    await call(dev, 'PATCH', '/api/account', { body: { reminders: true }, headers: { Cookie: a.cookie } });
    await env.DB.prepare('UPDATE users SET email_verified = 1 WHERE email = ?').bind(a.email).run();

    const outbox = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => { outbox.push(url); return new Response('{}', { status: 200 }); }));

    await worker.scheduled({ cron: '0 19 * * *', scheduledTime: Date.now() }, prodEnv({ ENVIRONMENT: 'dev' }), { waitUntil: () => {} });
    expect(outbox).toHaveLength(0);
    await worker.scheduled({ cron: '0 19 * * *', scheduledTime: Date.now() }, prodEnv({ RESEND_API_KEY: undefined }), { waitUntil: () => {} });
    expect(outbox).toHaveLength(0);
  });

  it('daily cron removes expired rate-limit rows and ops events older than 90 days', async () => {
    const e = devEnv();
    const past = new Date(Date.now() - 3600000).toISOString();
    const live = new Date(Date.now() + 3600000).toISOString();
    await env.DB.batch([
      env.DB.prepare('INSERT INTO rate_limits (key, count, reset_at) VALUES (?, ?, ?)').bind('expired:1', 5, past),
      env.DB.prepare('INSERT INTO rate_limits (key, count, reset_at) VALUES (?, ?, ?)').bind('live:1', 1, live),
      env.DB.prepare("INSERT INTO ops_events (kind, level, route, message, created_at) VALUES ('api', 'error', 'old', 'old error', ?)").bind(isoDaysAgo(91)),
      env.DB.prepare("INSERT INTO ops_events (kind, level, route, message, created_at) VALUES ('api', 'error', 'recent', 'recent error', ?)").bind(isoDaysAgo(10)),
      env.DB.prepare("INSERT INTO stripe_operations (idempotency_key, operation, method, path, status, response_json, created_at, completed_at) VALUES ('old-op', 'create-customer', 'POST', '/customers', 'completed', '{\"email\":\"old@example.com\"}', ?, ?)").bind(isoDaysAgo(31), isoDaysAgo(31)),
    ]);
    await worker.scheduled({ cron: '0 19 * * *', scheduledTime: Date.now() }, e, { waitUntil: () => {} });
    const limits = await env.DB.prepare('SELECT key FROM rate_limits ORDER BY key').all();
    expect(limits.results.map((r) => r.key)).toEqual(['live:1']);
    const ops = await env.DB.prepare("SELECT route FROM ops_events WHERE kind = 'api' ORDER BY route").all();
    expect(ops.results.map((r) => r.route)).toEqual(['recent']);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_operations').first()).n).toBe(0);
  });

  it('builds a plain reminder email with workout and unsubscribe links', () => {
    const msg = reminderMessage('Sam', 'https://app.wiastro.com/app/workout?source=plan', 'https://api.wiastro.com/api/reminders/unsubscribe?token=u_1.abc');
    expect(msg.subject).toBe('A short WIASTRO session today?');
    expect(msg.text).toContain('Hi Sam,');
    expect(msg.text).toContain('https://app.wiastro.com/app/workout?source=plan');
    expect(msg.text).toContain('https://api.wiastro.com/api/reminders/unsubscribe?token=u_1.abc');
    expect(msg.text).toContain('You asked for these reminders in your account settings.');
    expect(msg.text).not.toMatch(/guarantee|IQ|dementia|clinically|podium/i);
  });
});

/* ================= Health ================= */

describe('health reports payment and email readiness safely', () => {
  it('returns the expected public health fields without secrets', async () => {
    const e = devEnv();
    const res = await call(e, 'GET', '/api/health');
    expect(res.status).toBe(200);
    expect(res.data).toMatchObject({
      ok: true,
      env: 'dev',
      emailConfigured: true,
      paymentsConfigured: false,
      paymentsEnabled: false,
      paymentsMode: 'off',
    });
    expect(JSON.stringify(res.data)).not.toMatch(/re_test_key|sk_test|whsec_/);
  });
});
