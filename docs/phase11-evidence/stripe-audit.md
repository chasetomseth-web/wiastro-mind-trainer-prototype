# Phase 11 — Stripe payment code audit (before test-mode setup)

Date: 26 December 2026
Scope: read-only review of the existing payment implementation. No code changes.

## What exists in code (done and covered by mocked tests)

| Area | Location | Status |
|---|---|---|
| Stripe REST helpers (no SDK) | `worker/src/stripe.js` | Done: customers, Checkout Sessions, portal sessions, subscription retrieve, immediate cancel, webhook signature verify |
| Mode control | `stripeMode`, `stripeConfigured`, `paymentsEnabled` in `worker/src/stripe.js` | Done: key alone is not enough; `sk_test_` or restricted `rk_test_` gives `test`; `sk_live_` or `rk_live_` without `ALLOW_LIVE_PAYMENTS=true` gives `live-blocked`; new checkouts also need `PAYMENTS_ENABLED=true` |
| Checkout | `POST /api/billing/checkout` in `worker/src/index.js` | Done: monthly $7.99 / yearly $59, customer create/reuse, blocks second checkout for active subscribers, returns hosted Checkout URL |
| Billing portal | `POST /api/billing/portal` | Done: needs only configured Stripe (works with new checkouts closed), returns portal URL with return to `/account` |
| Webhook | `POST /api/billing/webhook` | Done: signature verify, idempotency (`stripe_events`), stale/out-of-order rejection, 7 events |
| Events handled | `applyStripeEvent` | `checkout.session.completed`, `customer.subscription.created/updated/deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded` |
| Plan mapping | `syncSubscription`, `planForStatus` | `active`/`trialing` = Premium; `past_due` keeps current plan (grace); `canceled`/`unpaid`/`incomplete_expired`/`paused`/`incomplete` = Free; cancel at period end keeps Premium until Stripe ends it |
| Refunds | `handleChargeRefunded` | Partial = log only and keep access; full = set Free, cancel subscription, retryable if cancel fails |
| Account deletion | `deleteAccount` | Cancels active subscription first; Stripe failure blocks deletion with 502 and audit row |
| Entitlements | `assertProgramEntitlement`, `premiumInsights` | Server-side gates: 402 for premium programs, 403 for advanced analytics |
| Frontend | `src/extraPages.jsx` (`/premium`, `/premium/thank-you`), `src/pages.jsx` (`/account`) | Done: plan cards, checkout redirect, thank-you polling, "Manage billing", past-due warning; shows "Payments not open yet" when closed |
| Health config | `GET /api/health`, `GET /api/billing/config` | Done: `paymentsConfigured`, `paymentsEnabled`, `paymentsMode` |

Automated coverage today: mocked Stripe API tests in `worker/test/stripe.test.js` (part of the API test suite). Nothing has called real Stripe yet.

## What is missing (external configuration only)

| # | Item | Who | Notes |
|---|---|---|---|
| 1 | Stripe account in **Test mode** | Owner | Free; no real charges possible |
| 2 | Product `WIASTRO Premium` with two recurring prices: $7.99 USD / month, $59.00 USD / year | Owner | Price ids (`price_...`) go to `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY` |
| 3 | Test-mode webhook endpoint `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook` with 7 events | Owner | Signing secret (`whsec_...`) goes to `STRIPE_WEBHOOK_SECRET` |
| 4 | Customer portal activated (cancel, update card, view invoices) | Owner | Needed for rows 5, 6, 10 |
| 5 | Test secret key (`sk_test_...`) | Owner | Goes to `STRIPE_SECRET_KEY`; a live key is refused (`live-blocked`) |
| 6 | `PAYMENTS_ENABLED=true` for the test window | Assistant applies after values are saved | Removed after the matrix |
| 7 | Stripe test cards and test clocks | Assistant | Used in the 20-row matrix |

No code change is needed to start. `wrangler.toml` production vars are already correct (`APP_URL=https://app.wiastro.com`), and production D1 already has the billing tables.

## Current production state (checked 26 December 2026)

- `/api/health`: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- Workspace secrets: all `STRIPE_*`, `PAYMENTS_ENABLED`, `ALLOW_LIVE_PAYMENTS` unset.
- Production D1: 0 users.

## API-assisted setup (26 December 2026)

