# Stripe subscription setup (Phase 3)

The Worker has a complete Stripe subscription backend. It stays **closed by default**:
with no Stripe environment values, `/api/billing/config` returns
`{ "configured": false, "paymentsEnabled": false, "mode": "off" }`, checkout and the
billing portal return `503` with `code: "payments_disabled"`, and the Premium page shows
"Payments not open yet". Nothing simulates a payment.

Production currently has live Stripe secrets configured but live payments switched off
(`ALLOW_LIVE_PAYMENTS` and `PAYMENTS_ENABLED` unset). `/api/health` therefore reports
`paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"live-blocked"`. The
live catalog, webhook and portal were verified earlier; the live account has no test
customers or charges. Everything below is still the exact configuration required for
controlled test or live activation.

## What the backend does

| Route | Auth | Purpose |
|---|---|---|
| `GET /api/billing/config` | public | `{ configured, paymentsEnabled, mode, display }`. `mode` is `off`, `test`, `live-blocked` or `live`. |
| `GET /api/billing/status` | user | `{ plan, premium, configured, paymentsEnabled, mode, subscription, hasCustomer, canManage }`. |
| `POST /api/billing/checkout` | user | JSON `{ interval: "monthly" \| "yearly" }`. Creates or reuses the Stripe customer, creates a hosted Checkout Session, returns `{ url }`. Never grants Premium itself. |
| `POST /api/billing/portal` | user | Creates a Stripe customer portal session, returns `{ url }` (cancel, reactivate, update card). Works whenever Stripe is configured, even if new checkouts are closed. |
| `POST /api/billing/webhook` | Stripe signature | Raw-body webhook. Verifies `stripe-signature`, reads the current Stripe object, and applies the state change and the `stripe_events` marker in one D1 transaction with a compare-and-set. |
| `GET /api/health` | public | Adds `paymentsConfigured`, `paymentsEnabled`, `paymentsMode` (no key names or values). |

Webhook events handled:

- `checkout.session.completed` / `checkout.session.async_payment_succeeded` – reads the Checkout Session and Subscription fresh from Stripe. Grants Premium only when payment status is `paid` or `no_payment_required`, the session is in subscription mode, and the subscription price is one of the two configured prices. An unpaid session is logged as pending and grants nothing.
- `checkout.session.async_payment_failed` – logged only; grants nothing.
- `customer.subscription.created` / `updated` – reads the Subscription fresh and syncs status, interval, period end and `cancel_at_period_end`. An active subscription on an unknown price does not grant Premium.
- `customer.subscription.deleted` – reads the Subscription fresh (or falls back to `canceled` if Stripe returns 404), then sets status `canceled` and plan `free`.
- `invoice.payment_failed` – reads the Subscription fresh. A first failed payment stays `incomplete` and free; a renewal in `past_due` keeps Premium as a grace period until Stripe sends an end state (`unpaid`, `canceled`, `incomplete_expired`, `paused`).
- `invoice.paid` – reads the Subscription fresh and syncs it back to `active` / Premium.
- `charge.refunded` – reads the Charge and its Invoice fresh. A partial refund is logged only. A full refund acts only on the subscription linked through the charge's Invoice: it cancels that subscription and ends Premium if it is the current one. A charge with no linked subscription is logged and cancels nothing. If the cancel call fails, the webhook returns 500 so Stripe retries.
- `charge.dispute.created` – reads the Charge and its Invoice fresh. It acts only on the subscription linked through the charge's Invoice. A stale linked subscription is canceled without touching the current subscription. If there is no linked subscription, nothing is canceled. A dispute on the current subscription ends Premium and cancels it.
- `radar.early_fraud_warning.created` – reads the Charge fresh and records a sanitized `fraud_warning.received` audit row for review. It does not change access or cancel a subscription.

Stripe write reliability:

- Every Stripe write (customer, Checkout Session, portal session, session expiry, subscription cancel) uses an `Idempotency-Key` header and a row in `stripe_operations`. The request body is stored before the call; a retry sends the same key and body, and a completed response is returned without calling Stripe again. The request body is cleared when the operation completes.
- The browser sends an `Idempotency-Key` header for checkout and portal requests and reuses it after an error.
- **Stale operation guard:** Stripe keeps idempotency keys for 24 hours. A pending row older than 25 hours is treated as stale. Checkout and portal cleanup runs before a fresh attempt. A stale customer create lists Stripe customers by the saved email and `metadata.user_id` before retrying; if one exists, it is reused, and if none exists, a fresh call runs after the Stripe cache has expired. Cancel and expire writes retry safely with a fresh operation after the window.
- **Retention:** the scheduled cron marks pending operations older than 25 hours as `stale` and clears `request_body`. Completed rows are deleted after 30 days. Stale rows are deleted after 90 days. Account deletion removes that user's operation rows. This limits stored customer information (email and name can appear in the customer create request/response) to 30 days at most.
- Webhooks read the current Stripe object instead of trusting the event payload. State changes use a compare-and-set on `users.billing_state_version`; the event is marked processed in the same D1 batch only when the compare-and-set applies.
- Billing migrations: `0002_billing.sql`, `0004_billing_event_order.sql` and `0006_billing_reliability.sql` add the Stripe columns, ordered webhook metadata, compare-and-set fields and `stripe_operations`. Apply all migrations before deploying a Worker that needs them. The latest reminder migration is `0007_reminder_schedule.sql`.

