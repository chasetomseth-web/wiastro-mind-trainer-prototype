# Stripe test-mode validation plan

Status: **not run against Stripe** through Phase 10 because no Stripe test credentials, test prices or webhook secret exist in this environment (`STRIPE_*` secrets are unset). Live payments remain off (`/api/health` on 26 December 2026: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`). Code paths are covered by mocked API tests (82 API tests pass, including refunds). This document lists exactly what to run when test keys are supplied. Phase 10 status: `LAUNCH_READINESS.md`. No readiness percentage is assigned.

## Exact configuration steps (owner action)

Recommended target: the **dev Worker** (`wiastro-api`) and the **preview site** (`https://preview.wiastro-mind-trainer.pages.dev`), so production stays closed. If you test on production instead, use test keys only and remove `PAYMENTS_ENABLED` immediately after.

1. In Stripe, switch the dashboard to **Test mode**. Go to **Product catalog → Add product** and create `WIASTRO Premium` with two recurring prices:
   - Monthly: **$7.99 USD**, billing period every month. Copy the price id (`price_...`).
   - Yearly: **$59.00 USD**, billing period every year. Copy the price id (`price_...`).
2. Create the webhook endpoint: **Developers → Webhooks → Add endpoint**. URL for dev testing:
   `https://wiastro-api.chasetomseth.workers.dev/api/billing/webhook`
   (production would be `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`).
   Select events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`. Copy the signing secret (`whsec_...`).
3. In Stripe **Developers → API keys**, copy the test secret key (`sk_test_...`). Do not use a live key.
4. Save the values as Cloudflare Worker secrets/variables. Never paste them into chat, a file in the repo or documentation. Run from the repo root and let the shell read each value from your environment or a password manager:

   ```sh
   printf '%s' "$STRIPE_SECRET_KEY" | npx wrangler secret put STRIPE_SECRET_KEY -c worker/wrangler.toml
   printf '%s' "$STRIPE_WEBHOOK_SECRET" | npx wrangler secret put STRIPE_WEBHOOK_SECRET -c worker/wrangler.toml
   printf '%s' "$STRIPE_PRICE_MONTHLY" | npx wrangler secret put STRIPE_PRICE_MONTHLY -c worker/wrangler.toml
   printf '%s' "$STRIPE_PRICE_YEARLY" | npx wrangler secret put STRIPE_PRICE_YEARLY -c worker/wrangler.toml
   ```

   For production, add `--env production` to each command. For the price ids, the Cloudflare dashboard → Worker → Settings → Variables and Secrets is also fine.
5. Open checkouts for the test window only: set the non-secret variable `PAYMENTS_ENABLED=true` on the target Worker (Cloudflare dashboard → Worker → Settings → Variables and Secrets, or `npx wrangler deploy -c worker/wrangler.toml --var PAYMENTS_ENABLED:true` for dev). Leave `ALLOW_LIVE_PAYMENTS` unset.
6. Check the mode: `curl -sS https://wiastro-api.chasetomseth.workers.dev/api/health` should show `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"` (production equivalent uses `wiastro-api-prod`).
7. If testing on preview, rebuild and deploy the preview site with `VITE_API_URL=https://wiastro-api.chasetomseth.workers.dev npm run build && npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch preview --commit-dirty=true`. Use Stripe test cards: `4242 4242 4242 4242` (success), `4000 0000 0000 3220` (3D Secure), `4000 0000 0000 0341` (declined renewal with a test clock). Use any future expiry date, any CVC and any postal code.
8. Run the manual test matrix below and keep notes of the Stripe event ids and `billing_events` rows.
9. Close checkouts when done: set `PAYMENTS_ENABLED=false` or remove it on the target Worker. Remove the test secrets if test mode is no longer needed. Delete test accounts in the app. Never set live keys or `ALLOW_LIVE_PAYMENTS` without separate explicit owner approval.

## Credentials needed (Worker secrets/vars)

| Name | Value | Where |
|---|---|---|
| `STRIPE_SECRET_KEY` | `sk_test_...` | Cloudflare Worker secret, `wiastro-api-prod` and dev |
| `STRIPE_WEBHOOK_SECRET` | `whsec_...` for the test endpoint | Cloudflare Worker secret |
| `STRIPE_PRICE_MONTHLY` | price id for $7.99/month test price | Worker var/secret |
| `STRIPE_PRICE_YEARLY` | price id for $59/year test price | Worker var/secret |
| `PAYMENTS_ENABLED` | `true` (test mode only) | Worker var |
| `ALLOW_LIVE_PAYMENTS` | **do not set** | — |

Use Stripe test mode only. Use card `4242 4242 4242 4242` for success, `4000 0000 0000 3220` for 3D Secure, and `4000 0000 0000 0341` (or Stripe's "fail renewal" test clock) for failed renewals. Use Stripe test clocks to test renewal, grace, expiration and recovery without waiting a month.

Webhook endpoint: `POST https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook` with events:
`checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.

## Manual test matrix

| # | Scenario | Steps | Expected | Automated coverage today |
|---|---|---|---|---|
| 1 | Monthly checkout at $7.99 | Sign in as free test user → Premium → Monthly → pay success card | Redirect to Stripe Checkout shows $7.99/month; thank-you page polls; account becomes Premium | Mocked `creates a Stripe customer and a monthly Checkout Session` |
| 2 | Annual checkout at $59 | Same with Yearly → pay | Checkout shows $59/year; Premium activates | Mocked yearly price test |
| 3 | Payment failure at checkout | Choose declined test card | No Premium; Checkout shows Stripe error; app stays free | Not simulated against real Stripe |
| 4 | Successful payment activation | Complete #1 | `users.plan = premium`, status active, interval monthly, subscription id stored; `/api/auth/me` premium true | Mocked `activates Premium after checkout.session.completed` |
| 5 | Billing portal | Account → Manage billing | Stripe portal opens; card update and cancel visible | Mocked portal test |
| 6 | Cancel at period end | Portal → cancel | `cancel_at_period_end = 1`; Premium stays until period end; account shows access ends date | Mocked `treats cancel_at_period_end updates as Premium` |
| 7 | Subscription expiration | Test clock advances past period end or cancel completes | `customer.subscription.deleted` sets plan free, status canceled | Mocked lifecycle test |
| 8 | Reactivation | Canceled user starts Checkout again | New subscription; Premium active; old subscription state replaced | Checkout allows canceled user (test with real Stripe) |
| 9 | Failed renewal | Test clock + fail renewal | `invoice.payment_failed` sets past_due; Premium kept during grace; account/Premium shows warning | Mocked `handles past-due grace, failed payments` |
| 10 | Payment recovery | Update card in portal and pay invoice | `invoice.paid` syncs subscription back to active; warning clears | Mocked recovery test |
| 11 | Duplicate event | Stripe resend same event id | 200 `{received:true, duplicate:true}`; no second state change | Mocked duplicate test |
| 12 | Out-of-order event | Deliver older `customer.subscription.updated` after newer `deleted` | Older event ignored (`stale:true`), plan stays free; newer event after that applies | Mocked out-of-order test (Phase 5) |
| 13 | Delete account with active subscription | Account → Delete account → confirm password | Stripe subscription canceled immediately; rows deleted; no further billing | Mocked deletion tests |
| 14 | Stripe cancel failure blocks deletion | Temporarily use a wrong secret or force error on cancel | API returns 502; account kept; sanitized audit row | Mocked failure test |
| 15 | Free entitlements | Free account opens premium program/insights, saves premium program key | UI locks; API 403 for insights; PUT data 402 `premium_required` | API tests and E2E |
| 16 | Premium entitlements | Active subscriber tries advanced insights, premium programs, long workout | Allowed | API tests + manual check via admin-granted Premium in Phase 3 |
| 17 | Live key guard | Set `sk_live_...` without `ALLOW_LIVE_PAYMENTS=true` | Mode `live-blocked`; checkout 503 | Mocked guard test |
| 18 | Webhook signature | Send invalid or old signature | 400; no event stored | Mocked signature tests |
| 19 | Refund handling | Issue a partial refund, then a full refund of the first payment in the Stripe dashboard (test mode) | Partial records `refund.partial` and keeps access; full refund cancels the subscription, sets `plan = free`, records `refund.completed`; retry after a cancel failure completes cleanly; duplicate event is ignored | Mocked refund test (Phase 10) |
| 20 | 30-day money-back process | Request a refund as a first-time monthly or annual subscriber within 30 days | Support verifies eligibility, refunds in Stripe, subscription is canceled, account returns to Free; documented in the support process | Not automated (manual process) |

## Commands useful during validation

- Check mode: `curl -sS https://wiastro-api-prod.chasetomseth.workers.dev/api/health` → expect `paymentsMode":"test"` and `paymentsEnabled":true` only during test-mode validation.
- After validation, remove `PAYMENTS_ENABLED` (or set false) so checkout closes again until launch approval.
- Apply migration `0004_billing_event_order.sql` before deploying the Worker that writes `stripe_events.event_created` and `subject_id`.

## What needs owner action

1. Create Stripe test products/prices that match $7.99/month and $59/year, or confirm the test price ids.
2. Add the five values above to the chosen Worker (test keys only). Do not send them in chat; save them with the steps in "Exact configuration steps".
3. Create the test-mode webhook endpoint and save its signing secret as `STRIPE_WEBHOOK_SECRET`.
4. Agree a short window to run the matrix on the dev/preview environment (recommended) or production with test keys.
5. After the matrix passes, give explicit approval before any live key or `ALLOW_LIVE_PAYMENTS=true` is set. Until then payments stay disabled.

No live key, no `ALLOW_LIVE_PAYMENTS=true`, and no real charge will be made during this validation.