Changed `stripeMode` to accept Stripe restricted keys: `rk_test_...` gives `test`,
and `rk_live_...` stays `live-blocked` unless `ALLOW_LIVE_PAYMENTS=true`. Mocked
tests pass (24/24) and production Worker is deployed at version
`5ee6f411-aaae-464d-a4cf-4b34db9412a4` with payments still off (`mode:"off"`).

With one restricted test-mode API key saved as `STRIPE_SECRET_KEY` in Freebuff →
Settings → Project settings → Secrets, the assistant can use the Stripe API to create
the product, both prices, the webhook endpoint (the signing secret comes back in the
create response and is written straight into a Worker secret, never printed), and
the customer portal configuration. The assistant then sets the Worker secrets, runs
the lifecycle matrix, and removes the test secrets after cleanup.

Restricted key permissions (all others None):

| Resource | Access | Used for |
|---|---|---|
| Customers | Write | Create and read customers |
| Products | Write | Create the product |
| Prices | Write | Create $7.99/month and $59/year prices |
| Checkout Sessions | Write | Create Checkout Sessions |
| Subscriptions | Write | Read and cancel subscriptions |
| Customer portal | Write | Portal sessions and portal configuration |
| Webhook Endpoints | Write | Create the endpoint and read its signing secret |
| Test Clocks | Write | Simulate renewals, failed payments, expiration |
| Charges | Write | Create refunds |
| Invoices | Read | Verify renewal and failed-payment invoices |
| Events | Read | Check webhook delivery and event payloads |

Dashboard-only steps: creating the restricted API key itself, and any Stripe account
verification prompt. No live-mode step is done.

## Setup order (API-assisted, one step at a time)

1. Owner creates a restricted test-mode API key and saves it as `STRIPE_SECRET_KEY`
   in Freebuff → Settings → Project settings → Secrets. (current step)
2. Assistant creates the product, monthly price and yearly price through the API.
3. Assistant creates the webhook endpoint through the API and stores the signing
   secret directly as the Worker secret `STRIPE_WEBHOOK_SECRET`.
4. Assistant configures the customer portal through the API.
5. Assistant applies the test values to the production Worker, confirms
   `paymentsMode:"test"`, runs the 20-row matrix, then removes `PAYMENTS_ENABLED` and
   the test secrets.

## Status update — 26 December 2026: Gate 1 test-mode setup and matrix done

All five setup steps are complete in **Stripe test mode only**:

| Item | Result |
|---|---|
| API key | Owner saved a test secret key (`sk_test_...`), not a restricted `rk_test_...`. Prefix and `livemode:false` checked before any write call. Test-only; no live access. Replace with a restricted `rk_test_...` key for future windows. |
| Product and prices | Created `WIASTRO Premium` (`prod_VsprvpCP4HffnF`), monthly `price_1Ur4BaCn5wbftOmI46TW11EC` (799 USD/month), yearly `price_1Ur4BaCn5wbftOmIk08GX8JY` (5900 USD/year). |
| Webhook | Created `we_1Ur4BaCn5wbftOmIfgCvpd0X` at `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook` with all 7 events; signing secret written straight to the Worker secret and never printed. |
| Customer portal | Existing default test-mode configuration `bpc_1Upeq0Cn5wbftOmIdn6T9pMk` verified active: cancel at period end, update payment method, invoice history. No change needed. |
| Worker test window | `PAYMENTS_ENABLED=true` plus the four Stripe values applied; `/api/health` showed `paymentsMode:"test"`. |
| Matrix | All 20 rows run against production in test mode; see `docs/phase11-evidence/stripe-test-matrix.md`. |
| Cleanup | All test accounts deleted; test clock and test customers deleted; test D1 rows removed; Worker Stripe secrets and `PAYMENTS_ENABLED` removed; `/api/health` back to `paymentsMode:"off"`. Stripe test product, prices and webhook endpoint remain in test mode only. |

Defect found (not fixed): a declined Checkout payment leaves an `incomplete` subscription stored as `past_due`; the free user gets 409 on a new checkout and 502 on account deletion while the Checkout Session stays open. Details and recommended fix are in `docs/phase11-evidence/stripe-test-matrix.md`. Fix before live payments. Gate 1 is complete for test mode only; live payments and all other gates remain open.
