// WIASTRO Mind Trainer API on Cloudflare Workers + D1.
// All routes live under /api. Progress is one JSON document per user with a
// version number, so two browsers cannot silently overwrite each other.

import { hashPassword, verifyPassword, randomToken, sha256Hex, newId } from './crypto.js';
import { sendEmail, verifyEmailMessage, resetPasswordMessage, reminderMessage } from './email.js';
import {
  DISPLAY_PRICES, stripeMode, stripeConfigured, paymentsEnabled, verifyStripeSignature,
  createCustomer, createCheckoutSession, createPortalSession, retrieveSubscription, cancelSubscription,
  expireOpenCheckoutSessions, getStripeOperation, findPendingStripeOperationKey,
  checkoutSessionParams, portalSessionParams, retrieveCheckoutSession, retrieveCharge, retrieveInvoice,
  isStalePendingOperation, resetStaleStripeOperation, cleanupStripeOperations,
} from './stripe.js';
import { recordOp, trackEmail, sanitizeText, sanitizeRoute } from './ops.js';
import { buildInsights } from './insights.js';
import { handlePhase9, assertRegistrationAcceptance, cleanupUserCommunity, buildAccountExport, LEGAL_VERSIONS, AGE_METHOD } from './phase9.js';
import { syncRankedSessions } from './ranked.js';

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
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, Idempotency-Key',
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
    premium: row.plan === 'premium',
    emailVerified: !!row.email_verified,
    remindersEnabled: !!row.reminders_enabled,
    created: row.created_at,
    subscriptionStatus: row.subscription_status || null,
    subscriptionInterval: row.subscription_interval || null,
    currentPeriodEnd: row.current_period_end || null,
    cancelAtPeriodEnd: !!row.cancel_at_period_end,
    ageConfirmed: !!row.age_confirmed,
    ageConfirmedAt: row.age_confirmed_at || null,
    ageMethod: row.age_method || null,
    termsVersion: row.terms_version || null,
    termsAcceptedAt: row.terms_accepted_at || null,
    privacyVersion: row.privacy_version || null,
    privacyAcceptedAt: row.privacy_accepted_at || null,
    needsPolicyAcceptance: !row.age_confirmed || String(row.terms_version || '') !== LEGAL_VERSIONS.terms || String(row.privacy_version || '') !== LEGAL_VERSIONS.privacy,
    accountSuspended: row.account_status === 'suspended',
    communitySuspended: !!row.community_suspended,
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
  if (s.user.account_status === 'suspended') {
    throw new HttpError(403, 'Your account is suspended. Email support@wiastro.com to appeal within 30 days.', { code: 'account_suspended' });
  }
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
  assertRegistrationAcceptance(body, HttpError);
  const existing = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (existing) throw new HttpError(409, 'An account with that email already exists.');

  const id = newId('u');
  const stamp = now();
  const passwordHash = await hashPassword(password);
  try {
    await env.DB.prepare('INSERT INTO users (id, email, name, password_hash, role, plan, email_verified, created_at, updated_at, age_confirmed, age_confirmed_at, age_method, terms_version, terms_accepted_at, privacy_version, privacy_accepted_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)')
      .bind(id, email, name, passwordHash, 'user', 'free', 0, stamp, stamp, stamp, AGE_METHOD, LEGAL_VERSIONS.terms, stamp, LEGAL_VERSIONS.privacy, stamp).run();
  } catch (e) {
    throw new HttpError(409, 'An account with that email already exists.');
  }
  const user = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  const token = await issueToken(env, user, 'verify', VERIFY_HOURS * 3600000);
  const link = `${env.APP_URL}/verify-email?token=${encodeURIComponent(token)}`;
  const sent = await sendEmail(env, { to: user.email, ...verifyEmailMessage(user.name, link) });
  await trackEmail(env, 'verify', sent);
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
  if (row.account_status === 'suspended') {
    throw new HttpError(403, 'Your account is suspended. Email support@wiastro.com to appeal within 30 days.', { code: 'account_suspended' });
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
  await trackEmail(env, 'verify', sent);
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
    await trackEmail(env, 'reset', sent);
    // A delivery failure is logged in ops_events (kind 'email', route 'reset').
    // Reply the same way as for an unknown address so the response never shows
    // whether an account exists, even during an email outage.
    dev = devLink(env, '/reset-password', token);
  }
  // Same answer whether the email exists, was delivered, or delivery failed.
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
  if (body.reminders !== undefined && typeof body.reminders !== 'boolean') {
    throw new HttpError(400, 'The reminders setting must be true or false.');
  }
  const stamp = now();
  let remindersEnabled = user.reminders_enabled ? 1 : 0;
  let remindersConsentAt = user.reminders_consent_at || null;
  if (body.reminders === true) {
    remindersEnabled = 1;
    if (!remindersConsentAt) remindersConsentAt = stamp;
  } else if (body.reminders === false) {
    remindersEnabled = 0;
    remindersConsentAt = null;
  }
  await env.DB.prepare('UPDATE users SET name = ?, reminders_enabled = ?, reminders_consent_at = ?, updated_at = ? WHERE id = ?')
    .bind(name, remindersEnabled, remindersConsentAt, stamp, user.id).run();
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
  // A deleted account must not keep getting charged. Cancel any live Stripe
  // subscription first. If that fails, keep the account and ask the user to
  // try again, so no one is charged after deletion.
  const subId = user.stripe_subscription_id;
  const subStatus = String(user.subscription_status || '');
  const customerId = user.stripe_customer_id;
  const needsCancel = !!subId && !['canceled', 'incomplete_expired'].includes(subStatus);
  if (needsCancel) {
    if (!env.STRIPE_SECRET_KEY) {
      await recordOp(env, { kind: 'billing', level: 'error', route: 'account/delete', message: 'delete blocked: subscription present but Stripe is not configured' });
      throw new HttpError(502, 'We could not cancel your subscription, so the account was not deleted. Contact support@wiastro.com for help.');
    }
    try {
      // Stripe refuses to cancel a subscription while its Checkout Session is
      // still open (for example after a declined payment). Close those sessions
      // first so the incomplete subscription can be ended and the account deleted.
      if (customerId) await expireOpenCheckoutSessions(env, customerId);
      await cancelSubscription(env, subId);
      await billingEvent(env, 'account.delete.subscription-canceled', user.id, subStatus || 'unknown');
    } catch (err) {
      console.error(JSON.stringify({ billing: 'delete-cancel-failed', user_id: user.id, status: err.status || 0, type: err.stripeType || 'error' }));
      await recordOp(env, { kind: 'billing', level: 'error', route: 'account/delete', message: `subscription cancel failed (status ${err.status || 'unknown'}, type ${err.stripeType || 'error'})` });
      await billingEvent(env, 'account.delete.cancel-failed', user.id, String(err.status || 'error'));
      throw new HttpError(502, 'We could not cancel your subscription, so the account was not deleted. Try again in a moment, or email support@wiastro.com.');
    }
  } else if (customerId && env.STRIPE_SECRET_KEY && stripeConfigured(env)) {
    // No active subscription, but close any abandoned Checkout Session so its
    // payment link cannot be used after the account is gone. This cleanup is
    // best effort: no recurring billing exists, so a Stripe error must not block deletion.
    try {
      await expireOpenCheckoutSessions(env, customerId);
    } catch (err) {
      console.error(JSON.stringify({ billing: 'delete-session-cleanup-failed', user_id: user.id, status: err.status || 0, type: err.stripeType || 'error' }));
      await recordOp(env, { kind: 'billing', level: 'warn', route: 'account/delete', message: `checkout session cleanup failed (status ${err.status || 'unknown'}, type ${err.stripeType || 'error'})` });
    }
  }
  // Community, leaderboard, sessions and progress rows are removed with the account.
  await cleanupUserCommunity(env, user.id);
  await env.DB.prepare('DELETE FROM stripe_operations WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM email_tokens WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM user_data WHERE user_id = ?').bind(user.id).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(user.id).run();
  return json(request, env, { ok: true }, 200, { 'Set-Cookie': sessionCookie(request, '', 0) });
}

