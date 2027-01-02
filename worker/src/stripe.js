// Stripe billing helpers. Uses the Stripe REST API with fetch, so the Worker
// needs no npm dependency.
//
// Modes:
//   off           - no key, or a key that is not a Stripe secret / restricted key
//   test          - sk_test_ or rk_test_ key with all required config. Safe to test.
//   live-blocked  - sk_live_ or rk_live_ key without ALLOW_LIVE_PAYMENTS === 'true'. Checkout is closed.
//   live          - sk_live_ or rk_live_ key with ALLOW_LIVE_PAYMENTS === 'true'. Only after explicit approval.
//
// New checkouts also need PAYMENTS_ENABLED === 'true'. The billing portal works
// whenever Stripe is configured, so an existing subscriber can always cancel.
//
// The Stripe-Version below is intentionally left at the version already tested
// with this worker. An API version upgrade is a separate change.

const STRIPE_API = 'https://api.stripe.com/v1';

export const DISPLAY_PRICES = {
  monthly: { price: '$7.99', amount: 799, currency: 'usd', interval: 'month' },
  yearly: { price: '$59', amount: 5900, currency: 'usd', interval: 'year', note: '$4.92/month' },
};

export function stripeMode(env) {
  const key = String(env.STRIPE_SECRET_KEY || '');
  if (!key) return 'off';
  if (key.startsWith('sk_test_') || key.startsWith('rk_test_')) return 'test';
  if (key.startsWith('sk_live_') || key.startsWith('rk_live_')) return env.ALLOW_LIVE_PAYMENTS === 'true' ? 'live' : 'live-blocked';
  return 'off';
}

export function stripeConfigured(env) {
  if (!env.STRIPE_SECRET_KEY || !env.STRIPE_WEBHOOK_SECRET || !env.STRIPE_PRICE_MONTHLY || !env.STRIPE_PRICE_YEARLY) return false;
  const mode = stripeMode(env);
  return mode === 'test' || mode === 'live';
}

export function paymentsEnabled(env) {
  return stripeConfigured(env) && env.PAYMENTS_ENABLED === 'true';
}

function form(params) {
  const usp = new URLSearchParams();
  for (const [key, value] of Object.entries(params || {})) {
    if (value === undefined || value === null) continue;
    usp.append(key, String(value));
  }
  return usp.toString();
}

