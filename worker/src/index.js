// WIASTRO Mind Trainer API on Cloudflare Workers + D1.
// All routes live under /api. Progress is one JSON document per user with a
// version number, so two browsers cannot silently overwrite each other.

import { hashPassword, verifyPassword, randomToken, sha256Hex, newId } from './crypto.js';
import { sendEmail, verifyEmailMessage, resetPasswordMessage } from './email.js';

const SESSION_DAYS = 30;
const VERIFY_HOURS = 24;
const RESET_MINUTES = 30;
const MAX_DATA_BYTES = 1500000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class HttpError extends Error {
  constructor(status, message, extra) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

const now = () => new Date().toISOString();
const iso = (d) => new Date(d).toISOString();
const addMs = (ms) => iso(Date.now() + ms);

/* ================= Responses and CORS ================= */

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin) return {};
  const allowed = String(env.APP_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!allowed.includes(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
}

function json(request, env, body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...corsHeaders(request, env), ...headers },
  });
}

async function readJson(request) {
  const type = request.headers.get('Content-Type') || '';
  if (!type.includes('application/json')) throw new HttpError(415, 'Send JSON with Content-Type: application/json.');
  try {
    const body = await request.json();
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('bad');
    return body;
  } catch (e) {
    throw new HttpError(400, 'The request body is not valid JSON.');
  }
}

/* ================= Cookies, sessions, users ================= */

function cookieName() { return 'wiastro_session'; }

function readCookie(request, name) {
  const raw = request.headers.get('Cookie') || '';
  for (const part of raw.split(';')) {
    const i = part.indexOf('=');
    if (i === -1) continue;
    if (part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function sessionCookie(request, token, maxAgeSec) {
  const secure = new URL(request.url).protocol === 'https:';
  // Cross-site (Pages -> workers.dev) needs SameSite=None. Plain http dev uses Lax.
  const sameSite = secure ? 'None' : 'Lax';
  return `${cookieName()}=${encodeURIComponent(token)}; HttpOnly; Secure; ${sameSite}; Path=/; Max-Age=${maxAgeSec}`;
}

function publicUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    plan: row.plan,
    emailVerified: !!row.email_verified,
    created: row.created_at,
  };
}

async function createSession(request, env, user) {
  const token = randomToken(32);
  const hash = await sha256Hex(token);
  const expires = addMs(SESSION_DAYS * 86400000);
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, created_at, expires_at, user_agent) VALUES (?, ?, ?, ?, ?)')
    .bind(hash, user.id, now(), expires, (request.headers.get('User-Agent') || '').slice(0, 200)).run();
  return { token, expires };
}

async function currentSession(request, env) {
  const header = request.headers.get('Authorization') || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const token = bearer || readCookie(request, cookieName());
  if (!token) return null;
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare(
    'SELECT s.token_hash, s.expires_at, u.* FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
  ).bind(hash).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() <= Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(hash).run();
    return null;
  }
  return { tokenHash: hash, user: row };
}

async function requireUser(request, env) {
  const s = await currentSession(request, env);
  if (!s) throw new HttpError(401, 'You must log in first.');
  return s;
}

async function requireAdmin(request, env) {
  const s = await requireUser(request, env);
  if (s.user.role !== 'admin') throw new HttpError(403, 'Admin access is required.');
  return s;
}

/* ================= Rate limits ================= */

async function rateLimit(request, env, action, limit, windowSec) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  const key = `${action}:${ip}`;
  const row = await env.DB.prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?').bind(key).first();
  const t = Date.now();
  if (!row || new Date(row.reset_at).getTime() <= t) {
    await env.DB.prepare('INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at')
      .bind(key, addMs(windowSec * 1000)).run();
    return;
  }
  if (row.count >= limit) throw new HttpError(429, 'Too many tries. Wait a little, then try again.');
  await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
}

/* ================= Email tokens ================= */