Plan mapping:

| Stripe subscription status | `users.plan` |
|---|---|
| `active`, `trialing` | `premium` |
| `past_due` | keeps current plan (grace period) |
| `canceled`, `unpaid`, `incomplete_expired`, `paused`, `incomplete` | `free` |

`cancel_at_period_end = true` with status `active` keeps Premium until Stripe sends the final `deleted` / `canceled` update.

Display prices (also returned by `/api/billing/config`, matching the frontend):

- Monthly: **$7.99** per month (`amount: 799`, `usd`, interval `month`)
- Yearly: **$59** per year (`amount: 5900`, `usd`, interval `year`, notes "$4.92/month")

## Backend program entitlements

Free accounts can use all exercises, workouts and the two starter programs
`memory-foundations` and `focus-reset`. Enrolling in any other program needs
`plan = 'premium'`. `PUT /api/data` and `POST /api/data/import-local` reject a free
account that **adds** a premium program key with:

```
402 { "error": "That training program needs Premium.", "code": "premium_required" }
```

Premium programs already saved by an account that later returns to `free` are
grandfathered, so downgrades do not break progress saves. The plan comes only from
the database (`users.plan`), which users cannot change themselves; only Stripe webhooks
or an admin (`PATCH /api/admin/users/:id`) can change it.

## Required Stripe dashboard setup (test mode first)

1. Create a Stripe account or open an existing one, and switch the dashboard to **Test mode**.
2. **Product catalog → Add product**: name `WIASTRO Premium`.
   - Add recurring price **$7.99 USD / month**. Copy its price id (`price_...`).
   - Add recurring price **$59 USD / year**. Copy its price id (`price_...`).
   - The amounts must match the display prices above, because the page shows `$7.99` and `$59`.
3. **Developers → Webhooks → Add endpoint**:
   - Endpoint URL (dev): `https://wiastro-api.chasetomseth.workers.dev/api/billing/webhook`
   - Endpoint URL (production): `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`
   - Events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`.
   - Copy the signing secret (`whsec_...`). Each endpoint has its own secret.
4. **Settings → Billing → Customer portal**: activate the portal and allow customers to cancel subscriptions, update payment methods and view invoices. Set the cancellation behavior in Stripe (at period end is the common choice; the backend follows what Stripe sends). The portal return URL is set by the API to `${APP_URL}/account`.
5. **Test cards (test mode only)**: success `4242 4242 4242 4242`, any future expiry, any CVC and postcode; decline `4000 0000 0000 0002`; 3-D Secure `4000 0027 6000 3184`. For a failed-payment test, Stripe test clocks or the card `4000 0000 0000 0341` (attaches, then fails on renewal) work well.

## Environment values to set

Set secrets with Wrangler. Never write values into `wrangler.toml`, files, chat or logs.
The value is read from the environment variable so it is not echoed.

```sh
# Production Worker secrets (test-mode values first)
printf '%s' "$STRIPE_SECRET_KEY" | npx wrangler secret put STRIPE_SECRET_KEY -c worker/wrangler.toml --env production
printf '%s' "$STRIPE_WEBHOOK_SECRET" | npx wrangler secret put STRIPE_WEBHOOK_SECRET -c worker/wrangler.toml --env production
printf '%s' "$STRIPE_PRICE_MONTHLY" | npx wrangler secret put STRIPE_PRICE_MONTHLY -c worker/wrangler.toml --env production
printf '%s' "$STRIPE_PRICE_YEARLY" | npx wrangler secret put STRIPE_PRICE_YEARLY -c worker/wrangler.toml --env production
```

Non-secret flags are Worker variables. Set only the ones you need in `wrangler.toml`
(under `[env.production].vars`) or with `wrangler secret put` if you prefer:

| Name | Value | Meaning |
|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_...` first | Test mode works with a test key. A `sk_test_` key reports `mode: "test"`. |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` | Signing secret for that endpoint. |
| `STRIPE_PRICE_MONTHLY` | `price_...` | Monthly recurring price id. |
| `STRIPE_PRICE_YEARLY` | `price_...` | Yearly recurring price id. |
| `PAYMENTS_ENABLED` | `"true"` | Opens new checkouts. Leave unset/`false` to keep them closed even with keys present. |
| `ALLOW_LIVE_PAYMENTS` | `"true"` | Only after explicit approval. A `sk_live_` key without this stays `mode: "live-blocked"` and `configured: false`. |

Environment `APP_URL` must already be the site URL (`https://app.wiastro.com` in
production, `http://localhost:3000` in dev). It is used for the Checkout success/cancel
URLs and the portal return URL.

Apply applicable database migrations before deploying the updated Worker:

```sh
npm run db:migrate:dev:remote     # dev D1
npm run db:migrate:prod           # production D1
```