async function exportAccount(request, env) {
  const { user } = await requireUser(request, env);
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  const extra = await buildAccountExport(env, user);
  const payload = {
    exportedAt: now(),
    user: publicUser(user),
    progress: row ? { version: row.version, updatedAt: row.updated_at, data: JSON.parse(row.data) } : null,
    consents: extra.consents,
    community: extra.community,
    leaderboard: extra.leaderboard,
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

/* ================= Billing routes (Stripe) ================= */

// Starter programs any account can use. Other program ids need the backend plan
// to be 'premium'. Existing entries are grandfathered if a plan drops to free.
const FREE_PLAN_PROGRAM_IDS = ['memory-foundations', 'focus-reset'];

function billingConfig(env) {
  return {
    configured: stripeConfigured(env),
    paymentsEnabled: paymentsEnabled(env),
    mode: stripeMode(env),
    display: DISPLAY_PRICES,
  };
}

function newOperationId() {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function requestIdempotencyKey(request) {
  const raw = request.headers.get('Idempotency-Key');
  if (raw === null || raw === undefined || raw === '') return null;
  const key = String(raw).trim();
  if (key.length < 8 || key.length > 128 || !/^[A-Za-z0-9_.:-]+$/.test(key)) {
    throw new HttpError(400, 'The Idempotency-Key header is not valid.');
  }
  return key;
}

async function billingEvent(env, eventType, userId, status) {
  try {
    await env.DB.prepare('INSERT INTO billing_events (event_type, user_id, status, created_at) VALUES (?, ?, ?, ?)')
      .bind(String(eventType).slice(0, 100), userId || null, String(status || '').slice(0, 120), now()).run();
  } catch (e) { /* audit logging must never break a request */ }
}

async function getBillingConfig(request, env) {
  return json(request, env, billingConfig(env));
}

async function getBillingStatus(request, env) {
  const { user } = await requireUser(request, env);
  const hasSubscription = !!(user.stripe_subscription_id || user.subscription_status);
  return json(request, env, {
    plan: user.plan,
    premium: user.plan === 'premium',
    ...billingConfig(env),
    subscription: hasSubscription ? {
      status: user.subscription_status || null,
      interval: user.subscription_interval || null,
      currentPeriodEnd: user.current_period_end || null,
      cancelAtPeriodEnd: !!user.cancel_at_period_end,
    } : null,
    hasCustomer: !!user.stripe_customer_id,
    canManage: stripeConfigured(env) && !!user.stripe_customer_id,
  });
}

const ACTIVE_SUB_STATUSES = ['active', 'trialing'];
const GRACE_SUB_STATUSES = ['past_due'];
const ENDED_SUB_STATUSES = ['canceled', 'unpaid', 'incomplete_expired', 'paused', 'incomplete'];

function planForStatus(status, currentPlan) {
  if (ACTIVE_SUB_STATUSES.includes(status)) return 'premium';
  if (GRACE_SUB_STATUSES.includes(status)) return currentPlan === 'premium' ? 'premium' : 'free';
  return 'free';
}

function objectId(value) {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && typeof value.id === 'string') return value.id;
  return null;
}

function unixToIso(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : null;
}

function subscriptionInterval(sub, env) {
  const price = sub && sub.items && Array.isArray(sub.items.data) && sub.items.data[0] && sub.items.data[0].price;
  let raw = price && price.recurring && price.recurring.interval;
  if (!raw && price && price.id) {
    if (price.id === env.STRIPE_PRICE_MONTHLY) raw = 'month';
    else if (price.id === env.STRIPE_PRICE_YEARLY) raw = 'year';
  }
  if (raw === 'month' || raw === 'monthly') return 'monthly';
  if (raw === 'year' || raw === 'yearly') return 'yearly';
  return null;
}

async function findBillingUser(env, { userId, customerId, subscriptionId }) {
  if (userId) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
    if (u) return u;
  }
  if (subscriptionId) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE stripe_subscription_id = ?').bind(subscriptionId).first();
    if (u) return u;
  }
  if (customerId) {
    const u = await env.DB.prepare('SELECT * FROM users WHERE stripe_customer_id = ?').bind(customerId).first();
    if (u) return u;
  }
  return null;
}

function subscriptionPriceId(sub) {
  const item = sub && sub.items && Array.isArray(sub.items.data) && sub.items.data[0];
  return (item && item.price && item.price.id) || null;
}

function isAllowedSubscriptionPrice(sub, env) {
  const priceId = subscriptionPriceId(sub);
  return !!priceId && (priceId === env.STRIPE_PRICE_MONTHLY || priceId === env.STRIPE_PRICE_YEARLY);
}

function noUpdate(auditList = [], subject = null) {
  return { update: null, audit: auditList, subject };
}

function audit(type, userId, status) {
  return { type, userId: userId || null, status: String(status || 'unknown').slice(0, 120) };
}

// Build the subscription state change from a FRESH Stripe Subscription object.
// The update is applied later with a compare-and-set on billing_state_version.
async function prepareSubscriptionSync(env, sub, hints = {}) {
  const subId = sub && sub.id ? String(sub.id) : null;
  if (!subId) return noUpdate([audit('subscription.missing-id', null, 'ignored')]);
  const customerId = objectId(sub.customer) || hints.customerId || null;
  const metaUserId = sub.metadata && sub.metadata.user_id ? String(sub.metadata.user_id) : null;
  if (hints.userId && metaUserId && String(hints.userId) !== metaUserId) {
    return noUpdate([audit('subscription.user-mismatch', null, 'rejected')], subId);
  }
  const userIdHint = hints.userId || metaUserId;
  const user = await findBillingUser(env, { userId: userIdHint, customerId, subscriptionId: subId });
  if (!user) {
    return noUpdate([audit('subscription.unknown-user', null, hints.status || sub.status || 'unknown')], subId);
  }
  if (user.stripe_customer_id && customerId && user.stripe_customer_id !== customerId) {
    return noUpdate([audit('subscription.customer-mismatch', user.id, 'rejected')], subId);
  }
  const status = String(hints.status || sub.status || 'incomplete');
  // A late event for an older subscription must not overwrite a newer
  // subscription on the same account (for example after a checkout retry or
  // reactivation). Events for the current subscription still apply.
  const currentStatus = String(user.subscription_status || '');
  const hasPaidCurrent = !!user.stripe_subscription_id && (
    ACTIVE_SUB_STATUSES.includes(currentStatus) ||
    (GRACE_SUB_STATUSES.includes(currentStatus) && user.plan === 'premium')
  );
  if (user.stripe_subscription_id && subId !== user.stripe_subscription_id && (hasPaidCurrent || ENDED_SUB_STATUSES.includes(status))) {
    return noUpdate([audit('subscription.stale-old', user.id, status)], subId);
  }
  const priceId = subscriptionPriceId(sub);
  const allowedPrice = isAllowedSubscriptionPrice(sub, env);
  const plan = allowedPrice ? planForStatus(status, user.plan) : 'free';
  const interval = subscriptionInterval(sub, env);
  const periodEnd = unixToIso(sub.current_period_end || (sub.items && sub.items.data && sub.items.data[0] && sub.items.data[0].current_period_end));
  const audits = [];
  if (!allowedPrice) audits.push(audit('subscription.invalid-price', user.id, priceId || 'missing'));
  audits.push(audit('subscription.synced', user.id, status));
  return {
    subject: subId,
    audit: audits,
    update: {
      userId: user.id,
      expectedVersion: Number(user.billing_state_version || 0),
      sql: `stripe_customer_id = COALESCE(stripe_customer_id, ?), stripe_subscription_id = ?,
        subscription_status = ?, subscription_interval = COALESCE(?, subscription_interval),
        current_period_end = ?, cancel_at_period_end = ?, plan = ?, updated_at = ?`,
      binds: [customerId, subId, status, interval, periodEnd, sub.cancel_at_period_end ? 1 : 0, plan, now()],
    },
  };
}

