import { env, SELF } from 'cloudflare:test';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleRequest } from '../src/index.js';
import { verifyStripeSignature } from '../src/stripe.js';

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

function mockStripe({ failCheckout = false, subStatus = 'active', failCancel = false, cancelMissing = false, openSessions = [], failSessionList = false, failExpire = false } = {}) {
  const calls = [];
  const fn = vi.fn(async (url, opts = {}) => {
    const u = String(url);
    const body = opts.body ? Object.fromEntries(new URLSearchParams(opts.body)) : {};
    calls.push({ url: u, method: opts.method || 'GET', body, headers: opts.headers || {} });
    if (!u.startsWith('https://api.stripe.com/v1')) return jsonRes({ error: { message: 'wrong url' } }, 404);
    if (u.endsWith('/customers') && opts.method === 'POST') return jsonRes({ id: 'cus_test_1', object: 'customer' });
    if (u.includes('/checkout/sessions?') && (opts.method || 'GET') === 'GET') {
      if (failSessionList) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      const data = openSessions.map((s) => (typeof s === 'string' ? { id: s, object: 'checkout.session', status: 'open' } : s));
      return jsonRes({ object: 'list', data, has_more: false });
    }
    if (/\/checkout\/sessions\/[^/]+\/expire$/.test(u) && opts.method === 'POST') {
      if (failExpire) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      const id = decodeURIComponent(u.split('/checkout/sessions/')[1].split('/expire')[0]);
      return jsonRes({ id, object: 'checkout.session', status: 'expired' });
    }
    if (u.endsWith('/checkout/sessions') && opts.method === 'POST') {
      if (failCheckout) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      return jsonRes({ id: 'cs_test_1', object: 'checkout.session', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    }
    if (u.endsWith('/billing_portal/sessions') && opts.method === 'POST') {
      return jsonRes({ id: 'bps_1', object: 'billing_portal.session', url: 'https://billing.stripe.com/p/session/test' });
    }
    if (u.includes('/subscriptions/') && opts.method === 'DELETE') {
      if (failCancel) return jsonRes({ error: { message: 'Stripe is down', type: 'api_error' } }, 500);
      if (cancelMissing) return jsonRes({ error: { message: 'No such subscription', type: 'invalid_request_error', code: 'resource_missing' } }, 404);
      const id = decodeURIComponent(u.split('/subscriptions/')[1]);
      return jsonRes({ id, object: 'subscription', status: 'canceled' });
    }
    if (u.includes('/subscriptions/') && opts.method === 'GET') {
      const id = decodeURIComponent(u.split('/subscriptions/')[1]);
      return jsonRes({
        id,
        object: 'subscription',
        customer: 'cus_test_1',
        status: subStatus,
        current_period_end: 1800000000,
        cancel_at_period_end: false,
        metadata: { user_id: 'ignored-hint' },
        items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] },
      });
    }
    return jsonRes({ error: { message: 'unhandled ' + u } }, 404);
  });
  vi.stubGlobal('fetch', fn);
  return { fn, calls };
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
    const { calls } = mockStripe({ openSessions: ['cs_old_open'] });
    const { cookie, user } = await newUser(e, 'retry@example.com');
    await env.DB.prepare("UPDATE users SET stripe_customer_id = 'cus_test_1' WHERE id = ?").bind(user.id).run();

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
  const checkoutEvent = (user, id = 'evt_checkout_1') => ({
    id,
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_test_1', object: 'checkout.session', customer: 'cus_test_1', subscription: 'sub_test_1', client_reference_id: user.id, metadata: { user_id: user.id } } },
  });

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
    const { fn } = mockStripe();
    const { cookie, user } = await newUser(e, 'subscriber@example.com');
    const event = checkoutEvent(user);

    const first = await postWebhook(e, event);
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
    const second = await postWebhook(e, event);
    expect(second.status).toBe(200);
    expect(second.data).toMatchObject({ received: true, duplicate: true });
    expect(fn.mock.calls.length).toBe(callsBefore);
    const events = await env.DB.prepare('SELECT COUNT(*) AS n FROM stripe_events').first();
    expect(events.n).toBe(1);
  });

  it('handles past-due grace, failed payments, recovery and final cancellation', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'dunning@example.com');
    expect((await postWebhook(e, checkoutEvent(user))).status).toBe(200);

    // Invoice payment fails: keep Premium as grace, mark past_due.
    const failed = await postWebhook(e, { id: 'evt_inv_fail_1', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1', subscription: 'sub_test_1' } } });
    expect(failed.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'past_due' });

    // Stripe updates the subscription with past_due and cancel_at_period_end.
    const updated = await postWebhook(e, {
      id: 'evt_sub_updated_1',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_test_1', customer: 'cus_test_1', status: 'past_due', current_period_end: 1800000000, cancel_at_period_end: true, metadata: { user_id: user.id }, items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] } } },
    });
    expect(updated.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, subscription_status, cancel_at_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'past_due', cancel_at_period_end: 1 });

    // Invoice is paid and the subscription is active again.
    const paid = await postWebhook(e, { id: 'evt_inv_paid_1', type: 'invoice.paid', data: { object: { customer: 'cus_test_1', subscription: 'sub_test_1' } } });
    expect(paid.status).toBe(200);
    expect(calls.some((c) => c.url.endsWith('/subscriptions/sub_test_1'))).toBe(true);
    row = await env.DB.prepare('SELECT plan, subscription_status, cancel_at_period_end FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active', cancel_at_period_end: 0 });

    // Subscription is finally deleted: back to free.
    const deleted = await postWebhook(e, {
      id: 'evt_sub_deleted_1',
      type: 'customer.subscription.deleted',
      data: { object: { id: 'sub_test_1', customer: 'cus_test_1', status: 'canceled', current_period_end: 1800000000, cancel_at_period_end: false } },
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
    const { calls } = mockStripe();
    const { user } = await newUser(e, 'refund@example.com');
    expect((await postWebhook(e, checkoutEvent(user))).status).toBe(200);

    const partial = await postWebhook(e, { id: 'evt_refund_partial', type: 'charge.refunded', data: { object: { id: 'ch_1', customer: 'cus_test_1', amount: 799, amount_refunded: 100, refunded: false } } });
    expect(partial.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });

    const full = await postWebhook(e, { id: 'evt_refund_full', type: 'charge.refunded', data: { object: { id: 'ch_1', customer: 'cus_test_1', amount: 799, amount_refunded: 799, refunded: true } } });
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
    const dup = await postWebhook(e, { id: 'evt_refund_full', type: 'charge.refunded', data: { object: { id: 'ch_1', customer: 'cus_test_1', amount: 799, amount_refunded: 799, refunded: true } } });
    expect(dup.data).toMatchObject({ received: true, duplicate: true });
    expect(calls.length).toBe(before);
  });

  it('ignores a late deletion or failed invoice for an old subscription after a newer one is active', async () => {
    const e = testEnv();
    mockStripe();
    const { user } = await newUser(e, 'staleold@example.com');
    await env.DB.prepare("UPDATE users SET plan = 'premium', stripe_customer_id = 'cus_test_1', stripe_subscription_id = 'sub_new', subscription_status = 'active', subscription_interval = 'monthly' WHERE id = ?").bind(user.id).run();

    const deleted = await postWebhook(e, {
      id: 'evt_old_sub_deleted',
      type: 'customer.subscription.deleted',
      created: 500,
      data: { object: { id: 'sub_old', customer: 'cus_test_1', status: 'canceled', current_period_end: 1800000000, cancel_at_period_end: false, metadata: { user_id: user.id }, items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] } } },
    });
    expect(deleted.status).toBe(200);
    let row = await env.DB.prepare('SELECT plan, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_new', subscription_status: 'active' });

    const failed = await postWebhook(e, { id: 'evt_old_invoice_failed', type: 'invoice.payment_failed', data: { object: { customer: 'cus_test_1', subscription: 'sub_old' } } });
    expect(failed.status).toBe(200);
    row = await env.DB.prepare('SELECT plan, stripe_subscription_id, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', stripe_subscription_id: 'sub_new', subscription_status: 'active' });
    const events = (await env.DB.prepare('SELECT event_type, status FROM billing_events ORDER BY id').all()).results;
    expect(events.some((x) => x.event_type === 'subscription.stale-old' && x.status === 'canceled')).toBe(true);
    expect(events.some((x) => x.event_type === 'invoice.payment_failed' && x.status === 'stale-old-subscription')).toBe(true);
  });

  it('treats cancel_at_period_end updates as Premium until Stripe cancels, and ignores unknown users safely', async () => {
    const e = testEnv();
    mockStripe();
    const { user } = await newUser(e, 'periodend@example.com');
    await postWebhook(e, checkoutEvent(user));
    await postWebhook(e, {
      id: 'evt_sub_updated_cancel',
      type: 'customer.subscription.updated',
      data: { object: { id: 'sub_test_1', customer: 'cus_test_1', status: 'active', current_period_end: 1900000000, cancel_at_period_end: true, metadata: { user_id: user.id }, items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] } } },
    });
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

  it('ignores a late, older subscription update after a newer deletion, and applies newer events again', async () => {
    const e = testEnv();
    mockStripe();
    const { user } = await newUser(e, 'ordering@example.com');
    const base = { id: 'sub_test_1', customer: 'cus_test_1', metadata: { user_id: user.id }, items: { data: [{ price: { id: 'price_month', recurring: { interval: 'month' } } }] } };
    // Newer event first: subscription deleted at created=200.
    const deleted = await postWebhook(e, { id: 'evt_order_deleted', type: 'customer.subscription.deleted', created: 200, data: { object: { ...base, status: 'canceled', current_period_end: 1800000000, cancel_at_period_end: false } } });
    expect(deleted.status).toBe(200);
    expect(deleted.data.stale).toBeUndefined();
    let row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });

    // Older event arrives late: active subscription update at created=100. It must not reactivate.
    const stale = await postWebhook(e, { id: 'evt_order_updated_old', type: 'customer.subscription.updated', created: 100, data: { object: { ...base, status: 'active', current_period_end: 1800000000, cancel_at_period_end: false } } });
    expect(stale.status).toBe(200);
    expect(stale.data).toMatchObject({ received: true, stale: true });
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'free', subscription_status: 'canceled' });

    // Replaying the stale event is reported as a duplicate and changes nothing.
    const replay = await postWebhook(e, { id: 'evt_order_updated_old', type: 'customer.subscription.updated', created: 100, data: { object: { ...base, status: 'active' } } });
    expect(replay.data).toMatchObject({ received: true, duplicate: true });
    row = await env.DB.prepare('SELECT plan FROM users WHERE id = ?').bind(user.id).first();
    expect(row.plan).toBe('free');

    // A genuinely newer event (created=300) reactivates Premium.
    const newer = await postWebhook(e, { id: 'evt_order_updated_new', type: 'customer.subscription.updated', created: 300, data: { object: { ...base, status: 'active', current_period_end: 1800000000, cancel_at_period_end: false } } });
    expect(newer.status).toBe(200);
    expect(newer.data.stale).toBeUndefined();
    row = await env.DB.prepare('SELECT plan, subscription_status FROM users WHERE id = ?').bind(user.id).first();
    expect(row).toMatchObject({ plan: 'premium', subscription_status: 'active' });

    const staleLog = await env.DB.prepare("SELECT COUNT(*) AS n FROM billing_events WHERE event_type = 'webhook.stale'").first();
    expect(staleLog.n).toBe(1);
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
  const checkoutEvent = (user, id = 'evt_del_checkout') => ({
    id,
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_test_1', object: 'checkout.session', customer: 'cus_test_1', subscription: 'sub_test_1', client_reference_id: user.id, metadata: { user_id: user.id } } },
  });

  const deleteMe = (e, cookie, password = 'Correct-Horse-1') => call(e, 'DELETE', '/api/account', { body: { password }, headers: { Cookie: cookie } });

  it('cancels an active subscription before deleting the account', async () => {
    const e = testEnv();
    const { calls } = mockStripe();
    const { cookie, user } = await newUser(e, 'deleter@example.com');
    expect((await postWebhook(e, checkoutEvent(user))).status).toBe(200);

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
    const { calls } = mockStripe({ failCancel: true });
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { cookie, user } = await newUser(e, 'kept@example.com');
    expect((await postWebhook(e, checkoutEvent(user))).status).toBe(200);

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
    mockStripe({ cancelMissing: true });
    const { cookie, user } = await newUser(e, 'gone@example.com');
    expect((await postWebhook(e, checkoutEvent(user))).status).toBe(200);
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