async function issueToken(env, user, kind, ttlMs) {
  const token = randomToken(32);
  const hash = await sha256Hex(token);
  await env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ? AND kind = ? AND used_at IS NULL').bind(user.id, kind).run();
  await env.DB.prepare('INSERT INTO email_tokens (token_hash, user_id, kind, created_at, expires_at) VALUES (?, ?, ?, ?, ?)')
    .bind(hash, user.id, kind, now(), addMs(ttlMs)).run();
  return token;
}

async function consumeToken(env, token, kind) {
  const hash = await sha256Hex(token);
  const row = await env.DB.prepare('SELECT * FROM email_tokens WHERE token_hash = ? AND kind = ?').bind(hash, kind).first();
  if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) return null;
  await env.DB.prepare('UPDATE email_tokens SET used_at = ? WHERE token_hash = ?').bind(now(), hash).run();
  return row;
}

const devLink = (env, path, token) => (env.ENVIRONMENT === 'dev' ? `${env.APP_URL}${path}?token=${token}` : undefined);
// Real email delivery needs the Resend key. Without it, production must say so
// instead of pretending a message was sent. Dev mode works without a key: links
// are written to the Worker log and returned in the reply.
const emailConfigured = (env) => !!env.RESEND_API_KEY || env.ENVIRONMENT === 'dev';
function emailUnavailable(env) {
  if (emailConfigured(env)) return;
  throw new HttpError(503, 'Email sending is not switched on yet. Ask the site owner to finish email setup.');
}

function validPassword(pw) {
  if (typeof pw !== 'string' || pw.length < 8) return 'Use at least 8 characters for your password.';
  if (pw.length > 200) return 'That password is too long.';
  return null;
}

/* ================= Auth routes ================= */

async function register(request, env) {
  await rateLimit(request, env, 'register', 20, 3600);
  const body = await readJson(request);
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = body.password;
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (name.length > 80) throw new HttpError(400, 'Keep your name under 80 characters.');
  if (!EMAIL_RE.test(email) || email.length > 254) throw new HttpError(400, 'Please enter a valid email address.');
  const pwErr = validPassword(password);
  if (pwErr) throw new HttpError(400, pwErr);
  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) throw new HttpError(409, 'An account with that email already exists.');

  const id = newId('u');
  const stamp = now();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.prepare('INSERT INTO users (id, email, name, password_hash, role, plan, email_verified, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, email, name, passwordHash, 'user', 'free', 0, stamp, stamp).run();
  } catch (e) {
    throw new HttpError(409, 'An account with that email already exists.');
  }
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  const token = await issueToken(env, user, 'verify', VERIFY_HOURS * 3600000);
  const link = `${env.APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail(env, { to: user.email, ...verifyEmailMessage(user.name, link) });
  const { token: sessionToken, expires } = await createSession(request, env, user);
  return json(request, env, { user: publicUser(user), expires, token: sessionToken, devVerifyLink: devLink(env, '/verify-email', token), emailConfigured: emailConfigured(env), emailSent: sent.delivered }, 201, {
    'Set-Cookie': sessionCookie(request, sessionToken, SESSION_DAYS * 86400),
  });
}

async function login(request, env) {
  await rateLimit(request, env, 'login', 30, 900);
  const body = await readJson(request);
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const row = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  // One message for both cases, so the reply does not reveal which emails exist.
  if (!row || !(await verifyPassword(password, row.password_hash))) {
    throw new HttpError(401, 'That email and password do not match a WIASTRO account.');
  }
  const { token, expires } = await createSession(request, env, row);
  return json(request, env, { user: publicUser(row), expires, token, emailConfigured: emailConfigured(env) }, 200, {
    'Set-Cookie': sessionCookie(request, token, SESSION_DAYS * 86400),
  });
}

async function logout(request, env) {
  const header = request.headers.get('Authorization') || '';
  const bearer = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  const token = bearer || readCookie(request, cookieName());
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(await sha256Hex(token)).run();
  return json(request, env, { ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
}

async function me(request, env) {
  const s = await currentSession(request, env);
  if (!s) return json(request, env, { user: null, emailConfigured: emailConfigured(env) }, 200);
  return json(request, env, { user: publicUser(s.user), emailConfigured: emailConfigured(env) });
}

async function verifyEmail(request, env) {
  await rateLimit(request, env, 'verify', 60, 3600);
  const body = await readJson(request);
  const row = await consumeToken(env, String(body.token || ''), 'verify');
  if (!row) throw new HttpError(400, 'That verification link is not valid or has expired.');
  await env.DB.prepare('UPDATE users SET email_verified = 1, updated_at = ? WHERE id = ?').bind(now(), row.user_id).run();
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(row.user_id).first();
  return json(request, env, { ok: true, user: user ? publicUser(user) : null });
}

async function resendVerification(request, env) {
  const { user } = await requireUser(request, env);
  if (user.email_verified) throw new HttpError(400, 'Your email address is already verified.');
  await emailUnavailable(env);
  await rateLimit(request, env, 'resend', 10, 3600);
  const token = await issueToken(env, user, 'verify', VERIFY_HOURS * 3600000);
  const link = `${env.APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail(env, { to: user.email, ...verifyEmailMessage(user.name, link) });
  if (!sent.delivered && env.ENVIRONMENT !== 'dev') throw new HttpError(502, 'Could not send the email now. Try again later.');
  return json(request, env, { ok: true, devVerifyLink: devLink(env, '/verify-email', token) });
}