async function createBillingCheckout(request, env) {
  const { user } = await requireUser(request, env);
  await rateLimit(request, env, 'checkout', 30, 3600);
  if (!paymentsEnabled(env)) throw new HttpError(503, 'Card payments are not open yet.', { code: 'payments_disabled' });
  const body = await readJson(request);
  const clientKey = requestIdempotencyKey(request);
  const interval = body.interval === 'monthly' || body.interval === 'yearly' ? body.interval : null;
  if (!interval) throw new HttpError(400, 'Choose monthly or yearly billing.');
  const subStatus = String(user.subscription_status || '');
  // Block only a subscription that is paid or in real past-due grace. A free
  // account can have an incomplete/past_due subscription left by a declined or
  // abandoned Checkout; that state must not stop a safe retry.
  const hasPaidSubscription = !!user.stripe_subscription_id && (
    ACTIVE_SUB_STATUSES.includes(subStatus) ||
    (GRACE_SUB_STATUSES.includes(subStatus) && user.plan === 'premium')
  );
  if (hasPaidSubscription) {
    throw new HttpError(409, 'You already have an active Premium subscription. Manage it in the billing portal.');
  }
  try {
    const hadCustomer = !!user.stripe_customer_id;
    let customerId = user.stripe_customer_id;
    if (!customerId) {
      const customer = await createCustomer(env, { email: user.email, name: user.name, userId: user.id });
      if (!customer || !customer.id) throw new Error('Stripe did not return a customer id.');
      customerId = customer.id;
      await env.DB.prepare('UPDATE users SET stripe_customer_id = ?, updated_at = ? WHERE id = ?').bind(customerId, now(), user.id).run();
    }
    const priceId = interval === 'monthly' ? env.STRIPE_PRICE_MONTHLY : env.STRIPE_PRICE_YEARLY;
    const successUrl = `${env.APP_URL}/premium/thank-you?session_id={CHECKOUT_SESSION_ID}`;
    const cancelUrl = `${env.APP_URL}/premium`;
    const stripeParams = checkoutSessionParams({ customerId, priceId, userId: user.id, successUrl, cancelUrl });

    let operationKey = null;
    let resuming = false;
    if (clientKey) {
      operationKey = `checkout:${user.id}:${clientKey}`;
      let prior = await getStripeOperation(env, operationKey);
      if (prior && prior.status === 'completed' && prior.response_json) {
        const stored = JSON.parse(prior.response_json);
        if (stored && stored.url) return json(request, env, { url: stored.url, id: stored.id || null });
      }
      if (prior && (prior.status === 'stale' || isStalePendingOperation(prior))) {
        // Too old for Stripe's 24-hour cache. Clean up old sessions first, then
        // start a fresh operation with the same client key after 25+ hours.
        await resetStaleStripeOperation(env, operationKey);
        prior = null;
      }
      resuming = !!prior;
    } else {
      operationKey = await findPendingStripeOperationKey(env, {
        userId: user.id, operation: 'create-checkout-session', method: 'POST', path: '/checkout/sessions', params: stripeParams,
      });
      resuming = !!operationKey;
    }

    if (!resuming) {
      if (hadCustomer) {
        // Keep at most one open Checkout Session per customer. Expire older ones
        // so a stale tab or a fast double click cannot pay twice.
        await expireOpenCheckoutSessions(env, customerId);
      }
      // Cancel an incomplete subscription left by a failed or abandoned Checkout
      // after its sessions are closed, so the retry starts clean and cannot renew.
      if (!hasPaidSubscription && user.stripe_subscription_id && user.plan !== 'premium' && !['canceled', 'incomplete_expired'].includes(subStatus)) {
        await cancelSubscription(env, user.stripe_subscription_id);
        await env.DB.prepare("UPDATE users SET stripe_subscription_id = NULL, subscription_status = NULL, subscription_interval = NULL, current_period_end = NULL, cancel_at_period_end = 0, updated_at = ? WHERE id = ? AND stripe_subscription_id = ?")
          .bind(now(), user.id, user.stripe_subscription_id).run();
        await billingEvent(env, 'checkout.stale-subscription-cleared', user.id, subStatus || 'unknown');
      }
      if (!operationKey) operationKey = `checkout:${user.id}:${newOperationId()}`;
    }

    const session = await createCheckoutSession(env, {
      customerId, priceId, userId: user.id, successUrl, cancelUrl, operationKey,
    });
    if (!session || !session.url) throw new Error('Stripe did not return a checkout URL.');
    await billingEvent(env, 'checkout.created', user.id, interval);
    return json(request, env, { url: session.url, id: session.id || null });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err.code === 'idempotency_mismatch') {
      throw new HttpError(409, 'This checkout request was already used for a different plan. Reload and try again.');
    }
    console.error(JSON.stringify({ billing: 'checkout-failed', user_id: user.id, status: err.status || 0, type: err.stripeType || 'error' }));
    await recordOp(env, { kind: 'billing', level: 'error', route: 'billing/checkout', message: `checkout failed (status ${err.status || 'unknown'}, type ${err.stripeType || 'error'})` });
    await billingEvent(env, 'checkout.failed', user.id, String(err.status || 'error'));
    throw new HttpError(502, 'Could not open the payment page. Try again later.');
  }
}