function newKey(prefix) {
  const id = typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}:${id}`;
}

const nowIso = () => new Date().toISOString();

// Stripe keeps an idempotency key for 24 hours. Wait 25 hours before treating a
// pending operation as stale, then never reuse the old request blindly.
const STALE_PENDING_MS = 25 * 60 * 60 * 1000;
const COMPLETED_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const STALE_RETENTION_MS = 90 * 24 * 60 * 60 * 1000;

export function isStalePendingOperation(row, nowMs = Date.now()) {
  if (!row || row.status !== 'pending') return false;
  const created = Date.parse(row.created_at || '');
  return !Number.isFinite(created) || (nowMs - created) > STALE_PENDING_MS;
}

async function markOperationStale(env, key) {
  await env.DB.prepare(
    "UPDATE stripe_operations SET status = 'stale', request_body = NULL WHERE idempotency_key = ? AND status = 'pending'"
  ).bind(key).run();
}

// Remove a stale marker so the caller can start a fresh operation with the same
// key after the old request body was cleared. Call only after 25+ hours.
export async function resetStaleStripeOperation(env, key) {
  const row = await getStripeOperation(env, key);
  if (!row) return false;
  if (row.status === 'pending') {
    if (!isStalePendingOperation(row)) return false;
    await markOperationStale(env, key);
  } else if (row.status !== 'stale') {
    return false;
  }
  await env.DB.prepare("DELETE FROM stripe_operations WHERE idempotency_key = ? AND status = 'stale'").bind(key).run();
  return true;
}

// Remove old stored Stripe operation data. Pending rows older than 25 hours
// become stale and lose the stored request body (which can hold a customer
// email/name). Completed rows are deleted after 30 days and stale rows after 90.
export async function cleanupStripeOperations(env) {
  if (!env || !env.DB) return { staleMarked: 0, completedDeleted: 0, staleDeleted: 0 };
  const nowMs = Date.now();
  const stale = await env.DB.prepare(
    "UPDATE stripe_operations SET status = 'stale', request_body = NULL WHERE status = 'pending' AND created_at < ?"
  ).bind(new Date(nowMs - STALE_PENDING_MS).toISOString()).run();
  const completed = await env.DB.prepare(
    "DELETE FROM stripe_operations WHERE status = 'completed' AND COALESCE(completed_at, created_at) < ?"
  ).bind(new Date(nowMs - COMPLETED_RETENTION_MS).toISOString()).run();
  const oldStale = await env.DB.prepare(
    "DELETE FROM stripe_operations WHERE status = 'stale' AND created_at < ?"
  ).bind(new Date(nowMs - STALE_RETENTION_MS).toISOString()).run();
  return {
    staleMarked: (stale.meta && stale.meta.changes) || 0,
    completedDeleted: (completed.meta && completed.meta.changes) || 0,
    staleDeleted: (oldStale.meta && oldStale.meta.changes) || 0,
  };
}

async function stripeRequestRaw(env, method, path, { body, idempotencyKey } = {}) {
  const headers = {
    Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
    'Content-Type': 'application/x-www-form-urlencoded',
    'Stripe-Version': '2024-06-20',
  };
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  const opts = { method, headers };
  if (body !== undefined && body !== null && body !== '') opts.body = body;
  const res = await fetch(STRIPE_API + path, opts);
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  if (!res.ok) {
    const err = new Error((data && data.error && data.error.message) || `Stripe request failed (${res.status})`);
    err.status = res.status;
    err.stripeType = data && data.error && data.error.type;
    err.stripeCode = data && data.error && data.error.code;
    throw err;
  }
  return data;
}

async function stripeRequest(env, method, path, params) {
  return stripeRequestRaw(env, method, path, {
    body: params !== undefined ? form(params) : undefined,
  });
}

function parseStoredResponse(row) {
  if (!row || row.status !== 'completed' || !row.response_json) return null;
  try { return JSON.parse(row.response_json); } catch (e) { return null; }
}

export async function getStripeOperation(env, key) {
  if (!env || !env.DB) return null;
  return env.DB.prepare('SELECT * FROM stripe_operations WHERE idempotency_key = ?').bind(key).first();
}

async function completeStripeOperation(env, key, data) {
  await env.DB.prepare(
    "UPDATE stripe_operations SET status = 'completed', request_body = NULL, response_json = ?, completed_at = ? WHERE idempotency_key = ?"
  ).bind(JSON.stringify(data), nowIso(), key).run();
}

// Find a recent pending operation with the same request so an interrupted
// request can resume. Stale rows are ignored.
export async function findPendingStripeOperationKey(env, { userId, operation, method, path, params }) {
  if (!env || !env.DB) return null;
  const body = form(params);
  const row = await env.DB.prepare(
    `SELECT idempotency_key FROM stripe_operations
      WHERE user_id = ? AND operation = ? AND method = ? AND path = ? AND status = 'pending'
        AND COALESCE(request_body, '') = ? AND created_at >= ?
      ORDER BY created_at DESC LIMIT 1`
  ).bind(userId || null, operation, method, path, body, new Date(Date.now() - STALE_PENDING_MS).toISOString()).first();
  return row ? row.idempotency_key : null;
}

// Run a Stripe write with a durable idempotency record. The record is written
// before Stripe is called. A retry with the same key sends the same stored
// request; after success the stored response is returned without calling Stripe.
export async function runStripeOperation(env, { key, operation, userId = null, method, path, params }) {
  if (!key || key.length > 255) throw new Error('A valid Stripe idempotency key is required.');
  const body = params !== undefined ? form(params) : '';
  let row = await getStripeOperation(env, key);
  if (row && (row.status === 'stale' || isStalePendingOperation(row))) {
    const err = new Error('This Stripe operation is too old to retry safely.');
    err.code = 'idempotency_stale';
    err.operation = row.operation;
    throw err;
  }
  if (!row) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO stripe_operations
        (idempotency_key, user_id, operation, method, path, request_body, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)`
    ).bind(key, userId, operation, method, path, body, nowIso()).run();
    row = await getStripeOperation(env, key);
  }
  if (!row) throw new Error('Could not record the Stripe operation.');
  if (row.method !== method || row.path !== path) {
    const err = new Error('This idempotency key was already used with a different request.');
    err.code = 'idempotency_mismatch';
    throw err;
  }
  const stored = parseStoredResponse(row);
  if (stored !== null) return stored;
  if (String(row.request_body || '') !== body) {
    const err = new Error('This idempotency key was already used with a different request.');
    err.code = 'idempotency_mismatch';
    throw err;
  }
  const data = await stripeRequestRaw(env, row.method, row.path, {
    body: row.request_body || undefined,
    idempotencyKey: key,
  });
  await completeStripeOperation(env, key, data);
  return data;
}