async function forgotPassword(request, env) {
  await emailUnavailable(env);
  await rateLimit(request, env, 'forgot', 10, 3600);
  const body = await readJson(request);
  const email = String(body.email || '').trim().toLowerCase();
  if (!EMAIL_RE.test(email)) throw new HttpError(400, 'Please enter a valid email address.');
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  let dev;
  if (user) {
    const token = await issueToken(env, user, 'reset', RESET_MINUTES * 60000);
    const link = `${env.APP_URL}/reset-password?token=${encodeURIComponent(token)}`;
    const sent = await sendEmail(env, { to: user.email, ...resetPasswordMessage(user.name, link) });
    if (!sent.delivered && env.ENVIRONMENT !== 'dev') throw new HttpError(502, 'Could not send the email now. Try again later.');
    dev = devLink(env, '/reset-password', token);
  }
  // Same answer whether the email exists or not.
  return json(request, env, { ok: true, message: 'If an account exists for that email, a reset link has been sent.', devResetLink: dev });
}

async function resetPassword(request, env) {
  await rateLimit(request, env, 'reset', 30, 3600);
  const body = await readJson(request);
  const pwErr = validPassword(body.password);
  if (pwErr) throw new HttpError(400, pwErr);
  const row = await consumeToken(env, String(body.token || ''), 'reset');
  if (!row) throw new HttpError(400, 'That reset link is not valid or has expired.');
  const hash = await hashPassword(body.password);
  await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(hash, now(), row.user_id).run();
  // A reset signs out every existing session.
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(row.user_id).run();
  return json(request, env, { ok: true });
}

/* ================= Account routes ================= */

async function updateAccount(request, env) {
  const { user, tokenHash } = await requireUser(request, env);
  const body = await readJson(request);
  const clean = (v) => String(v || '').trim();
  const name = body.name !== undefined ? clean(body.name) : user.name;
  if (!name) throw new HttpError(400, 'Please enter your name.');
  if (name.length > 80) throw new HttpError(400, 'Keep your name under 80 characters.');
  await env.DB.prepare('UPDATE users SET name = ?, updated_at = ? WHERE id = ?').bind(name, now(), user.id).run();
  const fresh = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  void tokenHash;
  return json(request, env, { user: publicUser(fresh) });
}

async function changePassword(request, env) {
  const { user, tokenHash } = await requireUser(request, env);
  const body = await readJson(request);
  if (!(await verifyPassword(String(body.currentPassword || ''), user.password_hash))) {
    throw new HttpError(400, 'That password is not correct.');
  }
  const pwErr = validPassword(body.newPassword);
  if (pwErr) throw new HttpError(400, pwErr);
  const hash = await hashPassword(body.newPassword);
  await env.DB.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').bind(hash, now(), user.id).run();
  // Keep the current session, sign out all others.
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').bind(user.id, tokenHash).run();
  return json(request, env, { ok: true });
}