async function createBillingPortal(request, env) {
  const { user } = await requireUser(request, env);
  if (!stripeConfigured(env)) throw new HttpError(503, 'Card payments are not open yet.', { code: 'payments_disabled' });
  if (!user.stripe_customer_id) throw new HttpError(400, 'You do not have a billing account yet.');
  try {
    const clientKey = requestIdempotencyKey(request);
    const returnUrl = `${env.APP_URL}/account`;
    const params = portalSessionParams({ customerId: user.stripe_customer_id, returnUrl });
    let operationKey = null;
    if (clientKey) {
      operationKey = `portal:${user.id}:${clientKey}`;
      const prior = await getStripeOperation(env, operationKey);
      if (prior && prior.status === 'completed' && prior.response_json) {
        const stored = JSON.parse(prior.response_json);
        if (stored && stored.url) return json(request, env, { url: stored.url });
      }
      if (prior && (prior.status === 'stale' || isStalePendingOperation(prior))) {
        await resetStaleStripeOperation(env, operationKey);
      }
    } else {
      operationKey = await findPendingStripeOperationKey(env, {
        userId: user.id, operation: 'create-portal-session', method: 'POST', path: '/billing_portal/sessions', params,
      });
    }
    if (!operationKey) operationKey = `portal:${user.id}:${newOperationId()}`;
    const session = await createPortalSession(env, {
      customerId: user.stripe_customer_id, returnUrl, userId: user.id, operationKey,
    });
    if (!session || !session.url) throw new Error('Stripe did not return a portal URL.');
    return json(request, env, { url: session.url });
  } catch (err) {
    if (err instanceof HttpError) throw err;
    if (err.code === 'idempotency_mismatch') {
      throw new HttpError(409, 'This portal request was already used. Reload and try again.');
    }
    console.error(JSON.stringify({ billing: 'portal-failed', user_id: user.id, status: err.status || 0, type: err.stripeType || 'error' }));
    await recordOp(env, { kind: 'billing', level: 'error', route: 'billing/portal', message: `portal failed (status ${err.status || 'unknown'}, type ${err.stripeType || 'error'})` });
    await billingEvent(env, 'portal.failed', user.id, String(err.status || 'error'));
    throw new HttpError(502, 'Could not open the billing portal. Try again later.');
  }
}

function invoiceSubscriptionId(invoice) {
  return objectId(invoice.subscription) || objectId(invoice.parent && invoice.parent.subscription_details && invoice.parent.subscription_details.subscription);
}

async function prepareSubscriptionEvent(env, event) {
  const obj = (event.data && event.data.object) || {};
  const id = objectId(obj.id);
  if (!id) return noUpdate([audit('subscription.missing-id', null, event.type)]);
  let sub;
  try {
    sub = await retrieveSubscription(env, id);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      if (event.type === 'customer.subscription.deleted') {
        sub = { ...(typeof obj === 'object' ? obj : {}), id, status: 'canceled' };
      } else {
        return noUpdate([audit('subscription.not-found', null, id)], id);
      }
    } else {
      throw err;
    }
  }
  if (event.type === 'customer.subscription.deleted') {
    return prepareSubscriptionSync(env, sub, { status: 'canceled' });
  }
  return prepareSubscriptionSync(env, sub);
}

async function prepareCheckoutEvent(env, event) {
  const eventObject = (event.data && event.data.object) || {};
  const sessionId = objectId(eventObject.id);
  if (!sessionId) return noUpdate([audit('checkout.missing-id', null, event.type)]);
  if (event.type === 'checkout.session.async_payment_failed') {
    return noUpdate([audit('checkout.async-payment-failed', null, 'no-access')]);
  }
  let session;
  try {
    session = await retrieveCheckoutSession(env, sessionId);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      return noUpdate([audit('checkout.not-found', null, sessionId)], objectId(eventObject.subscription));
    }
    throw err;
  }
  if (!session || typeof session !== 'object') return noUpdate([audit('checkout.invalid-session', null, sessionId)]);
  const subject = objectId(session.subscription) || objectId(eventObject.subscription) || sessionId;
  if (session.id && String(session.id) !== sessionId) {
    return noUpdate([audit('checkout.id-mismatch', null, 'rejected')], subject);
  }
  const meta = session.metadata && typeof session.metadata === 'object' ? session.metadata : {};
  const userId = session.client_reference_id ? String(session.client_reference_id) : (meta.user_id ? String(meta.user_id) : null);
  const metaUserId = meta.user_id ? String(meta.user_id) : null;
  if (session.client_reference_id && metaUserId && String(session.client_reference_id) !== metaUserId) {
    return noUpdate([audit('checkout.user-mismatch', null, 'rejected')], subject);
  }
  const customerId = objectId(session.customer);
  const knownUser = (userId || customerId) ? await findBillingUser(env, { userId, customerId }) : null;
  const auditUserId = knownUser ? knownUser.id : null;
  if (session.mode && session.mode !== 'subscription') {
    return noUpdate([audit('checkout.not-subscription', auditUserId, session.mode)], subject);
  }
  const paymentStatus = String(session.payment_status || '');
  if (paymentStatus !== 'paid' && paymentStatus !== 'no_payment_required') {
    return noUpdate([audit('checkout.payment-pending', auditUserId, paymentStatus || 'unknown')], subject);
  }
  const subscriptionId = objectId(session.subscription);
  if (!subscriptionId) return noUpdate([audit('checkout.missing-subscription', auditUserId, 'ignored')], subject);
  let sub;
  try {
    sub = await retrieveSubscription(env, subscriptionId);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      return noUpdate([audit('checkout.subscription-not-found', auditUserId, subscriptionId)], subscriptionId);
    }
    throw err;
  }
  if (customerId && objectId(sub.customer) && customerId !== objectId(sub.customer)) {
    return noUpdate([audit('checkout.customer-mismatch', auditUserId, 'rejected')], subscriptionId);
  }
  return prepareSubscriptionSync(env, sub, { userId: userId || undefined, customerId });
}

async function prepareInvoiceEvent(env, event) {
  const invoice = (event.data && event.data.object) || {};
  const subscriptionId = invoiceSubscriptionId(invoice);
  if (!subscriptionId) return noUpdate([audit(event.type, null, 'no-subscription')]);
  let sub;
  try {
    sub = await retrieveSubscription(env, subscriptionId);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      return noUpdate([audit(event.type, null, 'subscription-not-found')], subscriptionId);
    }
    throw err;
  }
  const prep = await prepareSubscriptionSync(env, sub, { customerId: objectId(invoice.customer) });
  const userId = prep.update ? prep.update.userId : ((prep.audit || []).find((a) => a.userId) || {}).userId || null;
  const stale = (prep.audit || []).some((a) => a.type === 'subscription.stale-old');
  prep.audit = [...(prep.audit || []), audit(event.type, userId, stale ? 'stale-old-subscription' : (sub.status || 'unknown'))];
  if (!prep.subject) prep.subject = subscriptionId;
  return prep;
}

async function resolveChargeSubscriptionId(env, charge) {
  if (!charge || !charge.invoice) return null;
  let invoice = charge.invoice;
  if (typeof invoice === 'string') {
    try {
      invoice = await retrieveInvoice(env, invoice);
    } catch (err) {
      if (err.status === 404 || err.stripeCode === 'resource_missing') return null;
      throw err;
    }
  }
  return invoiceSubscriptionId(invoice);
}

async function fetchFreshCharge(env, chargeId) {
  try {
    return await retrieveCharge(env, chargeId);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') return null;
    throw err;
  }
}