Then deploy the Worker as usual (`npm run api:deploy:dev` / `npm run api:deploy:prod`).

## How to check it

- `curl -s https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/config`
  - Before setup: `configured: false`, `paymentsEnabled: false`, `mode: "off"`.
  - After test keys with `PAYMENTS_ENABLED` unset: `configured: true`, `paymentsEnabled: false`, `mode: "test"`.
  - After `PAYMENTS_ENABLED=true`: `paymentsEnabled: true`, `mode: "test"`.
- `curl -s https://wiastro-api-prod.chasetomseth.workers.dev/api/health` – shows
  `paymentsConfigured`, `paymentsEnabled`, `paymentsMode`.
- In the app: Premium page → choose a plan → Stripe hosted checkout → test card →
  returns to `/premium/thank-you` → account plan becomes Premium after the webhook
  arrives. Then Account → Manage billing → cancel → plan returns to free when Stripe
  sends the cancellation.
- `wrangler tail wiastro-api-prod` shows sanitized billing log lines
  (`checkout-failed`, `portal-failed`, `webhook-failed`) without keys, emails or card data.
  `billing_events` in D1 holds event type, opaque user id and status only.

## Going live (only after explicit approval)

Preparation status (2 January 2027): production payments are **OFF** (`mode: "live-blocked"`, `paymentsConfigured: false`, `paymentsEnabled: false`). Live Stripe secrets, the live catalog, webhook and portal were verified earlier; live customer, subscription, session, charge and invoice counts remain 0. Required before activation:

1. **Live catalog:** product `WIASTRO Premium`, active **in live mode**, with two recurring prices in USD: **$7.99 per month** and **$59 per year**. The amounts must match the page display.
2. **Live API key:** live secret key (`sk_live_...`) or restricted live key (`rk_live_...`). Set as Worker secret `STRIPE_SECRET_KEY`.
3. **Live prices:** live price ids (`price_...`) go in Worker secrets `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY`.
4. **Live webhook endpoint:** `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`, **in live mode**, enabled for the eleven events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`. Copy its live signing secret (`whsec_...`) to Worker secret `STRIPE_WEBHOOK_SECRET`.
5. **Live customer portal:** activate and configure the live-mode customer portal (cancel at period end, update payment method, invoice history). The Worker creates portal sessions with the account default configuration and return URL `${APP_URL}/account`.
6. **Activation (separate written approval):** replace the four production secrets with the live values, add `ALLOW_LIVE_PAYMENTS = "true"` and `PAYMENTS_ENABLED = "true"` (vars or secrets), and redeploy. Without `ALLOW_LIVE_PAYMENTS=true`, a live key gives `mode: "live-blocked"` and checkout stays closed.
7. **After activation:** run a real low-value checkout and refund, check the portal, then confirm `/api/billing/config` shows `mode: "live"`, `paymentsEnabled: true`.

Until step 6, keep production payments OFF. Leave `ALLOW_LIVE_PAYMENTS` and `PAYMENTS_ENABLED` unset.

## Rolling back

- Close new payments immediately: unset `PAYMENTS_ENABLED` (or set it to `"false"`) and redeploy. Existing subscribers can still use the portal to cancel.
- Roll back the Worker: `npx wrangler rollback -c worker/wrangler.toml --env production` (pick the previous version).
- The migration only adds nullable columns, indexes and new tables, so an older Worker still works on the migrated database. Do not drop the billing columns while subscriptions exist.
- If webhooks fail, the user stays on their previous plan; fix the endpoint/secret and use **Resend** in the Stripe dashboard for the failed events (failed events are not marked processed, so retries are safe).
- Manual safety valve: an admin can set `plan` with `PATCH /api/admin/users/:id` (`{ "plan": "premium" }` or `"free"`). This does not cancel the Stripe subscription, so cancel it in Stripe too.

## Test-mode status

Real Stripe test-mode calls have been run on the production Worker (26–27 December 2026 and 1 January 2027), including the 20-row matrix, the declined-checkout fix, and a hosted Checkout form payment. See `docs/phase11-evidence/stripe-test-matrix.md` for the evidence. Payments are off again, and live mode has not been run.

An isolated test environment is preferred for any repeat run: deploy a separate test Worker with its own test D1 database and test webhook endpoint, using test-mode keys and prices. Do not replace production secrets for a test window. Production currently uses live-mode Stripe secrets, so a production test window would require explicit owner approval and a temporary secret swap.


## Account deletion with an active subscription (Phase 4)

`DELETE /api/account` now checks for a linked Stripe subscription first. If the subscription status is not `canceled` or `incomplete_expired`, the Worker sends `DELETE /v1/subscriptions/:id` to cancel it immediately. Only after Stripe confirms (or returns 404 / resource_missing) does the Worker remove the user and data.

If the cancel call fails or Stripe is not configured for an account that has a subscription, the Worker returns HTTP 502 with a clear message, keeps the account and data, and records a sanitized ops/billing event. Users can retry or contact support. Test coverage is in `worker/test/stripe.test.js` with mocked Stripe responses. A real test-mode check of this path still requires test keys.
