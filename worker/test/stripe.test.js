import { env, SELF } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../src/index.js';
import { verifyStripeSignature, cleanupStripeOperations } from '../src/stripe.js';

const BASE = 'https://api.wiastro.com';
const WEBHOOK_SECRET = 'whsec_test_secret';
const TEST_KEYS = {
  STRIPE_SECRET_KEY: 'sk_test_123',
  STRIPE_WEBHOOK_SECRET: WEBHOOK_SECRET,
  STRIPE_PRICE_MONTHLY: 'price_month',
  STRIPE_PRICE_YEARLY: 'price_year',
};

beforeEach(async () => {
  await env.DB.batch([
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

afterEach(() => vi.unstubAllGlobals());

function baseEnv(extra = {}) {
  return {
    ...env,
    ENVIRONMENT: 'production',
    APP_URL: 'https://app.wiastro.com',
    APP_ORIGINS: 'https://app.wiastro.com',
    EMAIL_FROM: 'WIASTRO <support@wiastro.com>',
    ...extra,
  };
}

function testEnv(extra = {}) {
  return baseEnv({ ...TEST_KEYS, PAYMENTS_ENABLED: 'true', ...extra });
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

async function newUser(e, email, name = 'Billing Tester', password = 'Correct-Horse-1') {
  const res = await call(e, 'POST', '/api/auth/register', { body: { name, email, password } });
  expect(res.status).toBe(201);
  return { cookie: cookieFrom(res), user: res.data.user, password };
}

function jsonRes(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json' } });
}

function stripeSub(overrides = {}) {
  return {
    id: 'sub_test_1',
    object: 'subscription',
    customer: 'cus_test_1',
    status: 'active',
    current_period_end: 1800000000,
    cancel_at_period_end: false,
    metadata: {},
    items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] },
    ...overrides,
  };
}

function mockStripe({ failCheckout = false, subStatus = 'active', failCancel = false, cancelMissing = false, openSessions = [], failSessionList = false, failExpire = false, subscription = null, session = null, charge = null, invoice = null, failCheckoutTimes = 0, customers = [] } = {}) {
  const calls = [];
  const subscriptions = new Map();
  const sessions = new Map();
  const charges = new Map();
  const invoices = new Map();
  let customerList = [...customers];
  const defaultSub = stripeSub({ status: subStatus, ...(subscription || {}) });
  subscriptions.set(defaultSub.id, defaultSub);
  if (session) sessions.set(session.id, session);
  if (charge) charges.set(charge.id, charge);
  if (invoice) invoices.set(invoice.id, invoice);
  let checkoutFailuresLeft = failCheckoutTimes;

  const fn = vi.fn(async (url, opts = {}) => {
    const u = String(url);
    const method = opts.method || 'GET';
    const body = opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : {};
    calls.push({ url: u, method, body, headers: opts.headers || {} });
    if (!u.startsWith('https://api.stripe.com/v1')) return jsonRes({ error: { message: 'wrong url' } }, 404);
    if (u.includes('/customers?') && method === 'GET') return jsonRes({ object: 'list', data: customerList, has_more: false });
    if (u.endsWith('/customers') && method === 'POST') return jsonRes({ id: 'cus_test_1', object: 'customer' });
    if (u.includes('/checkout/sessions?') && method === 'GET') {
      if (failSessionList) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      const data = openSessions.map((s) => (typeof s === 'string' ? { id: s, object: 'checkout.session', status: 'open' } : s));
      return jsonRes({ object: 'list', data, has_more: false });
    }
    if (/\/checkout\/sessions\/[^/]+\/expire$/.test(u) && method === 'POST') {
      if (failExpire) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      const id = decodeURIComponent(u.split('/checkout/sessions/')[1].split('/expire')[0]);
      return jsonRes({ id, object: 'checkout.session', status: 'expired' });
    }
    if (/\/checkout\/sessions\/[^/?]+$/.test(u) && method === 'GET') {
      const id = decodeURIComponent(u.split('/checkout/sessions/')[1]);
      const found = sessions.get(id);
      if (!found) return jsonRes({ error: { message: 'No such checkout session', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      return jsonRes(found);
    }
    if (u.endsWith('/checkout/sessions') && method === 'POST') {
      if (failCheckout || checkoutFailuresLeft > 0) {
        if (checkoutFailuresLeft > 0) checkoutFailuresLeft--;
        return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      }
      return jsonRes({ id: 'cs_test_1', object: 'checkout.session', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    }
    if (u.endsWith('/billing_portal/sessions') && method === 'POST') {
      return jsonRes({ id: 'bps_1', object: 'billing_portal.session', url: 'https://billing.stripe.com/p/session/test' });
    }
    if (/\/subscriptions\/[^/]+$/.test(u) && method === 'DELETE') {
      if (failCancel) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      if (cancelMissing) return jsonRes({ error: { message: 'No such subscription', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      const id = decodeURIComponent(u.split('/subscriptions/')[1]);
      return jsonRes({ id, object: 'subscription', status: 'canceled' });
    }
    if (/\/subscriptions\/[^/]+$/.test(u) && method === 'GET') {
      const id = decodeURIComponent(u.split('/subscriptions/')[1]);
      const found = subscriptions.get(id);
      if (!found) return jsonRes({ error: { message: 'No such subscription', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      return jsonRes(found);
    }
    if (/\/charges\/[^/]+$/.test(u) && method === 'GET') {
      const id = decodeURIComponent(u.split('/charges/')[1]);
      const found = charges.get(id);
      if (!found) return jsonRes({ error: { message: 'No such charge', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      return jsonRes(found);
    }
    if (/\/invoices\/[^/]+$/.test(u) && method === 'GET') {
      const id = decodeURIComponent(u.split('/invoices/')[1]);
      const found = invoices.get(id);
      if (!found) return jsonRes({ error: { message: 'No such invoice', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      return jsonRes(found);
    }
    return jsonRes({ error: { message: 'unhandled ' + u } }, 404);
  });
  vi.stubGlobal('fetch', fn);
  const putSubscription = (obj) => {
    const merged = stripeSub({ ...(subscriptions.get(obj.id) || {}), ...obj });
    subscriptions.set(merged.id, merged);
    return merged;
  };
  const putSession = (obj) => {
    const merged = { id: 'cs_test_1', object: 'checkout.session', mode: 'subscription', payment_status: 'paid', customer: 'cus_test_1', subscription: 'sub_test_1', ...obj };
    sessions.set(merged.id, merged);
    return merged;
  };
  const putCharge = (obj) => { charges.set(obj.id, { id: 'ch_1', object: 'charge', ...obj }); return charges.get(obj.id); };
  const putInvoice = (obj) => { invoices.set(obj.id, { id: 'in_1', object: 'invoice', ...obj }); return invoices.get(obj.id); };
  const setCustomers = (list) => { customerList = [...list]; };
  return { fn, calls, putSubscription, putSession, putCharge, putInvoice, setCustomers };
}

async function signWebhook(raw, { secret = WEBHOOK_SECRET, t = Math.floor(Date.now() / 1000) } = {}) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(`${t}.${raw}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `t=${t},v1=${hex}`;
}

async function postWebhook(e, event, { badSig = false, oldSig = false, signature } = {}) {
  const raw = typeof event === 'string' ? event : JSON.stringify(event);
  let sig = signature;
  if (sig === undefined) {
    if (badSig) sig = 't=1,v1=deadbeef';
    else if (oldSig) sig = await signWebhook(raw, { t: Math.floor(Date.now() / 1000) - 3600 });
    else sig = await signWebhook(raw);
  }
  return call(e, 'POST', '/api/billing/webhook', { raw, headers: { 'Content-Type': 'application/json', 'stripe-signature': sig } });
}

async function postCheckout(e, stripe, user, { eventId = 'evt_checkout_1', type = 'checkout.session.completed', session = {} } = {}) {
  const id = session.id || 'cs_test_1';
  const full = stripe.putSession({
    id,
    customer: 'cus_test_1',
    subscription: 'sub_test_1',
    client_reference_id: user.id,
    metadata: { user_id: user.id },
    payment_status: 'paid',
    ...session,
  });
  return postWebhook(e, {
    id: eventId,
    type,
    data: { object: { id, object: 'checkout.session', customer: full.customer, subscription: full.subscription, client_reference_id: user.id, metadata: full.metadata } },
  });
}

describe('billing config, status and closed payments', () => {
  it('reports payments closed when Stripe env is missing and blocks checkout', async () => {
    const e = baseEnv();
    const cfg = await call(e, 'GET', '/api/billing/config');
    expect(cfg.status).toBe(200);
    expect(cfg.data).toMatchObject({ configured: false, paymentsEnabled: false, mode: 'off' });
    expect(cfg.data.display.monthly).toMatchObject({ price: '$7.99', amount: 799, currency: 'usd', interval: 'month' });
    expect(cfg.data.display.yearly).toMatchObject({ price: '$59', amount: 5900, currency: 'usd', interval: 'year' });

    const health = await call(e, 'GET', '/api/health');
    expect(health.data).toMatchObject({ ok: true, paymentsConfigured: false, paymentsEnabled: false, paymentsMode: 'off' });

    const { cookie } = await newUser(e, 'closed@example.com');
    const status = await call(e, 'GET', '/api/billing/status', { headers: { Cookie: cookie } });
    expect(status.data).toMatchObject({ plan: 'free', premium: false, configured: false, paymentsEnabled: false, mode: 'off', subscription: null, hasCustomer: false, canManage: false });
    expect((await call(e, 'GET', '/api/billing/status')).status).toBe(401);

    const checkout = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(checkout.status).toBe(503);
    expect(checkout.data).toMatchObject({ error: 'Card payments are not open yet.', code: 'payments_disabled' });

    const portal = await call(e, 'POST', '/api/billing/portal', { headers: { Cookie: cookie } });
    expect(portal.status).toBe(503);
    expect(portal.data.code).toBe('payments_disabled');
  });

  it('keeps new checkouts closed when Stripe test keys exist but PAYMENTS_ENABLED is not true', async () => {
    const e = testEnv({ PAYMENTS_ENABLED: undefined });
    const cfg = await call(e, 'GET', '/api/billing/config');
    expect(cfg.data).toMatchObject({ configured: true, paymentsEnabled: false, mode: 'test' });
    const { cookie } = await newUser(e, 'paused@example.com');
    const checkout = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(checkout.status).toBe(503);
    expect(checkout.data.code).toBe('payments_disabled');
  });

  it('blocks live keys unless ALLOW_LIVE_PAYMENTS is explicitly true', async () => {
    const blocked = testEnv({ STRIPE_SECRET_KEY: 'sk_live_123', ALLOW_LIVE_PAYMENTS: undefined });
    const cfg = await call(blocked, 'GET', '/api/billing/config');
    expect(cfg.data).toMatchObject({ configured: false, paymentsEnabled: false, mode: 'live-blocked' });
    const { cookie } = await newUser(blocked, 'liveblocked@example.com');
    const checkout = await call(blocked, 'POST', '/api/billing/checkout', { body: { interval: 'yearly' }, headers: { Cookie: cookie } });
    expect(checkout.status).toBe(503);
    expect(checkout.data.code).toBe('payments_disabled');

    const allowed = testEnv({ STRIPE_SECRET_KEY: 'sk_live_123', ALLOW_LIVE_PAYMENTS: 'true' });
    const cfg2 = await call(allowed, 'GET', '/api/billing/config');
    expect(cfg2.data).toMatchObject({ configured: true, paymentsEnabled: true, mode: 'live' });
  });

  it('accepts restricted test keys and blocks restricted live keys unless allowed', async () => {
    const testKey = testEnv({ STRIPE_SECRET_KEY: 'rk_test_123' });
    const cfg = await call(testKey, 'GET', '/api/billing/config');
    expect(cfg.data).toMatchObject({ configured: true, paymentsEnabled: true, mode: 'test' });

    const liveKey = testEnv({ STRIPE_SECRET_KEY: 'rk_live_123', ALLOW_LIVE_PAYMENTS: undefined });
    const cfg2 = await call(liveKey, 'GET', '/api/billing/config');
    expect(cfg2.data).toMatchObject({ configured: false, paymentsEnabled: false, mode: 'live-blocked' });
  });
});

describe('Stripe signature verification', () => {
  it('accepts a valid signature and rejects tampering, wrong secrets, old timestamps and bad headers', async () => {
    const raw = JSON.stringify({ id: 'evt_sig', type: 'ping' });
    const now = Math.floor(Date.now() / 1000);
    const good = await signWebhook(raw, { t: now });
    expect(await verifyStripeSignature(raw, good, WEBHOOK_SECRET)).toBe(true);
    expect(await verifyStripeSignature(raw + ' ', good, WEBHOOK_SECRET)).toBe(false);
    expect(await verifyStripeSignature(raw, good, 'whsec_other')).toBe(false);
    const old = await signWebhook(raw, { t: now - 1000 });
    expect(await verifyStripeSignature(raw, old, WEBHOOK_SECRET)).toBe(false);
    expect(await verifyStripeSignature(raw, `t=${now},v1=deadbeef`, WEBHOOK_SECRET)).toBe(false);
    expect(await verifyStripeSignature(raw, '', WEBHOOK_SECRET)).toBe(false);
    expect(await verifyStripeSignature(raw, `t=${now},v1=zzzz`, '')).toBe(false);
    // Key rotation: more than one v1 value, one of them valid.
    const multi = `${good},v1=${'0'.repeat(64)}`;
    expect(await verifyStripeSignature(raw, multi, WEBHOOK_SECRET)).toBe(true);
  });
});

describe('checkout and billing portal', () => {
  it('creates a Stripe customer and a monthly Checkout Session and returns the hosted URL', async () => {
    const e = testEnv();
    const { fn, calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'buyer@example.com', 'Buyer One');

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    expect(res.data.url).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    const customerCall = calls.find((c) => c.url.endsWith('/customers'));
    expect(customerCall.method).toBe('POST');
    expect(customerCall.body).toMatchObject({ email: 'buyer@example.com', name: 'Buyer One', 'metadata[user_id]': user.id });
    expect(customerCall.headers.Authorization).toBe('Bearer sk_test_123');

    const sessionCall = calls.find((c) => c.url.endsWith('/checkout/sessions'));
    expect(sessionCall.method).toBe('POST');
    expect(sessionCall.body).toMatchObject({
      mode: 'subscription',
      customer: 'cus_test_1',
      'line_items[0][price]': 'price_month',
      'line_items[0][quantity]': '1',
      client_reference_id: user.id,
      'metadata[user_id]': user.id,
      'subscription_data[metadata][user_id]': user.id,
      success_url: 'https://app.wiastro.com/premium/thank-you?session_id={CHECKOUT_SESSION_ID}',
      cancel_url: 'https://app.wiastro.com/premium',
      allow_promotion_codes: 'false',
    });
    const row = await env.DB.prepare('SELECT stripe_customer_id, plan FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ stripe_customer_id: 'cus_test_1', plan: 'free' });
    expect(fn).toHaveBeenCalled();
    // Checkout must not grant Premium by itself.
    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user.plan).toBe('free');
    expect(me.data.user.premium).toBe(false);
  });

  it('uses the yearly price, validates the interval and reuses the stored customer', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'yearly@example.com');
    await env.DB.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?').bind('cus_existing', user.id).run();
    const bad = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'weekly' }, headers: { Cookie: cookie } });
    expect(bad.status).toBe(400);
    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'yearly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.url.endsWith('/customers'))).toBe(false);
    const sessionCall = calls.find((c) => c.url.endsWith('/checkout/sessions'));
    expect(sessionCall.body.customer).toBe('cus_existing');
    expect(sessionCall.body['line_items[0][price]']).toBe('price_year');
  });

  it('returns a safe 502 when Stripe checkout fails, and refuses a second checkout for an active subscriber', async () => {
    const e = testEnv();
    mockStripe({ failCheckout: true });
    const errLog = vi.spyOn(console, 'error').mockImplementation(() => {});
    const a = await newUser(e, 'failpay@example.com');
    const failed = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: a.cookie } });
    expect(failed.status).toBe(502);
    expect(failed.data.error).toMatch(/Could not open the payment page/);
    expect(failed.data.url).toBeUndefined();
    errLog.mockRestore();

    mockStripe();
    const b = await newUser(e, 'active@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium', stripe_customer_id = 'cus_a', stripe_subscription_id = 'sub_a', subscription_status = 'active' WHERE id = ?").bind(b.user.id).run();
    const again = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'yearly' }, headers: { Cookie: b.cookie } });
    expect(again.status).toBe(409);
    expect(again.data.error).toMatch(/already have an active Premium subscription/);
  });

  it('keeps blocking a past-due Premium subscriber in grace from a second checkout', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'grace@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium', stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_grace', subscription_status = 'past_due' WHERE id = ?").bind(user.id).run();
    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(409);
    expect(calls.some((c) => c.url.includes('/checkout/sessions'))).toBe(false);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
  });

  it('lets a free user retry after a declined checkout by closing the old session and incomplete subscription', async () => {
    const e = testEnv();
    const stripe = mockStripe({ openSessions: ['cs_old_open'] });
    const { calls } = stripe;
    const { cookie, user } = await newUser(e, 'retry@example.com');
    await env.DB.prepare("UPDATE users SET stripe_customer_id = 'cus_test_1' WHERE id = ?").bind(user.id).run();
    stripe.putSubscription({ id: 'sub_incomplete', customer: 'cus_test_1', status: 'incomplete' });

    // A declined first payment: free plan, incomplete subscription, open Checkout Session still on Stripe.
    const failed = await postWebhook(e, { id: 'evt_retry_fail', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1', subscription: 'sub_incomplete' } } });
    expect(failed.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', stripe_subscription_id: 'sub_incomplete', subscription_status: 'incomplete' });

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    expect(res.data.url).toBe('https://checkout.stripe.com/c/pay/cs_test_1');
    const listIdx = calls.findIndex((c) => c.method === 'GET' && c.url.includes('/checkout/sessions?'));
    const expireIdx = calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions/cs_old_open/expire'));
    const deleteIdx = calls.findIndex((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_incomplete'));
    const createIdx = calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions'));
    expect(listIdx).toBeGreaterThanOrEqual(0);
    expect(calls[listIdx].url).toContain('customer=cus_test_1');
    expect(calls[listIdx].url).toContain('status=open');
    expect(expireIdx).toBeGreaterThan(listIdx);
    expect(deleteIdx).toBeGreaterThan(expireIdx);
    expect(createIdx).toBeGreaterThan(deleteIdx);
    // Only one new Checkout Session is created.
    expect(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions')).length).toBe(1);

    row = await env.DB.prepare('SELECT plan, stripe_customer_id, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', stripe_customer_id: 'cus_test_1', stripe_subscription_id: null, subscription_status: null });
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events ORDER BY id').all()).results;
    expect(events.some((x) => x.event_type === 'checkout.stale-subscription-cleared' && x.status === 'incomplete')).toBe(true);
    expect(events.some((x) => x.event_type === 'invoice.payment_failed' && x.status === 'incomplete')).toBe(true);
  });

  it('expires an abandoned open Checkout Session before creating a retry checkout', async () => {
    const e = testEnv();
    const { calls } = mockStripe({ openSessions: ['cs_abandoned'] });
    const { cookie, user } = await newUser(e, 'abandoned@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'free', stripe_customer_id = 'cus_abandoned' WHERE id = ?").bind(user.id).run();

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'yearly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const listIdx = calls.findIndex((c) => c.method === 'GET' && c.url.includes('/checkout/sessions?'));
    const expireIdx = calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions/cs_abandoned/expire'));
    const createIdx = calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions'));
    expect(listIdx).toBeGreaterThanOrEqual(0);
    expect(calls[listIdx].url).toContain('customer=cus_abandoned');
    expect(expireIdx).toBeGreaterThan(listIdx);
    expect(createIdx).toBeGreaterThan(expireIdx);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions')).length).toBe(1);
  });

  it('returns 502 and creates no new Checkout Session when old session cleanup fails', async () => {
    const e = testEnv();
    const { calls } = mockStripe({ openSessions: ['cs_stuck'], failExpire: true });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cookie, user } = await newUser(e, 'stuck@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'free', stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_incomplete', subscription_status = 'incomplete' WHERE id = ?").bind(user.id).run();

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    log.mockRestore();
    expect(res.status).toBe(502);
    expect(res.data.error).toMatch(/Could not open the payment page/);
    expect(res.data.url).toBeUndefined();
    expect(calls.filter((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions')).length).toBe(0);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    const row = await env.DB.prepare('SELECT stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ stripe_subscription_id: 'sub_incomplete', subscription_status: 'incomplete' });
  });

  it('opens the Stripe billing portal for a customer and rejects users without one', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const noCustomer = await newUser(e, 'nocustomer@example.com');
    const bad = await call(e, 'POST', '/api/billing/portal', { headers: { Cookie: noCustomer.cookie } });
    expect(bad.status).toBe(400);
    expect(bad.data.error).toMatch(/do not have a billing account/);

    await env.DB.prepare('UPDATE users SET stripe_customer_id = ? WHERE id = ?').bind('cus_portal', noCustomer.user.id).run();
    const ok = await call(e, 'POST', '/api/billing/portal', { headers: { Cookie: noCustomer.cookie } });
    expect(ok.status).toBe(200);
    expect(ok.data.url).toBe('https://billing.stripe.com/p/session/test');
    const portalCall = calls.find((c) => c.url.endsWith('/billing_portal/sessions'));
    expect(portalCall.body).toMatchObject({ customer: 'cus_portal', return_url: 'https://app.wiastro.com/account' });
  });
});

describe('Stripe webhook lifecycle', () => {
  it('rejects webhook calls when no signing secret is set or the signature is bad or stale', async () => {
    const e = baseEnv();
    const noSecret = await postWebhook(e, { id: 'evt_0', type: 'ping' });
    expect(noSecret.status).toBe(503);

    const configured = testEnv();
    const bad = await postWebhook(configured, { id: 'evt_bad', type: 'ping' }, { badSig: true });
    expect(bad.status).toBe(400);
    expect(bad.data.error).toMatch(/Invalid webhook signature/);
    const old = await postWebhook(configured, { id: 'evt_old', type: 'ping' }, { oldSig: true });
    expect(old.status).toBe(400);
    const stored = await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_events').first();
    expect(stored.n).toBe(0);
  });

  it('activates Premium after checkout.session.completed and treats a repeated event as a duplicate', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { fn } = stripe;
    const { cookie, user } = await newUser(e, 'subscriber@example.com');

    const first = await postCheckout(e, stripe, user);
    expect(first.status).toBe(200);
    expect(first.data).toMatchObject({ received: true });
    expect(first.data.duplicate).toBeUndefined();
    const row = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({
      plan: 'premium',
      stripe_customer_id: 'cus_test_1',
      stripe_subscription_id: 'sub_test_1',
      subscription_status: 'active',
      subscription_interval: 'monthly',
      cancel_at_period_end: 0,
    });
    expect(row.current_period_end).toBe(new Date(1800000000 * 1000).toISOString());

    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user).toMatchObject({ plan: 'premium', premium: true, subscriptionStatus: 'active', subscriptionInterval: 'monthly', cancelAtPeriodEnd: false });
    const status = await call(e, 'GET', '/api/billing/status', { headers: { Cookie: cookie } });
    expect(status.data).toMatchObject({
      plan: 'premium', premium: true, configured: true, paymentsEnabled: true, mode: 'test',
      hasCustomer: true, canManage: true,
      subscription: { status: 'active', interval: 'monthly', cancelAtPeriodEnd: false },
    });

    const callsBefore = fn.mock.calls.length;
    const second = await postCheckout(e, stripe, user);
    expect(second.status).toBe(200);
    expect(second.data).toMatchObject({ received: true, duplicate: true });
    expect(fn.mock.calls.length).toBe(callsBefore);
    const events = await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_events').first();
    expect(events.n).toBe(1);
  });

  it('handles customer.subscription.created without granting Premium for an incomplete subscription', async () => {
    const e = testEnv();
    const stripe = mockStripe({ subscription: { id: 'sub_test_1', status: 'incomplete', metadata: { user_id: '' } } });
    const { user } = await newUser(e, 'created@example.com');
    stripe.putSubscription({ id: 'sub_test_1', status: 'incomplete', customer: 'cus_test_1', metadata: { user_id: user.id } });

    const res = await postWebhook(e, {
      id: 'evt_sub_created',
      type: 'customer.subscription.created',
      data: { object: { id: 'sub_test_1' } },
    });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare('SELECT plan, stripe_customer_id, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', stripe_customer_id: 'cus_test_1', stripe_subscription_id: 'sub_test_1', subscription_status: 'incomplete' });
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'subscription.synced' && x.status === 'incomplete')).toBe(true);
  });

  it('handles past-due grace, failed payments, recovery and final cancellation', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { calls } = stripe;
    const { cookie, user } = await newUser(e, 'dunning@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);

    // Invoice payment fails: fresh Subscription says past_due; keep Premium as grace.
    stripe.putSubscription({ id: 'sub_test_1', status: 'past_due', cancel_at_period_end: false });
    const failed = await postWebhook(e, { id: 'evt_inv_fail_1', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1', subscription: 'sub_test_1' } } });
    expect(failed.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'past_due' });

    // Stripe updates the subscription with past_due and cancel_at_period_end.
    stripe.putSubscription({ id: 'sub_test_1', status: 'past_due', current_period_end: 1800000000, cancel_at_period_end: true });
    const updated = await postWebhook(e, {
      id: 'evt_sub_updated_1',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_test_1' } },
    });
    expect(updated.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status, cancel_at_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'past_due', cancel_at_period_end: 1 });

    // Invoice is paid and the fresh subscription is active again.
    stripe.putSubscription({ id: 'sub_test_1', status: 'active', current_period_end: 1800000000, cancel_at_period_end: false });
    const paid = await postWebhook(e, { id: 'evt_inv_paid_1', type: 'invoice.paid', data: { object: { customer: 'cus_test_1', subscription: 'sub_test_1' } } });
    expect(paid.status).toBe(200);
    expect(calls.some((c) => c.url.endsWith('/subscriptions/sub_test_1'))).toBe(true);
    row = await env.DB.prepare('SELECT plan, subscription_status, cancel_at_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', cancel_at_period_end: 0 });

    // Subscription is finally deleted: fresh object is canceled, back to free.
    stripe.putSubscription({ id: 'sub_test_1', status: 'canceled', current_period_end: 1800000000, cancel_at_period_end: false });
    const deleted = await postWebhook(e, {
      id: 'evt_sub_deleted_1',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_test_1' } },
    });
    expect(deleted.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled', stripe_subscription_id: 'sub_test_1' });
    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user).toMatchObject({ plan: 'free', premium: false, subscriptionStatus: 'canceled' });

    const logs = await env.DB.prepare('SELECT event_type, status FROM billing_events ORDER BY id').all();
    const types = logs.results.map((l) => l.event_type);
    expect(types).toContain('invoice.payment_failed');
    expect(types).toContain('webhook.customer.subscription.deleted');
    // No PII in the audit rows.
    const raw = JSON.stringify(logs.results);
    expect(raw).not.toContain('dunning@example.com');
    expect(raw).not.toContain('sk_test_123');
  });

  it('handles partial and full refunds, cancels the live subscription and ends Premium', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { calls } = stripe;
    const { user } = await newUser(e, 'refund@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);
    stripe.putInvoice({ id: 'in_refund', customer: 'cus_test_1', subscription: 'sub_test_1' });
    stripe.putCharge({ id: 'ch_1', customer: 'cus_test_1', invoice: 'in_refund', amount: 799, amount_refunded: 100, refunded: false });

    const partial = await postWebhook(e, { id: 'evt_refund_partial', type: 'charge.refunded', data: { object: { id: 'ch_1' } } });
    expect(partial.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });

    stripe.putCharge({ id: 'ch_1', customer: 'cus_test_1', invoice: 'in_refund', amount: 799, amount_refunded: 799, refunded: true });
    const full = await postWebhook(e, { id: 'evt_refund_full', type: 'charge.refunded', data: { object: { id: 'ch_1' } } });
    expect(full.status).toBe(200);
    expect(calls.some((c) => c.url.endsWith('/subscriptions/sub_test_1') && c.method === 'DELETE')).toBe(true);
    row = await env.DB.prepare('SELECT plan, subscription_status, cancel_at_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled', cancel_at_period_end: 0 });
    const types = (await env.DB.prepare('SELECT event_type FROM billing_events ORDER BY id').all()).results.map((r) => r.event_type);
    expect(types).toContain('refund.partial');
    expect(types).toContain('refund.completed');
    expect(JSON.stringify(types)).not.toContain('refund@example.com');

    // A repeated full-refund event is idempotent and makes no second Stripe call.
    const before = calls.length;
    const dup = await postWebhook(e, { id: 'evt_refund_full', type: 'charge.refunded', data: { object: { id: 'ch_1' } } });
    expect(dup.data).toMatchObject({ received: true, duplicate: true });
    expect(calls.length).toBe(before);
  });

  it('retries a full refund when canceling the subscription fails, then ends Premium on success', async () => {
    const e = testEnv();
    let stripe = mockStripe({ failCancel: true });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { user } = await newUser(e, 'refundretry@example.com');
    expect((await postCheckout(e, stripe, user, { eventId: 'evt_refund_retry_checkout' })).status).toBe(200);
    stripe.putInvoice({ id: 'in_refund_retry', customer: 'cus_test_1', subscription: 'sub_test_1' });
    stripe.putCharge({ id: 'ch_refund_retry', customer: 'cus_test_1', invoice: 'in_refund_retry', amount: 799, amount_refunded: 799, refunded: true });

    const event = { id: 'evt_refund_retry', type: 'charge.refunded', data: { object: { id: 'ch_refund_retry' } } };
    const failed = await postWebhook(e, event);
    log.mockRestore();
    expect(failed.status).toBe(500);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });
    expect(await env.DB.prepare('SELECT event_id FROM stripe_events WHERE event_id = ?').bind(event.id).first()).toBeNull();

    stripe = mockStripe();
    stripe.putInvoice({ id: 'in_refund_retry', customer: 'cus_test_1', subscription: 'sub_test_1' });
    stripe.putCharge({ id: 'ch_refund_retry', customer: 'cus_test_1', invoice: 'in_refund_retry', amount: 799, amount_refunded: 799, refunded: true });
    const retried = await postWebhook(e, event);
    expect(retried.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });
    expect(await env.DB.prepare('SELECT event_id FROM stripe_events WHERE event_id = ?').bind(event.id).first()).toEqual({ event_id: event.id });
  });

  it('ignores a late deletion or failed invoice for an old subscription after a newer one is active', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { user } = await newUser(e, 'staleold@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium', stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_new', subscription_status = 'active', subscription_interval = 'monthly' WHERE id = ?").bind(user.id).run();
    stripe.putSubscription({ id: 'sub_old', customer: 'cus_test_1', status: 'canceled' });

    const deleted = await postWebhook(e, {
      id: 'evt_old_sub_deleted',
      type: 'customer.subscription.deleted',
      created: 500,
      data: { object: { id: 'sub_old' } },
    });
    expect(deleted.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_new', subscription_status: 'active' });

    stripe.putSubscription({ id: 'sub_old', customer: 'cus_test_1', status: 'past_due' });
    const failed = await postWebhook(e, { id: 'evt_old_invoice_failed', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1', subscription: 'sub_old' } } });
    expect(failed.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_new', subscription_status: 'active' });
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events ORDER BY id').all()).results;
    expect(events.some((x) => x.event_type === 'subscription.stale-old' && x.status === 'past_due')).toBe(true);
    expect(events.some((x) => x.event_type === 'invoice.payment_failed' && x.status === 'stale-old-subscription')).toBe(true);
  });

  it('treats cancel_at_period_end updates as Premium until Stripe cancels, and ignores unknown users safely', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { user } = await newUser(e, 'periodend@example.com');
    await postCheckout(e, stripe, user);
    stripe.putSubscription({ id: 'sub_test_1', status: 'active', cancel_at_period_end: true, current_period_end: 1900000000 });
    await postWebhook(e, { id: 'evt_sub_updated_cancel', type: 'customer.subscription.updated', data: { object: { id: 'sub_test_1' } } });
    let row = await env.DB.prepare('SELECT plan, cancel_at_period_end, current_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row.plan).toBe('premium');
    expect(row.cancel_at_period_end).toBe(1);
    expect(row.current_period_end).toBe(new Date(1900000000 * 1000).toISOString());

    const unknown = await postWebhook(e, {
      id: 'evt_unknown_1',
      type: 'checkout.session.completed',
      data: { object: { id: 'cs_x', customer: 'cus_nobody', subscription: 'sub_nobody', client_reference_id: 'u_missing', metadata: {} } },
    });
    expect(unknown.status).toBe(200);
    expect(unknown.data.received).toBe(true);
    row = await env.DB.prepare('SELECT plan FROM users WHERE id = ?').bind(user.id).first();
    expect(row.plan).toBe('premium');
  });

  it('uses fresh Stripe state for out-of-order events and handles duplicates', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { user } = await newUser(e, 'ordering@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);

    // Stripe now reports the subscription as canceled. A newer deletion event arrives first.
    stripe.putSubscription({ id: 'sub_test_1', status: 'canceled', current_period_end: 1800000000, cancel_at_period_end: false });
    const deleted = await postWebhook(e, { id: 'evt_order_deleted', type: 'customer.subscription.deleted', created: 200, data: { object: { id: 'sub_test_1' } } });
    expect(deleted.status).toBe(200);
    expect(deleted.data.received).toBe(true);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });

    // Older active event arrives late. The fresh Stripe object is still canceled, so access stays off.
    const late = await postWebhook(e, { id: 'evt_order_updated_old', type: 'customer.subscription.updated', created: 100, data: { object: { id: 'sub_test_1', status: 'active' } } });
    expect(late.status).toBe(200);
    expect(late.data.received).toBe(true);
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });

    // Replaying the same event id is a duplicate and changes nothing.
    const replay = await postWebhook(e, { id: 'evt_order_updated_old', type: 'customer.subscription.updated', created: 100, data: { object: { id: 'sub_test_1', status: 'active' } } });
    expect(replay.data).toMatchObject({ received: true, duplicate: true });

    // Stripe reports the subscription active again; a later event restores Premium.
    stripe.putSubscription({ id: 'sub_test_1', status: 'active', current_period_end: 1800000000, cancel_at_period_end: false });
    const newer = await postWebhook(e, { id: 'evt_order_updated_new', type: 'customer.subscription.updated', created: 300, data: { object: { id: 'sub_test_1' } } });
    expect(newer.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });
  });

  it('keeps manual admin plan changes working alongside subscriptions', async () => {
    const e = testEnv();
    const admin = await newUser(e, 'admin-billing@example.com', 'Admin');
    await env.DB.prepare("UPDATE users SET role = 'admin' WHERE id = ?").bind(admin.user.id).run();
    const other = await newUser(e, 'granted@example.com');
    const up = await call(e, 'PATCH', '/api/admin/users/' + other.user.id, { body: { plan: 'premium' }, headers: { Cookie: admin.cookie } });
    expect(up.status).toBe(200);
    expect(up.data.user).toMatchObject({ plan: 'premium', premium: true });
    const status = await call(e, 'GET', '/api/billing/status', { headers: { Cookie: other.cookie } });
    expect(status.data).toMatchObject({ plan: 'premium', premium: true, subscription: null });
    const down = await call(e, 'PATCH', '/api/admin/users/' + other.user.id, { body: { plan: 'free' }, headers: { Cookie: admin.cookie } });
    expect(down.data.user).toMatchObject({ plan: 'free', premium: false });
  });
});

describe('Stripe reliability safeguards', () => {
  it('stores persistent idempotency keys and returns the stored checkout for a repeated request', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { cookie, user } = await newUser(e, 'idem@example.com');
    const headers = { Cookie: cookie, 'Idempotency-Key': 'checkout-retry-key-1' };

    const first = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers });
    expect(first.status).toBe(200);
    const customerCall = stripe.calls.find((c) => c.url.endsWith('/customers'));
    expect(customerCall.headers['Idempotency-Key']).toBe(`customer:${user.id}`);
    const checkoutKey = `checkout:${user.id}:checkout-retry-key-1`;
    const checkoutCalls = stripe.calls.filter((c) => c.url.endsWith('/checkout/sessions'));
    expect(checkoutCalls.length).toBe(1);
    expect(checkoutCalls[0].headers['Idempotency-Key']).toBe(checkoutKey);
    const ops = (await env.DB.prepare('SELECT idempotency_key, status, response_json FROM stripe_operations ORDER BY idempotency_key').all()).results;
    expect(ops).toEqual(expect.arrayContaining([
      expect.objectContaining({ idempotency_key: `customer:${user.id}`, status: 'completed' }),
      expect.objectContaining({ idempotency_key: checkoutKey, status: 'completed' }),
    ]));
    const stored = ops.find((o) => o.idempotency_key === checkoutKey);
    expect(JSON.parse(stored.response_json).url).toBe(first.data.url);

    const before = stripe.calls.length;
    const second = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers });
    expect(second.status).toBe(200);
    expect(second.data.url).toBe(first.data.url);
    expect(stripe.calls.length).toBe(before);
  });

  it('retries an interrupted checkout with the same key and the same stored request', async () => {
    const e = testEnv();
    const stripe = mockStripe({ failCheckoutTimes: 1 });
    const { cookie, user } = await newUser(e, 'interrupted@example.com');
    const headers = { Cookie: cookie, 'Idempotency-Key': 'interrupted-key-1' };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});

    const first = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers });
    log.mockRestore();
    expect(first.status).toBe(502);
    const opKey = `checkout:${user.id}:interrupted-key-1`;
    const pending = await env.DB.prepare('SELECT * FROM stripe_operations WHERE idempotency_key = ?').bind(opKey).first();
    expect(pending).toMatchObject({ status: 'pending', method: 'POST', path: '/checkout/sessions' });
    expect(pending.request_body).toContain('line_items%5B0%5D%5Bprice%5D=price_month');

    const second = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers });
    expect(second.status).toBe(200);
    const checkoutCalls = stripe.calls.filter((c) => c.url.endsWith('/checkout/sessions'));
    expect(checkoutCalls.length).toBe(2);
    expect(checkoutCalls[0].headers['Idempotency-Key']).toBe(opKey);
    expect(checkoutCalls[1].headers['Idempotency-Key']).toBe(opKey);
    expect(checkoutCalls[1].body).toEqual(checkoutCalls[0].body);
    expect(stripe.calls.filter((c) => c.url.endsWith('/customers')).length).toBe(1);
    const completed = await env.DB.prepare('SELECT * FROM stripe_operations WHERE idempotency_key = ?').bind(opKey).first();
    expect(completed.status).toBe('completed');
    expect(JSON.parse(completed.response_json).url).toBe(second.data.url);
  });

  it('does not grant Premium until an asynchronous payment is paid', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { cookie, user } = await newUser(e, 'asyncpay@example.com');

    const pending = await postCheckout(e, stripe, user, { eventId: 'evt_pending', session: { payment_status: 'unpaid' } });
    expect(pending.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: null });
    let types = (await env.DB.prepare('SELECT event_type FROM billing_events').all()).results.map((r) => r.event_type);
    expect(types).toContain('checkout.payment-pending');

    const paid = await postCheckout(e, stripe, user, { eventId: 'evt_async_ok', type: 'checkout.session.async_payment_succeeded', session: { payment_status: 'paid' } });
    expect(paid.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status, subscription_interval FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', subscription_interval: 'monthly' });
    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user.premium).toBe(true);
  });

  it('does not grant Premium when an asynchronous payment fails', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { cookie, user } = await newUser(e, 'asyncfail@example.com');

    const pending = await postCheckout(e, stripe, user, { eventId: 'evt_pending_fail', session: { payment_status: 'unpaid' } });
    expect(pending.status).toBe(200);
    const failed = await postCheckout(e, stripe, user, { eventId: 'evt_async_fail', type: 'checkout.session.async_payment_failed', session: { payment_status: 'unpaid' } });
    expect(failed.status).toBe(200);
    const row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: null });
    const me = await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } });
    expect(me.data.user.premium).toBe(false);
    const types = (await env.DB.prepare('SELECT event_type, status FROM billing_events').all()).results;
    expect(types.some((x) => x.event_type === 'checkout.async-payment-failed' && x.status === 'no-access')).toBe(true);
  });

  it('does not grant Premium for a subscription on an unknown price', async () => {
    const e = testEnv();
    const stripe = mockStripe({ subscription: { id: 'sub_badprice', items: { data: [{ price: { id: 'price_other', recurring: { interval: 'month' } } }] } } });
    const { user } = await newUser(e, 'badprice@example.com');

    const res = await postCheckout(e, stripe, user, { eventId: 'evt_badprice', session: { subscription: 'sub_badprice' } });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare('SELECT plan, subscription_status, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'active', stripe_subscription_id: 'sub_badprice' });
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'subscription.invalid-price' && x.status === 'price_other')).toBe(true);
  });

  it('cancels access on a dispute and records an early fraud warning for review', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { calls } = stripe;
    const { user } = await newUser(e, 'risk@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);
    stripe.putCharge({ id: 'ch_risk', customer: 'cus_test_1', invoice: 'in_risk', amount: 799, status: 'succeeded' });
    stripe.putInvoice({ id: 'in_risk', customer: 'cus_test_1', subscription: 'sub_test_1' });

    const warning = await postWebhook(e, { id: 'evt_efw', type: 'radar.early_fraud_warning.created', data: { object: { id: 'issfr_1', charge: 'ch_risk', fraud_type: 'fraudulent' } } });
    expect(warning.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });
    let events = (await env.DB.prepare('SELECT event_type, status FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'fraud_warning.received' && x.status === 'fraudulent')).toBe(true);

    const dispute = await postWebhook(e, { id: 'evt_dispute', type: 'charge.dispute.created', data: { object: { id: 'dp_1', charge: 'ch_risk', status: 'needs_response', reason: 'fraudulent' } } });
    expect(dispute.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_test_1'))).toBe(true);
    events = (await env.DB.prepare('SELECT event_type FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'dispute.access-ended')).toBe(true);
  });

  it('retries a compare-and-set conflict and marks the event processed only with the state change', async () => {
    const e = testEnv();
    const realDB = e.DB;
    const stripe = mockStripe();
    const { user } = await newUser(e, 'cas-retry@example.com');
    let batches = 0;
    const db = {
      prepare: (...args) => realDB.prepare(...args),
      batch: async (statements) => {
        batches++;
        if (batches === 1) {
          await realDB.prepare('UPDATE users SET billing_state_version = billing_state_version + 1, billing_state_event = ? WHERE id = ?').bind('other_event', user.id).run();
        }
        return realDB.batch(statements);
      },
    };
    const e2 = { ...e, DB: db };

    const res = await postCheckout(e2, stripe, user, { eventId: 'evt_cas_retry' });
    expect(res.status).toBe(200);
    expect(batches).toBe(2);
    const row = await env.DB.prepare('SELECT plan, subscription_status, billing_state_event FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', billing_state_event: 'evt_cas_retry' });
    const eventRow = await env.DB.prepare('SELECT event_id FROM stripe_events WHERE event_id = ?').bind('evt_cas_retry').first();
    expect(eventRow).toEqual({ event_id: 'evt_cas_retry' });
    const synced = await env.DB.prepare("SELECT COUNT(*) AS n FROM billing_events WHERE event_type = 'subscription.synced'").first();
    expect(synced.n).toBe(1);
  });

  it('rolls back webhook state and leaves the event unprocessed when compare-and-set keeps failing', async () => {
    const e = testEnv();
    const realDB = e.DB;
    const stripe = mockStripe();
    const { user } = await newUser(e, 'cas-fail@example.com');
    let batches = 0;
    const db = {
      prepare: (...args) => realDB.prepare(...args),
      batch: async (statements) => {
        batches++;
        await realDB.prepare('UPDATE users SET billing_state_version = billing_state_version + 1, billing_state_event = ? WHERE id = ?').bind(`other_${batches}`, user.id).run();
        return realDB.batch(statements);
      },
    };
    const e2 = { ...e, DB: db };
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await postCheckout(e2, stripe, user, { eventId: 'evt_cas_fail' });
    log.mockRestore();
    expect(res.status).toBe(500);
    expect(batches).toBe(3);
    let row = await env.DB.prepare('SELECT plan, subscription_status, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: null, stripe_subscription_id: null });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_events').first()).n).toBe(0);

    // Stripe retries the same event; with no conflict it applies once.
    const retry = await postCheckout(e, stripe, user, { eventId: 'evt_cas_fail' });
    expect(retry.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_events').first()).n).toBe(1);
  });

  it('does not cancel the current subscription when a dispute has no linked subscription', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { user } = await newUser(e, 'dispute-nolink@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);
    stripe.putCharge({ id: 'ch_nolink', customer: 'cus_test_1', amount: 799, status: 'succeeded' });

    const res = await postWebhook(e, { id: 'evt_dispute_nolink', type: 'charge.dispute.created', data: { object: { id: 'dp_nolink', charge: 'ch_nolink', status: 'needs_response' } } });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare('SELECT plan, subscription_status, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', stripe_subscription_id: 'sub_test_1' });
    expect(stripe.calls.some((c) => c.method === 'DELETE')).toBe(false);
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'dispute.created' && x.status === 'no-subscription')).toBe(true);
  });

  it('cancels only the subscription linked to a disputed charge, not the current subscription', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { calls } = stripe;
    const { user } = await newUser(e, 'dispute-old@example.com');
    expect((await postCheckout(e, stripe, user)).status).toBe(200);
    stripe.putSubscription({ id: 'sub_old', customer: 'cus_test_1', status: 'active' });
    stripe.putInvoice({ id: 'in_old', customer: 'cus_test_1', subscription: 'sub_old' });
    stripe.putCharge({ id: 'ch_old', customer: 'cus_test_1', invoice: 'in_old', amount: 799, status: 'succeeded' });

    const res = await postWebhook(e, { id: 'evt_dispute_old', type: 'charge.dispute.created', data: { object: { id: 'dp_old', charge: 'ch_old', status: 'needs_response' } } });
    expect(res.status).toBe(200);
    const row = await env.DB.prepare('SELECT plan, subscription_status, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', stripe_subscription_id: 'sub_test_1' });
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_old'))).toBe(true);
    expect(calls.some((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_test_1'))).toBe(false);
    const events = (await env.DB.prepare('SELECT event_type FROM billing_events').all()).results;
    expect(events.some((x) => x.event_type === 'dispute.old-subscription-canceled')).toBe(true);
  });

  it('does not reuse a stale pending checkout after the Stripe idempotency window', async () => {
    const e = testEnv();
    const stripe = mockStripe({ openSessions: ['cs_stale_old'] });
    const { cookie, user } = await newUser(e, 'stalecheckout@example.com');
    await env.DB.prepare("UPDATE users SET stripe_customer_id = 'cus_test_1' WHERE id = ?").bind(user.id).run();
    const opKey = `checkout:${user.id}:stale-key-1`;
    const oldCreated = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
    await env.DB.prepare(
      `INSERT INTO stripe_operations (idempotency_key, user_id, operation, method, path, request_body, status, created_at)
       VALUES (?, ?, 'create-checkout-session', 'POST', '/checkout/sessions', 'old=request', 'pending', ?)`
    ).bind(opKey, user.id, oldCreated).run();

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie, 'Idempotency-Key': 'stale-key-1' } });
    expect(res.status).toBe(200);
    const listIdx = stripe.calls.findIndex((c) => c.method === 'GET' && c.url.includes('/checkout/sessions?'));
    const expireIdx = stripe.calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions/cs_stale_old/expire'));
    const createIdx = stripe.calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions'));
    expect(listIdx).toBeGreaterThanOrEqual(0);
    expect(expireIdx).toBeGreaterThan(listIdx);
    expect(createIdx).toBeGreaterThan(expireIdx);
    const createCall = stripe.calls[createIdx];
    expect(createCall.headers['Idempotency-Key']).toBe(opKey);
    expect(createCall.body['line_items[0][price]']).toBe('price_month');
    const row = await env.DB.prepare('SELECT * FROM stripe_operations WHERE idempotency_key = ?').bind(opKey).first();
    expect(row.status).toBe('completed');
    expect(Date.parse(row.created_at)).toBeGreaterThan(Date.parse(oldCreated));
    expect(row.request_body).toBeNull();
  });

  it('recovers a Stripe customer after a stale pending create instead of creating a duplicate', async () => {
    const e = testEnv();
    const { cookie, user } = await newUser(e, 'recover@example.com');
    const stripe = mockStripe();
    stripe.setCustomers([{ id: 'cus_recovered', object: 'customer', email: 'recover@example.com', metadata: { user_id: user.id } }]);
    const key = `customer:${user.id}`;
    const oldCreated = new Date(Date.now() - 26 * 3600 * 1000).toISOString();
    await env.DB.prepare(
      `INSERT INTO stripe_operations (idempotency_key, user_id, operation, method, path, request_body, status, created_at)
       VALUES (?, ?, 'create-customer', 'POST', '/customers', 'email=old%40example.com', 'pending', ?)`
    ).bind(key, user.id, oldCreated).run();

    const res = await call(e, 'POST', '/api/billing/checkout', { body: { interval: 'monthly' }, headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    expect(stripe.calls.some((c) => c.method === 'GET' && c.url.includes('/customers?email=recover%40example.com'))).toBe(true);
    expect(stripe.calls.some((c) => c.method === 'POST' && c.url.endsWith('/customers'))).toBe(false);
    const row = await env.DB.prepare('SELECT stripe_customer_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row.stripe_customer_id).toBe('cus_recovered');
    const checkoutCall = stripe.calls.find((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions'));
    expect(checkoutCall.body.customer).toBe('cus_recovered');
    const op = await env.DB.prepare('SELECT * FROM stripe_operations WHERE idempotency_key = ?').bind(key).first();
    expect(op.status).toBe('completed');
    expect(op.request_body).toBeNull();
  });

  it('clears old pending customer data and deletes completed and stale Stripe operation rows', async () => {
    const e = testEnv();
    const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();
    const daysAgo = (d) => hoursAgo(d * 24);
    await env.DB.batch([
      env.DB.prepare(
        `INSERT INTO stripe_operations (idempotency_key, operation, method, path, request_body, status, created_at)
         VALUES ('stale-pending', 'create-customer', 'POST', '/customers', 'email=old%40example.com&name=Old', 'pending', ?)`
      ).bind(hoursAgo(26)),
      env.DB.prepare(
        `INSERT INTO stripe_operations (idempotency_key, operation, method, path, request_body, status, response_json, created_at, completed_at)
         VALUES ('old-completed', 'create-customer', 'POST', '/customers', NULL, 'completed', '{"email":"old@example.com"}', ?, ?)`
      ).bind(daysAgo(31), daysAgo(31)),
      env.DB.prepare(
        `INSERT INTO stripe_operations (idempotency_key, operation, method, path, request_body, status, created_at)
         VALUES ('old-stale', 'create-customer', 'POST', '/customers', NULL, 'stale', ?)`
      ).bind(daysAgo(91)),
      env.DB.prepare(
        `INSERT INTO stripe_operations (idempotency_key, operation, method, path, request_body, status, response_json, created_at, completed_at)
         VALUES ('recent-completed', 'create-checkout-session', 'POST', '/checkout/sessions', NULL, 'completed', '{"id":"cs_1"}', ?, ?)`
      ).bind(daysAgo(2), daysAgo(2)),
    ]);

    const result = await cleanupStripeOperations(e);
    expect(result).toEqual({ staleMarked: 1, completedDeleted: 1, staleDeleted: 1 });
    const rows = (await env.DB.prepare('SELECT idempotency_key, status, request_body, response_json FROM stripe_operations ORDER BY idempotency_key').all()).results;
    expect(rows).toEqual([
      { idempotency_key: 'recent-completed', status: 'completed', request_body: null, response_json: '{"id":"cs_1"}' },
      { idempotency_key: 'stale-pending', status: 'stale', request_body: null, response_json: null },
    ]);
  });
});

describe('backend program entitlements', () => {
  const save = (e, cookie, data, version) => call(e, 'PUT', '/api/data', { body: { data, version }, headers: { Cookie: cookie } });

  it('lets a free account save free programs and rejects newly added premium programs with 402', async () => {
    const e = baseEnv();
    const { cookie, user } = await newUser(e, 'freegate@example.com');
    const first = await save(e, cookie, { programs: { 'memory-foundations': { completedSessions: [] } } }, 0);
    expect(first.status).toBe(200);

    const blocked = await save(e, cookie, { programs: { 'memory-foundations': { completedSessions: [] }, 'clear-logic': { completedSessions: [] } } }, 1);
    expect(blocked.status).toBe(402);
    expect(blocked.data).toMatchObject({ error: 'That training program needs Premium.', code: 'premium_required' });
    const read = await call(e, 'GET', '/api/data', { headers: { Cookie: cookie } });
    expect(read.data.version).toBe(1);
    expect(read.data.data.programs['clear-logic']).toBeUndefined();

    // Focus Reset is also free.
    const second = await save(e, cookie, { programs: { 'memory-foundations': {}, 'focus-reset': {} } }, 1);
    expect(second.status).toBe(200);

    // Manual Premium grants access; a later downgrade keeps existing enrollments.
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE id = ?").bind(user.id).run();
    const upgraded = await save(e, cookie, { programs: { 'memory-foundations': {}, 'focus-reset': {}, 'clear-logic': {} } }, 2);
    expect(upgraded.status).toBe(200);
    await env.DB.prepare("UPDATE users SET plan = 'free' WHERE id = ?").bind(user.id).run();
    const grandfathered = await save(e, cookie, { programs: { 'memory-foundations': {}, 'focus-reset': {}, 'clear-logic': {} } }, 3);
    expect(grandfathered.status).toBe(200);
    const another = await save(e, cookie, { programs: { 'memory-foundations': {}, 'focus-reset': {}, 'clear-logic': {}, 'word-power': {} } }, 4);
    expect(another.status).toBe(402);
  });

  it('applies the same gate to local progress import and ignores non-object programs', async () => {
    const e = baseEnv();
    const a = await newUser(e, 'importgate@example.com');
    const blocked = await call(e, 'POST', '/api/data/import-local', { body: { data: { programs: { 'quick-thinking': {} } } }, headers: { Cookie: a.cookie } });
    expect(blocked.status).toBe(402);
    const ok = await call(e, 'POST', '/api/data/import-local', { body: { data: { programs: { 'memory-foundations': {} } } }, headers: { Cookie: a.cookie } });
    expect(ok.status).toBe(200);
    expect(ok.data.imported).toBe(true);

    const b = await newUser(e, 'arrayprograms@example.com');
    const weird = await save(e, b.cookie, { programs: ['not', 'a', 'map'], sessions: [] }, 0);
    expect(weird.status).toBe(200);
  });
});

describe('account deletion and active subscriptions', () => {
  const deleteMe = (e, cookie, password = 'Correct-Horse-1') => call(e, 'DELETE', '/api/account', { body: { password }, headers: { Cookie: cookie } });

  it('cancels an active subscription before deleting the account', async () => {
    const e = testEnv();
    const stripe = mockStripe();
    const { calls } = stripe;
    const { cookie, user } = await newUser(e, 'deleter@example.com');
    expect((await postCheckout(e, stripe, user, { eventId: 'evt_del_checkout' })).status).toBe(200);

    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    const del = calls.find((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_test_1'));
    expect(del).toBeTruthy();
    expect(calls.some((c) => c.url.includes('/subscriptions/') && c.method === 'DELETE')).toBe(true);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
    expect((await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } })).data.user).toBeNull();
  });

  it('keeps the account when Stripe cancels fail, and records a sanitized audit row', async () => {
    const e = testEnv();
    const stripe = mockStripe({ failCancel: true });
    const { calls } = stripe;
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cookie, user } = await newUser(e, 'kept@example.com');
    expect((await postCheckout(e, stripe, user, { eventId: 'evt_del_checkout' })).status).toBe(200);

    const res = await deleteMe(e, cookie);
    log.mockRestore();
    expect(res.status).toBe(502);
    expect(res.data.error).toMatch(/could not cancel your subscription/i);
    const row = await env.DB.prepare('SELECT id, plan, stripe_subscription_id FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ id: user.id, plan: 'premium', stripe_subscription_id: 'sub_test_1' });
    expect(calls.some((c) => c.method === 'DELETE')).toBe(true);
    const events = await env.DB.prepare('SELECT event_type, status FROM billing_events').all();
    expect(events.results.some((x) => x.event_type === 'account.delete.cancel-failed')).toBe(true);
    expect(JSON.stringify(events.results)).not.toContain('kept@example.com');
    // The user can still sign in and try again.
    expect((await call(e, 'GET', '/api/auth/me', { headers: { Cookie: cookie } })).data.user.id).toBe(user.id);
  });

  it('deletes an account with an incomplete checkout after expiring open sessions and canceling the subscription', async () => {
    const e = testEnv();
    const { calls } = mockStripe({ openSessions: ['cs_open_delete'] });
    const { cookie, user } = await newUser(e, 'incomplete-delete@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'free', stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_incomplete', subscription_status = 'incomplete' WHERE id = ?").bind(user.id).run();

    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect(res.data.ok).toBe(true);
    const listIdx = calls.findIndex((c) => c.method === 'GET' && c.url.includes('/checkout/sessions?'));
    const expireIdx = calls.findIndex((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions/cs_open_delete/expire'));
    const deleteIdx = calls.findIndex((c) => c.method === 'DELETE' && c.url.endsWith('/subscriptions/sub_incomplete'));
    expect(listIdx).toBeGreaterThanOrEqual(0);
    expect(expireIdx).toBeGreaterThan(listIdx);
    expect(deleteIdx).toBeGreaterThan(expireIdx);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events ORDER BY id').all()).results;
    expect(events.some((x) => x.event_type === 'account.delete.subscription-canceled' && x.status === 'incomplete')).toBe(true);
  });

  it('expires an abandoned checkout session when deleting an account with no subscription', async () => {
    const e = testEnv();
    const { calls } = mockStripe({ openSessions: ['cs_abandoned_del'] });
    const { cookie, user } = await newUser(e, 'abandoned-delete@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'free', stripe_customer_id = 'cus_test_1' WHERE id = ?").bind(user.id).run();

    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.method === 'POST' && c.url.endsWith('/checkout/sessions/cs_abandoned_del/expire'))).toBe(true);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
  });

  it('still deletes an account with no subscription when abandoned-session cleanup fails', async () => {
    const e = testEnv();
    const { calls } = mockStripe({ openSessions: ['cs_bad_del'], failExpire: true });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cookie, user } = await newUser(e, 'cleanupfail-delete@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'free', stripe_customer_id = 'cus_test_1' WHERE id = ?").bind(user.id).run();

    const res = await deleteMe(e, cookie);
    log.mockRestore();
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
  });

  it('does not call Stripe when the subscription is already canceled', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'canceled@example.com');
    await env.DB.prepare("UPDATE users SET stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_old', subscription_status = 'canceled' WHERE id = ?").bind(user.id).run();
    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
  });

  it('treats a missing Stripe subscription (404) as already canceled and deletes', async () => {
    const e = testEnv();
    const stripe = mockStripe({ cancelMissing: true });
    const { cookie, user } = await newUser(e, 'gone@example.com');
    expect((await postCheckout(e, stripe, user, { eventId: 'evt_del_checkout' })).status).toBe(200);
    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
  });

  it('blocks deletion rather than leaving an active subscription when Stripe is not configured', async () => {
    const e = baseEnv();
    const { cookie, user } = await newUser(e, 'nosk@example.com');
    await env.DB.prepare("UPDATE users SET stripe_subscription_id = 'sub_live_x', subscription_status = 'active', plan = 'premium' WHERE id = ?").bind(user.id).run();
    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(502);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(1);
  });

  it('still deletes an account with no subscription', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie } = await newUser(e, 'plain@example.com');
    const res = await deleteMe(e, cookie);
    expect(res.status).toBe(200);
    expect(calls.filter((c) => c.method === 'DELETE').length).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS n FROM users').first()).n).toBe(0);
  });
});