// Handle a full refund or a dispute. Only the subscription linked through the
// charge's Invoice is affected, so a risk event can never cancel an unrelated
// current subscription. Partial refunds only get an audit entry.
async function prepareRiskEvent(env, event, kind) {
  const obj = (event.data && event.data.object) || {};
  const chargeId = kind === 'refund' ? objectId(obj.id) : objectId(obj.charge);
  if (!chargeId) return noUpdate([audit(`${kind}.missing-charge`, null, 'ignored')]);
  const charge = await fetchFreshCharge(env, chargeId);
  if (!charge) return noUpdate([audit(`${kind}.not-found`, null, chargeId)], chargeId);
  const subId = await resolveChargeSubscriptionId(env, charge);
  const customerId = objectId(charge.customer);
  const user = await findBillingUser(env, { customerId, subscriptionId: subId });
  if (!user) return noUpdate([audit(`${kind}.unknown-user`, null, 'unknown')], subId || chargeId);
  if (kind === 'refund') {
    const amount = Number(charge.amount) || 0;
    const refunded = Number(charge.amount_refunded) || 0;
    const full = charge.refunded === true || (amount > 0 && refunded >= amount);
    if (!full) return noUpdate([audit('refund.partial', user.id, 'partial')], subId || chargeId);
  }
  if (!subId) {
    return noUpdate([audit(kind === 'refund' ? 'refund.started' : 'dispute.created', user.id, 'no-subscription')], chargeId);
  }
  if (user.stripe_customer_id && customerId && user.stripe_customer_id !== customerId) {
    return noUpdate([audit(`${kind}.customer-mismatch`, user.id, 'rejected')], subId);
  }
  const storedSub = user.stripe_subscription_id;
  const staleOld = !!(storedSub && subId !== storedSub);
  const currentStatus = String(user.subscription_status || '');
  const audits = [audit(kind === 'refund' ? 'refund.started' : 'dispute.created', user.id, staleOld ? 'stale-old-subscription' : (charge.status || 'open'))];
  if (staleOld) {
    await cancelSubscription(env, subId);
    audits.push(audit(kind === 'refund' ? 'refund.old-subscription-canceled' : 'dispute.old-subscription-canceled', user.id, 'stale-old'));
    return noUpdate(audits, subId);
  }
  if (!['canceled', 'incomplete_expired'].includes(currentStatus)) {
    await cancelSubscription(env, subId);
  }
  audits.push(audit(kind === 'refund' ? 'refund.completed' : 'dispute.access-ended', user.id, kind === 'refund' ? 'full' : 'restricted'));
  return {
    subject: subId,
    audit: audits,
    update: {
      userId: user.id,
      expectedVersion: Number(user.billing_state_version || 0),
      sql: "stripe_subscription_id = COALESCE(stripe_subscription_id, ?), plan = 'free', subscription_status = 'canceled', cancel_at_period_end = 0, updated_at = ?",
      binds: [subId, now()],
    },
  };
}

async function prepareFraudWarning(env, event) {
  const obj = (event.data && event.data.object) || {};
  const chargeId = objectId(obj.charge);
  if (!chargeId) return noUpdate([audit('fraud_warning.missing-charge', null, 'ignored')]);
  const charge = await fetchFreshCharge(env, chargeId);
  if (!charge) return noUpdate([audit('fraud_warning.not-found', null, chargeId)], chargeId);
  const user = await findBillingUser(env, { customerId: objectId(charge.customer) });
  return noUpdate([audit('fraud_warning.received', user ? user.id : null, obj.fraud_type || 'review')], chargeId);
}

async function prepareStripeEvent(env, event) {
  switch (event.type) {
    case 'checkout.session.completed':
    case 'checkout.session.async_payment_succeeded':
    case 'checkout.session.async_payment_failed':
      return prepareCheckoutEvent(env, event);
    case 'customer.subscription.created':
    case 'customer.subscription.updated':
    case 'customer.subscription.deleted':
      return prepareSubscriptionEvent(env, event);
    case 'invoice.paid':
    case 'invoice.payment_failed':
      return prepareInvoiceEvent(env, event);
    case 'charge.refunded':
      return prepareRiskEvent(env, event, 'refund');
    case 'charge.dispute.created':
      return prepareRiskEvent(env, event, 'dispute');
    case 'radar.early_fraud_warning.created':
      return prepareFraudWarning(env, event);
    default:
      return noUpdate([]);
  }
}

// Commit the state update and the processed-event marker in one D1 batch
// (one transaction). The event insert only runs when the compare-and-set token
// is ours, so a concurrent state change leaves the event unprocessed for retry.
async function commitStripeEvent(env, event, prepared) {
  const created = Number.isFinite(Number(event.created)) ? Number(event.created) : null;
  const subject = prepared.subject || null;
  const statements = [];
  if (prepared.update) {
    const u = prepared.update;
    const newVersion = u.expectedVersion + 1;
    statements.push(env.DB.prepare(
      `UPDATE users SET ${u.sql}, billing_state_version = ?, billing_state_event = ? WHERE id = ? AND billing_state_version = ?`
    ).bind(...u.binds, newVersion, event.id, u.userId, u.expectedVersion));
    statements.push(env.DB.prepare(
      `INSERT INTO stripe_events (event_id, type, received_at, event_created, subject_id)
       SELECT ?, ?, ?, ?, ?
       WHERE EXISTS (SELECT 1 FROM users WHERE id = ? AND billing_state_event = ? AND billing_state_version = ?)`
    ).bind(event.id, event.type, now(), created, subject, u.userId, event.id, newVersion));
  } else {
    statements.push(env.DB.prepare(
      'INSERT INTO stripe_events (event_id, type, received_at, event_created, subject_id) VALUES (?, ?, ?, ?, ?)'
    ).bind(event.id, event.type, now(), created, subject));
  }
  try {
    const results = await env.DB.batch(statements);
    if (prepared.update) {
      const inserted = results[results.length - 1];
      if (!inserted || !inserted.meta || inserted.meta.changes !== 1) return { retry: true };
    }
    for (const entry of prepared.audit || []) {
      await billingEvent(env, entry.type, entry.userId, entry.status);
    }
    return { ok: true };
  } catch (err) {
    if (/UNIQUE constraint failed/i.test(String((err && err.message) || ''))) return { duplicate: true };
    throw err;
  }
}

async function stripeWebhook(request, env) {
  if (!env.STRIPE_WEBHOOK_SECRET) throw new HttpError(503, 'Card payments are not open yet.', { code: 'payments_disabled' });
  const raw = await request.text();
  const signature = request.headers.get('stripe-signature');
  if (!(await verifyStripeSignature(raw, signature, env.STRIPE_WEBHOOK_SECRET))) {
    throw new HttpError(400, 'Invalid webhook signature.');
  }
  let event;
  try { event = JSON.parse(raw); } catch (e) { throw new HttpError(400, 'Invalid webhook payload.'); }
  if (!event || typeof event.id !== 'string' || typeof event.type !== 'string') {
    throw new HttpError(400, 'Invalid webhook event.');
  }
  const seen = await env.DB.prepare('SELECT event_id FROM stripe_events WHERE event_id = ?').bind(event.id).first();
  if (seen) return json(request, env, { received: true, duplicate: true });
  try {
    for (let attempt = 0; attempt < 3; attempt++) {
      const prepared = await prepareStripeEvent(env, event);
      const outcome = await commitStripeEvent(env, event, prepared);
      if (outcome.duplicate) return json(request, env, { received: true, duplicate: true });
      if (outcome.retry) continue;
      await recordOp(env, { kind: 'billing', level: 'info', route: 'billing/webhook', message: `${event.type}` });
      await billingEvent(env, 'webhook.' + event.type, null, 'ok');
      return json(request, env, { received: true });
    }
    throw new Error('Subscription state changed during webhook processing.');
  } catch (err) {
    console.error(JSON.stringify({ billing: 'webhook-failed', event_type: event.type, message: err && err.message }));
    await recordOp(env, { kind: 'billing', level: 'error', route: 'billing/webhook', message: `webhook failed (${event.type})` });
    await billingEvent(env, 'webhook.failed', null, event.type);
    throw new HttpError(500, 'Webhook processing failed.');
  }
}