async function deleteAccount(request, env) {
  const { user } = await requireUser(request, env);
  const body = await readJson(request);
  if (!(await verifyPassword(String(body.password || ''), user.password_hash))) {
    throw new HttpError(400, 'That password is not correct.');
  }
  // Sessions, tokens and progress rows go with the user row (ON DELETE CASCADE).
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM user_data WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json(request, env, { ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
}

async function exportAccount(request, env) {
  const { user } = await requireUser(request, env);
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  const payload = {
    exportedAt: now(),
    user: publicUser(user),
    progress: row ? { version: row.version, updatedAt: row.updated_at, data: JSON.parse(row.data) } : null,
  };
  const filename = `wiastro-export-${user.email.replace(/[^a-z0-9]/gi, '_')}.json`;
  return new Response(JSON.stringify(payload, null, 2), {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Cache-Control': 'no-store',
      ...corsHeaders(request, env),
    },
  });
}

/* ================= Progress routes ================= */

function checkDataPayload(body) {
  const data = body.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'The data field must be a progress object.');
  const text = JSON.stringify(data);
  if (text.length > MAX_DATA_BYTES) throw new HttpError(413, 'Your progress data is larger than the 1.5 MB limit.');
  return text;
}

async function getData(request, env) {
  const { user } = await requireUser(request, env);
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  if (!row) return json(request, env, { data: null, version: 0, updatedAt: null });
  return json(request, env, { data: JSON.parse(row.data), version: row.version, updatedAt: row.updated_at });
}

async function conflictReply(request, env, userId) {
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(userId).first();
  return json(request, env, {
    error: 'Your progress changed in another browser. Reload to get the newest copy.',
    conflict: true,
    version: row ? row.version : 0,
    data: row ? JSON.parse(row.data) : null,
    updatedAt: row ? row.updated_at : null,
  }, 409);
}

async function putData(request, env) {
  const { user } = await requireUser(request, env);
  const body = await readJson(request);
  const text = checkDataPayload(body);
  const clientVersion = Number(body.version);
  if (!Number.isInteger(clientVersion) || clientVersion < 0) throw new HttpError(400, 'A whole-number version is required.');
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  const serverVersion = row ? row.version : 0;
  if (serverVersion !== clientVersion) return conflictReply(request, env, user.id);
  const stamp = now();
  const nextVersion = serverVersion + 1;
  if (row) {
    // Compare-and-set: only one save can move version N to N+1. A second save
    // that raced with this one gets 409 with the winning copy so it can merge.
    const res = await env.DB.prepare('UPDATE user_data SET data = ?, version = ?, updated_at = ? WHERE user_id = ? AND version = ?')
      .bind(text, nextVersion, stamp, user.id, serverVersion).run();
    if (!res.meta || res.meta.changes !== 1) return conflictReply(request, env, user.id);
  } else {
    try {
      await env.DB.prepare('INSERT INTO user_data (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)').bind(user.id, text, stamp).run();
    } catch (e) {
      // Another request inserted the first copy at the same moment.
      return conflictReply(request, env, user.id);
    }
  }
  const saved = await env.DB.prepare('SELECT version FROM user_data WHERE user_id = ?').bind(user.id).first();
  if (!saved || saved.version !== nextVersion) return conflictReply(request, env, user.id);
  return json(request, env, { ok: true, version: nextVersion, updatedAt: stamp });
}

async function importLocal(request, env) {
  const { user } = await requireUser(request, env);
  const body = await readJson(request);
  const text = checkDataPayload(body);
  const row = await env.DB.prepare('SELECT version FROM user_data WHERE user_id = ?').bind(user.id).first();
  if (row) return json(request, env, { imported: false, version: row.version, reason: 'Cloud data already exists.' }, 200);
  await env.DB.prepare('INSERT INTO user_data (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)').bind(user.id, text, now()).run();
  return json(request, env, { imported: true, version: 1 });
}