async function recoverStripeCustomer(env, { email, userId, key }) {
  const params = new URLSearchParams({ email: String(email || ''), limit: '100' });
  const data = await stripeRequest(env, 'GET', `/customers?${params.toString()}`);
  const matches = (Array.isArray(data && data.data) ? data.data : []).filter((c) => c && c.metadata && c.metadata.user_id === userId);
  if (matches.length === 0) return null;
  if (matches.length > 1) {
    const err = new Error('More than one Stripe customer matches this account.');
    err.code = 'customer_lookup_ambiguous';
    throw err;
  }
  const customer = matches[0];
  await completeStripeOperation(env, key, { id: customer.id, object: 'customer' });
  return { id: customer.id, object: 'customer' };
}

export async function createCustomer(env, { email, name, userId }) {
  const key = `customer:${userId}`;
  const params = { email, name, 'metadata[user_id]': userId };
  const run = () => runStripeOperation(env, {
    key, operation: 'create-customer', userId, method: 'POST', path: '/customers', params,
  });
  try {
    return await run();
  } catch (err) {
    if (err.code !== 'idempotency_stale') throw err;
    // A customer may exist after a lost response. Look it up before retrying;
    // if none exists, the 24-hour Stripe cache has expired, so a fresh call is safe.
    const recovered = await recoverStripeCustomer(env, { email, userId, key });
    if (recovered) return recovered;
    await resetStaleStripeOperation(env, key);
    return await run();
  }
}

export function checkoutSessionParams({ customerId, priceId, userId, successUrl, cancelUrl }) {
  return {
    mode: 'subscription',
    customer: customerId,
    'line_items[0][price]': priceId,
    'line_items[0][quantity]': 1,
    client_reference_id: userId,
    'metadata[user_id]': userId,
    'subscription_data[metadata][user_id]': userId,
    success_url: successUrl,
    cancel_url: cancelUrl,
    allow_promotion_codes: 'false',
  };
}

export function createCheckoutSession(env, { customerId, priceId, userId, successUrl, cancelUrl, operationKey }) {
  const key = operationKey || newKey(`checkout:${userId}`);
  return runStripeOperation(env, {
    key,
    operation: 'create-checkout-session',
    userId,
    method: 'POST',
    path: '/checkout/sessions',
    params: checkoutSessionParams({ customerId, priceId, userId, successUrl, cancelUrl }),
  });
}

export function portalSessionParams({ customerId, returnUrl }) {
  return { customer: customerId, return_url: returnUrl };
}

export function createPortalSession(env, { customerId, returnUrl, userId, operationKey }) {
  const key = operationKey || newKey(`portal:${userId || customerId}`);
  return runStripeOperation(env, {
    key,
    operation: 'create-portal-session',
    userId: userId || null,
    method: 'POST',
    path: '/billing_portal/sessions',
    params: portalSessionParams({ customerId, returnUrl }),
  });
}

export function retrieveSubscription(env, subscriptionId) {
  return stripeRequest(env, 'GET', `/subscriptions/${encodeURIComponent(subscriptionId)}`);
}

export function retrieveCheckoutSession(env, sessionId) {
  return stripeRequest(env, 'GET', `/checkout/sessions/${encodeURIComponent(sessionId)}`);
}