/* ================= Progress routes ================= */

function checkDataPayload(body) {
  const data = body.data;
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new HttpError(400, 'The data field must be a progress object.');
  const text = JSON.stringify(data);
  if (text.length > MAX_DATA_BYTES) throw new HttpError(413, 'Your progress data is larger than the 1.5 MB limit.');
  return { text, data };
}

function premiumProgramKeys(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
  const programs = data.programs;
  if (!programs || typeof programs !== 'object' || Array.isArray(programs)) return [];
  return Object.keys(programs).filter((key) => !FREE_PLAN_PROGRAM_IDS.includes(key) && programs[key] && typeof programs[key] === 'object');
}

// Server-side plan gate for new premium program enrollments. A free account can
// save its progress, free programs and any premium program it already had before.
async function assertProgramEntitlement(env, user, incomingData, existingJson) {
  if (user.plan === 'premium') return;
  const incoming = premiumProgramKeys(incomingData);
  if (incoming.length === 0) return;
  let existing = [];
  if (existingJson) {
    try { existing = premiumProgramKeys(JSON.parse(existingJson)); } catch (e) { existing = []; }
  }
  if (incoming.some((key) => !existing.includes(key))) {
    throw new HttpError(402, 'That training program needs Premium.', { code: 'premium_required' });
  }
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
  const { text, data } = checkDataPayload(body);
  const clientVersion = Number(body.version);
  if (!Number.isInteger(clientVersion) || clientVersion < 0) throw new HttpError(400, 'A whole-number version is required.');
  const row = await env.DB.prepare('SELECT data, version, updated_at FROM user_data WHERE user_id = ?').bind(user.id).first();
  const serverVersion = row ? row.version : 0;
  if (serverVersion !== clientVersion) return conflictReply(request, env, user.id);
  await assertProgramEntitlement(env, user, data, row ? row.data : null);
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
  try { await syncRankedSessions(env, user.id, data); } catch (e) { /* progress save must succeed even if ranking sync fails */ }
  return json(request, env, { ok: true, version: nextVersion, updatedAt: stamp });
}

async function importLocal(request, env) {
  const { user } = await requireUser(request, env);
  const body = await readJson(request);
  const { text, data } = checkDataPayload(body);
  const row = await env.DB.prepare('SELECT version FROM user_data WHERE user_id = ?').bind(user.id).first();
  if (row) return json(request, env, { imported: false, version: row.version, reason: 'Cloud data already exists.' }, 200);
  await assertProgramEntitlement(env, user, data, null);
  await env.DB.prepare('INSERT INTO user_data (user_id, data, version, updated_at) VALUES (?, ?, 1, ?)').bind(user.id, text, now()).run();
  try { await syncRankedSessions(env, user.id, data); } catch (e) { /* ranking sync is best effort */ }
  return json(request, env, { imported: true, version: 1 });
}

/* ================= Premium routes ================= */

// Advanced analytics are computed on the server from the user's own saved
// sessions, and the plan check happens here, not only in the browser.
async function premiumInsights(request, env) {
  const { user } = await requireUser(request, env);
  if (user.plan !== 'premium' && user.role !== 'admin') {
    throw new HttpError(403, 'Advanced analytics is part of Premium.', { code: 'premium_required' });
  }
  const row = await env.DB.prepare('SELECT data FROM user_data WHERE user_id = ?').bind(user.id).first();
  let data = null;
  if (row) {
    try { data = JSON.parse(row.data); } catch (e) { data = null; }
  }
  return json(request, env, buildInsights(data));
}

/* ================= Client error reports and ops visibility ================= */

const OPS_DAY_MS = 86400000;

// Public endpoint for the browser error reporter. Stores sanitized text only:
// no IP address, no email, no token, no user id.
async function reportClientError(request, env) {
  await rateLimit(request, env, 'clienterr', 20, 3600);
  const body = await readJson(request);
  const rawMessage = typeof body.message === 'string' ? body.message : '';
  if (!rawMessage.trim()) throw new HttpError(400, 'A message is required.');
  const message = sanitizeText(rawMessage, 260);
  const source = typeof body.source === 'string' ? sanitizeText(body.source, 80) : '';
  const pagePath = typeof body.path === 'string' ? sanitizeRoute(body.path, 160) : 'client';
  const line = Number.isFinite(Number(body.line)) ? ` line ${Math.trunc(Number(body.line))}` : '';
  const where = `${message}${line}${source ? ` [${source}]` : ''}`;
  await recordOp(env, { kind: 'client_error', level: 'error', route: pagePath || 'client', message: sanitizeText(where, 300) });
  return json(request, env, { ok: true }, 202);
}

async function adminOps(request, env) {
  await requireAdmin(request, env);
  const stamp = now();
  const since24 = new Date(Date.now() - OPS_DAY_MS).toISOString();
  const since7 = new Date(Date.now() - 7 * OPS_DAY_MS).toISOString();
  const counts = await env.DB.prepare(
    "SELECT kind, level, SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS last24h, COUNT(*) AS last7d FROM ops_events WHERE created_at >= ? GROUP BY kind, level ORDER BY kind, level"
  ).bind(since24, since7).all();
  const failCount = await env.DB.prepare("SELECT COUNT(*) AS c FROM ops_events WHERE kind = 'email' AND level = 'error' AND created_at >= ?").bind(since24).first();
  const lastFail = await env.DB.prepare("SELECT created_at, route FROM ops_events WHERE kind = 'email' AND level = 'error' ORDER BY id DESC LIMIT 1").first();
  const recent = await env.DB.prepare('SELECT id, kind, level, route, message, created_at FROM ops_events ORDER BY id DESC LIMIT 50').all();
  return json(request, env, {
    generatedAt: stamp,
    health: {
      env: env.ENVIRONMENT || 'dev',
      emailConfigured: emailConfigured(env),
      paymentsConfigured: stripeConfigured(env),
      paymentsEnabled: paymentsEnabled(env),
      paymentsMode: stripeMode(env),
    },
    counts: (counts.results || []).map((r) => ({ kind: r.kind, level: r.level, last24h: Number(r.last24h) || 0, last7d: Number(r.last7d) || 0 })),
    email: {
      failures24h: Number(failCount && failCount.c) || 0,
      lastFailureAt: (lastFail && lastFail.created_at) || null,
      lastFailureRoute: (lastFail && lastFail.route) || null,
    },
    recent: (recent.results || []).map((r) => ({ id: r.id, kind: r.kind, level: r.level, route: r.route, message: r.message, createdAt: r.created_at })),
  });
}

/* ================= Optional training reminders ================= */

// Unsubscribe links use a signed stateless token (user id + HMAC). The database
// never stores a raw token, and links survive Worker restarts while the key is stable.
const reminderSigningKey = (env) => String(env.REMINDER_SIGNING_KEY || env.RESEND_API_KEY || 'wiastro-local-reminder-signing-key');

