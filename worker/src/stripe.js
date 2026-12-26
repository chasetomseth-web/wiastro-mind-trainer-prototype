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

async function stripeRequest(env, method, path, params) {
  const opts = {
    method,
    headers: {
      Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      'Stripe-Version': '2024-06-20',
    },
  };
  if (params !== undefined) opts.body = form(params);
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

export function createCustomer(env, { email, name, userId }) {
  return stripeRequest(env, 'POST', '/customers', {
    email,
    name,
    'metadata[user_id]': userId,
  });
}

export function createCheckoutSession(env, { customerId, priceId, userId, successUrl, cancelUrl }) {
  return stripeRequest(env, 'POST', '/checkout/sessions', {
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
  });
}

export function createPortalSession(env, { customerId, returnUrl }) {
  return stripeRequest(env, 'POST', '/billing_portal/sessions', {
    customer: customerId,
    return_url: returnUrl,
  });
}

export function retrieveSubscription(env, subscriptionId) {
  return stripeRequest(env, 'GET', `/subscriptions/${encodeURIComponent(subscriptionId)}`);
}

// List open Checkout Sessions for a customer so a retry or account deletion can
// close them before a stale page is paid.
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

export function expireCheckoutSession(env, sessionId) {
  return stripeRequest(env, 'POST', `/checkout/sessions/${encodeURIComponent(sessionId)}/expire`);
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
// the caller can treat it as already canceled.
export async function cancelSubscription(env, subscriptionId) {
  try {
    return await stripeRequest(env, 'DELETE', `/subscriptions/${encodeURIComponent(subscriptionId)}`);
  } catch (err) {
    if (err.status === 404 || err.stripeCode === 'resource_missing') {
      return { id: subscriptionId, object: 'subscription', status: 'canceled', alreadyGone: true };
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