/* ================= Admin routes ================= */

async function adminListUsers(request, env) {
  await requireAdmin(request, env);
  const rows = await env.DB.prepare(
    'SELECT id, email, name, role, plan, email_verified, created_at FROM users ORDER BY created_at DESC LIMIT 200'
  ).all();
  return json(request, env, {
    users: rows.results.map((r) => ({
      id: r.id, email: r.email, name: r.name, role: r.role, plan: r.plan,
      emailVerified: !!r.email_verified, created: r.created_at,
    })),
  });
}

async function adminUpdateUser(request, env, id) {
  const { user: admin } = await requireAdmin(request, env);
  const body = await readJson(request);
  const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  if (!target) throw new HttpError(404, 'User not found.');
  const role = body.role !== undefined ? String(body.role) : target.role;
  const plan = body.plan !== undefined ? String(body.plan) : target.plan;
  if (!['user', 'admin'].includes(role)) throw new HttpError(400, 'Role must be user or admin.');
  if (!['free', 'premium'].includes(plan)) throw new HttpError(400, 'Plan must be free or premium.');
  if (target.id === admin.id && role !== 'admin') throw new HttpError(400, 'You cannot remove your own admin role.');
  await env.DB.prepare('UPDATE users SET role = ?, plan = ?, updated_at = ? WHERE id = ?').bind(role, plan, now(), target.id).run();
  const fresh = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(target.id).first();
  return json(request, env, { user: publicUser(fresh) });
}

/* ================= Router ================= */

export async function handleRequest(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) });
  }
  try {
    if (path === '/api/health' && method === 'GET') {
      const row = await env.DB.prepare('SELECT 1 AS ok').first();
      return json(request, env, { ok: !!row, env: env.ENVIRONMENT || 'dev', emailConfigured: emailConfigured(env) });
    }

    // Auth
    if (path === '/api/auth/register' && method === 'POST') return await register(request, env);
    if (path === '/api/auth/login' && method === 'POST') return await login(request, env);
    if (path === '/api/auth/logout' && method === 'POST') return await logout(request, env);
    if (path === '/api/auth/me' && method === 'GET') return await me(request, env);
    if (path === '/api/auth/verify-email' && method === 'POST') return await verifyEmail(request, env);
    if (path === '/api/auth/resend-verification' && method === 'POST') return await resendVerification(request, env);
    if (path === '/api/auth/forgot-password' && method === 'POST') return await forgotPassword(request, env);
    if (path === '/api/auth/reset-password' && method === 'POST') return await resetPassword(request, env);

    // Account
    if (path === '/api/account' && method === 'PATCH') return await updateAccount(request, env);
    if (path === '/api/account/password' && method === 'POST') return await changePassword(request, env);
    if (path === '/api/account' && method === 'DELETE') return await deleteAccount(request, env);
    if (path === '/api/account/export' && method === 'GET') return await exportAccount(request, env);

    // Progress
    if (path === '/api/data' && method === 'GET') return await getData(request, env);
    if (path === '/api/data' && method === 'PUT') return await putData(request, env);
    if (path === '/api/data/import-local' && method === 'POST') return await importLocal(request, env);

    // Admin
    if (path === '/api/admin/users' && method === 'GET') return await adminListUsers(request, env);
    const m = path.match(/^\/api\/admin\/users\/([A-Za-z0-9_]+)$/);
    if (m && method === 'PATCH') return await adminUpdateUser(request, env, m[1]);

    throw new HttpError(404, 'No such API route.');
  } catch (err) {
    if (err instanceof HttpError) {
      return json(request, env, { error: err.message, ...(err.extra || {}) }, err.status);
    }
    console.error(JSON.stringify({ api: 'error', path, method, message: err && err.message }));
    return json(request, env, { error: 'Something went wrong on our side. Try again.' }, 500);
  }
}

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  },
};