async function hmacHex(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
  return [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function unsubscribeToken(env, userId) {
  return `${userId}.${await hmacHex(reminderSigningKey(env), userId)}`;
}

async function verifyUnsubscribeToken(env, token) {
  const raw = String(token || '');
  const cut = raw.indexOf('.');
  if (cut <= 0 || cut >= raw.length - 1) return null;
  const userId = raw.slice(0, cut);
  const sig = raw.slice(cut + 1);
  if (!/^[A-Za-z0-9_]+$/.test(userId) || !/^[a-f0-9]{64}$/.test(sig)) return null;
  const expected = await hmacHex(reminderSigningKey(env), userId);
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0 ? userId : null;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

function htmlPage(title, message, linkHref, linkLabel, status = 200) {
  const body = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(title)}</title></head><body style="font-family:system-ui,sans-serif;max-width:600px;margin:40px auto;padding:0 18px;line-height:1.5"><h1>${escapeHtml(title)}</h1><p>${escapeHtml(message)}</p><p><a href="${escapeHtml(linkHref)}">${escapeHtml(linkLabel)}</a></p></body></html>`;
  return new Response(body, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
}

async function unsubscribeReminders(request, env) {
  const url = new URL(request.url);
  const appLink = `${env.APP_URL || 'https://app.wiastro.com'}/account`;
  const userId = await verifyUnsubscribeToken(env, url.searchParams.get('token'));
  if (!userId) {
    return htmlPage('Link not valid', 'This reminder link is not valid. Sign in and turn reminders off in Account settings.', appLink, 'Open your account', 400);
  }
  const user = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(userId).first();
  if (user) {
    await env.DB.prepare('UPDATE users SET reminders_enabled = 0, reminders_consent_at = NULL, updated_at = ? WHERE id = ?').bind(now(), userId).run();
  }
  return htmlPage('Reminders stopped', 'You will no longer get training reminder emails from WIASTRO.', appLink, 'Open your account', 200);
}

// Reminder scheduling uses the same IANA zones the app saves in setup.timezone.
// Intl handles daylight-saving changes; the hourly cron wakes every hour and
// each account is evaluated at 18:00 in its own zone.
const REMINDER_TZ = {
  'Pacific — Los Angeles': 'America/Los_Angeles',
  'Mountain — Denver': 'America/Denver',
  'Central — Chicago': 'America/Chicago',
  'Eastern — New York': 'America/New_York',
  'Alaska — Anchorage': 'America/Anchorage',
  'Hawaii — Honolulu': 'Pacific/Honolulu',
  'UK — London': 'Europe/London',
  'Central Europe — Paris': 'Europe/Paris',
  'Eastern Europe — Athens': 'Europe/Athens',
  'India — Kolkata': 'Asia/Kolkata',
  'Singapore': 'Asia/Singapore',
  'Japan — Tokyo': 'Asia/Tokyo',
  'Australia — Sydney': 'Australia/Sydney',
  'New Zealand — Auckland': 'Pacific/Auckland',
  'UTC': 'UTC',
};
const REMINDER_WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const REMINDER_DAY_COUNTS = { '3 days a week': 3, '4 days a week': 4, '5 days a week': 5, '6 days a week': 6, 'Every day': 7 };
const REMINDER_DEFAULT_DAYS = {
  3: ['mon', 'wed', 'fri'],
  4: ['mon', 'tue', 'thu', 'sat'],
  5: ['mon', 'tue', 'wed', 'thu', 'fri'],
  6: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'],
  7: ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'],
};

function reminderLocalParts(date, timezoneLabel) {
  const iana = REMINDER_TZ[timezoneLabel] || 'UTC';
  const d = date instanceof Date ? date : new Date(date);
  try {
    const p = {};
    new Intl.DateTimeFormat('en-US', {
      timeZone: iana, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', hourCycle: 'h23', weekday: 'short',
    }).formatToParts(d).forEach((x) => { p[x.type] = x.value; });
    const weekday = REMINDER_WEEKDAYS[new Date(Date.UTC(Number(p.year), Number(p.month) - 1, Number(p.day))).getUTCDay()];
    return { dateKey: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), weekday };
  } catch (e) {
    return { dateKey: d.toISOString().slice(0, 10), hour: d.getUTCHours(), weekday: REMINDER_WEEKDAYS[d.getUTCDay()] };
  }
}

function preferredReminderWeekdays(personalize) {
  const p = personalize || {};
  const picked = Array.isArray(p.weekdays) ? p.weekdays.filter((d) => REMINDER_WEEKDAYS.includes(d)) : [];
  if (picked.length) return [...new Set(picked)];
  const count = REMINDER_DAY_COUNTS[p.days] || null;
  return count ? REMINDER_DEFAULT_DAYS[count] : REMINDER_WEEKDAYS;
}

// Hourly cron job. Sends only to verified production accounts that switched
// reminders on, at 18:00 in their saved zone, on a preferred training day, when
// they have not trained yet that local day. One send per local date is recorded
// in users.reminder_last_sent_date so retries or repeated triggers cannot duplicate it.
async function sendTrainingReminders(env, scheduledTime = Date.now()) {
  const result = { candidates: 0, sent: 0, skipped: 0, failed: 0 };
  if (env.ENVIRONMENT !== 'production') {
    console.log(JSON.stringify({ reminders: 'skipped', reason: 'not-production' }));
    return { ...result, reason: 'not-production' };
  }
  if (!env.RESEND_API_KEY) {
    await recordOp(env, { kind: 'email', level: 'warn', route: 'reminder', message: 'not configured' });
    return { ...result, reason: 'email-not-configured' };
  }
  const apiOrigin = String(env.API_URL || 'https://wiastro-api-prod.chasetomseth.workers.dev').replace(/\/+$/, '');
  const rows = await env.DB.prepare('SELECT id, email, name, reminder_last_sent_date FROM users WHERE reminders_enabled = 1 AND email_verified = 1 ORDER BY created_at ASC LIMIT 500').all();
  const when = new Date(scheduledTime || Date.now());
  for (const user of rows.results || []) {
    result.candidates += 1;
    const row = await env.DB.prepare('SELECT data FROM user_data WHERE user_id = ?').bind(user.id).first();
    let parsed = {};
    if (row) {
      try { parsed = JSON.parse(row.data) || {}; } catch (e) { parsed = {}; }
    }
    const sessions = Array.isArray(parsed.sessions) ? parsed.sessions : [];
    const tz = parsed.setup && parsed.setup.timezone;
    const local = reminderLocalParts(when, tz);
    const weekdays = preferredReminderWeekdays(parsed.personalize);
    if (!weekdays.includes(local.weekday)) { result.skipped += 1; continue; }
    if (local.hour !== 18) { result.skipped += 1; continue; }
    if (user.reminder_last_sent_date === local.dateKey) { result.skipped += 1; continue; }
    const trainedToday = sessions.some((s) => {
      const t = Date.parse((s && (s.date || s.completedAt)) || '');
      return Number.isFinite(t) && reminderLocalParts(new Date(t), tz).dateKey === local.dateKey;
    });
    if (trainedToday) { result.skipped += 1; continue; }
    const token = await unsubscribeToken(env, user.id);
    const unsubscribeUrl = `${apiOrigin}/api/reminders/unsubscribe?token=${encodeURIComponent(token)}`;
    const workoutUrl = `${String(env.APP_URL || 'https://app.wiastro.com').replace(/\/+$/, '')}/app/workout?source=plan`;
    const sent = await sendEmail(env, { to: user.email, ...reminderMessage(user.name, workoutUrl, unsubscribeUrl) });
    await trackEmail(env, 'reminder', sent);
    if (sent.delivered) {
      result.sent += 1;
      await env.DB.prepare('UPDATE users SET reminder_last_sent_date = ? WHERE id = ?').bind(local.dateKey, user.id).run();
    } else result.failed += 1;
  }
  await recordOp(env, {
    kind: 'reminders', level: result.failed ? 'warn' : 'info', route: 'scheduled',
    message: `candidates ${result.candidates}, sent ${result.sent}, skipped ${result.skipped}, failed ${result.failed}`,
  });
  return result;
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
    const phase9 = await handlePhase9(request, env, {
      path, method, url, HttpError,
      readJson: () => readJson(request),
      json: (body, status = 200, headers = {}) => json(request, env, body, status, headers),
      rateLimit, requireUser, requireAdmin, currentSession, recordOp, sendEmail, trackEmail,
      emailConfigured, sanitizeText, publicUser, now, addMs, newId,
    });
    if (phase9) return phase9;
    if (path === '/api/health' && method === 'GET') {
      const row = await env.DB.prepare('SELECT 1 AS ok').first();
      return json(request, env, {
        ok: !!row,
        env: env.ENVIRONMENT || 'dev',
        emailConfigured: emailConfigured(env),
        paymentsConfigured: stripeConfigured(env),
        paymentsEnabled: paymentsEnabled(env),
        paymentsMode: stripeMode(env),
      });
    }

    // Client error reports and reminders unsubscribe (public, rate limited)
    if (path === '/api/client-errors' && method === 'POST') return await reportClientError(request, env);
    if (path === '/api/reminders/unsubscribe' && method === 'GET') return await unsubscribeReminders(request, env);

    // Billing
    if (path === '/api/billing/config' && method === 'GET') return await getBillingConfig(request, env);
    if (path === '/api/billing/status' && method === 'GET') return await getBillingStatus(request, env);
    if (path === '/api/billing/checkout' && method === 'POST') return await createBillingCheckout(request, env);
    if (path === '/api/billing/portal' && method === 'POST') return await createBillingPortal(request, env);
    if (path === '/api/billing/webhook' && method === 'POST') return await stripeWebhook(request, env);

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

    // Premium
    if (path === '/api/premium/insights' && method === 'GET') return await premiumInsights(request, env);

    // Admin
    if (path === '/api/admin/ops' && method === 'GET') return await adminOps(request, env);
    if (path === '/api/admin/users' && method === 'GET') return await adminListUsers(request, env);
    const m = path.match(/^\/api\/admin\/users\/([A-Za-z0-9_]+)$/);
    if (m && method === 'PATCH') return await adminUpdateUser(request, env, m[1]);

    throw new HttpError(404, 'No such API route.');
  } catch (err) {
    if (err instanceof HttpError) {
      return json(request, env, { error: err.message, ...(err.extra || {}) }, err.status);
    }
    await recordOp(env, { kind: 'api', level: 'error', route: `${method} ${path}`, message: sanitizeText((err && err.message) || 'unexpected error', 300) });
    return json(request, env, { error: 'Something went wrong on our side. Try again.' }, 500);
  }
}

// Remove expired rate-limit rows and ops events older than 90 days.
// Runs on the daily cron, before the training reminders. Keeps the two tables
// bounded without a manual SQL step. Account rows are not touched here.
async function cleanupOperationalData(env) {
  const limits = await env.DB.prepare('DELETE FROM rate_limits WHERE reset_at <= ?').bind(now()).run();
  const ops = await env.DB.prepare("DELETE FROM ops_events WHERE created_at < datetime('now', '-90 day')").run();
  const stripe = await cleanupStripeOperations(env);
  return {
    rateLimits: (limits.meta && limits.meta.changes) || 0,
    opsEvents: (ops.meta && ops.meta.changes) || 0,
    ...stripe,
  };
}

// Optional daily error digest for the owner. Sends only when OPS_ALERT_EMAIL and
// RESEND_API_KEY are set on production, and only for error events newer than the
// last sent digest. The message contains counts and sanitized routes only.
async function sendOpsAlert(env, scheduledTime = Date.now()) {
  if (env.ENVIRONMENT !== 'production' || !env.OPS_ALERT_EMAIL || !env.RESEND_API_KEY) return { sent: false, errors: 0 };
  // The cron runs hourly for local-time reminders. Keep the digest daily at 19:00 UTC.
  if (new Date(scheduledTime).getUTCHours() !== 19) return { sent: false, errors: 0, reason: 'not-digest-hour' };
  const last = await env.DB.prepare("SELECT MAX(created_at) AS at FROM ops_events WHERE kind = 'alert' AND route = 'scheduled'").first();
  const since = (last && last.at) || new Date(scheduledTime - 86400000).toISOString();
  const rows = await env.DB.prepare(
    "SELECT kind, route, COUNT(*) AS c FROM ops_events WHERE level = 'error' AND created_at > ? GROUP BY kind, route ORDER BY c DESC LIMIT 15"
  ).bind(since).all();
  const list = rows.results || [];
  const total = list.reduce((sum, r) => sum + (Number(r.c) || 0), 0);
  if (!total) return { sent: false, errors: 0 };
  const lines = list.map((r) => `- ${r.kind} ${r.route}: ${r.c}`).join('\n');
  const sent = await sendEmail(env, {
    to: env.OPS_ALERT_EMAIL,
    subject: `WIASTRO production error digest (${total} new)`,
    text: `WIASTRO production reported ${total} new error log ${total === 1 ? 'entry' : 'entries'} since ${since}.\n\n${lines}\n\nOpen GET /api/admin/ops on the production Worker for sanitized details. This digest has no user data.\n\nWIASTRO Mind Trainer`,
  });
  await trackEmail(env, 'ops_alert', sent);
  if (sent.delivered) {
    await recordOp(env, { kind: 'alert', level: 'info', route: 'scheduled', message: `digest sent (${total} errors)` });
    return { sent: true, errors: total };
  }
  return { sent: false, errors: total };
}

async function scheduled(event, env, ctx) {
  const scheduledTime = event && Number.isFinite(Number(event.scheduledTime)) ? Number(event.scheduledTime) : Date.now();
  const task = (async () => {
    try {
      await cleanupOperationalData(env);
    } catch (err) {
      console.error(JSON.stringify({ cleanup: 'failed', message: sanitizeText((err && err.message) || 'error', 200) }));
    }
    const reminders = await sendTrainingReminders(env, scheduledTime).catch((err) => {
      console.error(JSON.stringify({ reminders: 'failed', message: sanitizeText((err && err.message) || 'error', 200) }));
      return { error: true };
    });
    await sendOpsAlert(env, scheduledTime).catch((err) => {
      console.error(JSON.stringify({ alert: 'failed', message: sanitizeText((err && err.message) || 'error', 200) }));
    });
    return reminders;
  })();
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(task);
  return task;
}

export { sendTrainingReminders, cleanupOperationalData, sendOpsAlert };

export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  },
  async scheduled(event, env, ctx) {
    return scheduled(event, env, ctx);
  },
};