export function retrieveCharge(env, chargeId) {
  return stripeRequest(env, 'GET', `/charges/${encodeURIComponent(chargeId)}`);
}

export function retrieveInvoice(env, invoiceId) {
  return stripeRequest(env, 'GET', `/invoices/${encodeURIComponent(invoiceId)}`);
}

// List open Checkout Sessions for a customer so a retry or account deletion can
// close them before a stale page is paid. This is cleanup of older/legacy
// sessions; each new session also has its own stored Stripe operation row.
export async function listOpenCheckoutSessions(env, customerId) {
  const sessions = [];
  let startingAfter = null;
  for (let page = 0; page < 10; page++) {
    const params = new URLSearchParams({ customer: customerId, status: 'open', limit: '100' });
    if (startingAfter) params.set('starting_after', startingAfter);
    const data = await stripeRequest(env, 'GET', `/checkout/sessions?${params.toString()}`);
    const rows = Array.isArray(data && data.data) ? data.data : [];
    sessions.push(...rows);
    if (!data || !data.has_more || rows.length === 0) break;
    startingAfter = rows[rows.length - 1].id;
  }
  return sessions;
}

async function runIdempotentWrite(env, args) {
  try {
    return await runStripeOperation(env, args);
  } catch (err) {
    if (err.code !== 'idempotency_stale') throw err;
    await resetStaleStripeOperation(env, args.key);
    return await runStripeOperation(env, args);
  }
}

export function expireCheckoutSession(env, sessionId) {
  return runIdempotentWrite(env, {
    key: `expire:${sessionId}`,
    operation: 'expire-checkout-session',
    method: 'POST',
    path: `/checkout/sessions/${encodeURIComponent(sessionId)}/expire`,
    params: undefined,
  });
}

// Expire every open Checkout Session for a customer. Returns the number expired.
export async function expireOpenCheckoutSessions(env, customerId) {
  if (!customerId) return 0;
  const sessions = await listOpenCheckoutSessions(env, customerId);
  let expired = 0;
  for (const session of sessions) {
    if (!session || !session.id) continue;
    await expireCheckoutSession(env, session.id);
    expired++;
  }
  return expired;
}

// Cancel a subscription immediately (no further invoices or renewals).
// A 404 / resource_missing means Stripe already has no live subscription, so
// the caller can treat it as already canceled. A retry uses the same key.
export async function cancelSubscription(env, subscriptionId) {
  const key = `cancel:${subscriptionId}`;
  try {
    return await runIdempotentWrite(env, {
      key,
      operation: 'cancel-subscription',
      method: 'DELETE',
      path: `/subscriptions/${encodeURIComponent(subscriptionId)}`,
      params: undefined,
    });
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      const result = { id: subscriptionId, object: 'subscription', status: 'canceled', alreadyGone: true };
      const row = await getStripeOperation(env, key);
      if (row) await completeStripeOperation(env, key, result);
      return result;
    }
    throw err;
  }
}

// Verify a Stripe-Signature header: `t=<unix seconds>,v1=<hex hmac>[,v1=...]`.
// The signed payload is `${t}.${rawBody}` with HMAC-SHA256 and the webhook secret.
export async function verifyStripeSignature(rawBody, signatureHeader, secret, toleranceSec = 300) {
  if (!signatureHeader || !secret) return false;
  let timestamp = null;
  const signatures = [];
  for (const part of String(signatureHeader).split(',')) {
    const p = part.trim();
    const i = p.indexOf('=');
    if (i === -1) continue;
    const key = p.slice(0, i).trim();
    const value = p.slice(i + 1).trim();
    if (key === 't') timestamp = value;
    else if (key === 'v1') signatures.push(value);
  }
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  const t = Number(timestamp);
  if (!Number.isFinite(t)) return false;
  const nowSec = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSec - t) > toleranceSec) return false;

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${timestamp}.${rawBody}`)));
  const expected = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');

  // Compare every v1 value in constant time (Stripe sends more than one during key rotation).
  let matched = false;
  for (const sig of signatures) {
    if (sig.length !== expected.length) continue;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
    if (diff === 0) matched = true;
  }
  return matched;
}
