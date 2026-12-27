# Stripe test-mode validation plan

Status: **run against real Stripe test mode on 26 December 2026; regression rerun on 27 December 2026 after the declined-checkout fix** — all 20 rows passed on both runs (rows 6 and 20 with notes) and results are in `docs/phase11-evidence/stripe-test-matrix.md`. The declined-checkout defect (a free user got 409 on a new checkout and 502 on account deletion while an `incomplete` subscription/Checkout Session remained) was fixed in commit `ef4fa3e`, deployed as Worker `e974e8e8-d2a0-400c-9976-bab191efc3ba`, and verified in the rerun. Live payments remain off and all test Worker secrets were removed after the window (`/api/health`: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`). This document remains the repeatable 20-row procedure for future test windows (create a restricted `rk_test_...` key). Gate 1 in `docs/PHASE11_OWNER_CHECKLIST.md` is complete for test mode only; live payments still need Gate 8 approval. Current status: `LAUNCH_READINESS.md`.

## Exact configuration steps (owner action)

Recommended target: the **production Worker** (`wiastro-api-prod`) and `https://app.wiastro.com` for a short window with **test keys only**. Production has 0 real users today, and a test key (`sk_test_...`) cannot take real money. The dev Worker is not recommended: it still runs older Phase 3 code and its `APP_URL` is `http://localhost:3000`, so Checkout return links would not work. In all cases use test keys only, leave `ALLOW_LIVE_PAYMENTS` unset, and remove `PAYMENTS_ENABLED` and the test secrets immediately after.

1. In Stripe, switch the dashboard to **Test mode**. Go to **Product catalog → Add product** and create `WIASTRO Premium` with two recurring prices:
   - Monthly: **$7.99 USD**, billing period every month. Copy the price id (`price_...`).
   - Yearly: **$59.00 USD**, billing period every year. Copy the price id (`price_...`).
2. Create the webhook endpoint: **Developers → Webhooks → Add endpoint**. Production URL for the test window:
   `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`
   (dev would be `https://wiastro-api.chasetomseth.workers.dev/api/billing/webhook`).
   Select events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`. Copy the signing secret (`whsec_...`).
3. In Stripe **Developers → API keys**, copy the test secret key (`sk_test_...`). Do not use a live key.
4. Save the values as Cloudflare Worker secrets/variables. Never paste them into chat, a file in the repo or documentation. Run from the repo root and let the shell read each value from your environment or a password manager:

   ```sh
   printf '%s' "$STRIPE_SECRET_KEY" | npx wrangler secret put STRIPE_SECRET_KEY -c worker/wrangler.toml --env production
   printf '%s' "$STRIPE_WEBHOOK_SECRET" | npx wrangler secret put STRIPE_WEBHOOK_SECRET -c worker/wrangler.toml --env production
   printf '%s' "$STRIPE_PRICE_MONTHLY" | npx wrangler secret put STRIPE_PRICE_MONTHLY -c worker/wrangler.toml --env production
   printf '%s' "$STRIPE_PRICE_YEARLY" | npx wrangler secret put STRIPE_PRICE_YEARLY -c worker/wrangler.toml --env production
   ```

   From Freebuff, save the same five names in **Settings → Project settings → Secrets** and tell the assistant they are saved; the assistant applies them with these commands and never prints the values. For the price ids, the Cloudflare dashboard → Worker → Settings → Variables and Secrets is also fine. Never paste a value into chat or a file.
5. Open checkouts for the test window only: set `PAYMENTS_ENABLED=true` on the production Worker (Cloudflare dashboard → Worker → Settings → Variables and Secrets, or `printf '%s' true | npx wrangler secret put PAYMENTS_ENABLED -c worker/wrangler.toml --env production`). Leave `ALLOW_LIVE_PAYMENTS` unset.
6. Check the mode: `curl -sS https://wiastro-api-prod.chasetomseth.workers.dev/api/health` should show `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"`. If it shows anything else (especially `live` or `live-blocked`), stop and remove the keys.
7. No preview build is needed when testing on production: `https://app.wiastro.com` already talks to `wiastro-api-prod`. Use Stripe test cards: `4242 4242 4242 4242` (success), `4000 0000 0000 3220` (3D Secure), `4000 0000 0000 0341` (declined renewal with a test clock). Use any future expiry date, any CVC and any postal code.
8. Run the manual test matrix below and keep notes of the Stripe event ids and `billing_events` rows. The assistant runs the matrix once the secrets are saved and reports each row.
9. Close checkouts when done: remove `PAYMENTS_ENABLED` (`npx wrangler secret delete PAYMENTS_ENABLED -c worker/wrangler.toml --env production`, or remove the variable in the dashboard). Remove the test secrets (`wrangler secret delete ...`) if test mode is no longer needed. Delete test accounts in the app and confirm `/api/health` shows payments off again. Never set live keys or `ALLOW_LIVE_PAYMENTS` without separate explicit owner approval.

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
2. Add the five values above to the production Worker for the short test window (test keys only; remove `PAYMENTS_ENABLED` and the test secrets after). Do not send them in chat; save them with the steps in "Exact configuration steps" (Freebuff → Settings → Project settings → Secrets is the recommended way).
3. Create the test-mode webhook endpoint and save its signing secret as `STRIPE_WEBHOOK_SECRET`.
4. Agree a short window to run the matrix on production with test keys only (recommended; production has 0 real users and test keys cannot take real money).
5. After the matrix passes, give explicit approval before any live key or `ALLOW_LIVE_PAYMENTS=true` is set. Until then payments stay disabled.

No live key, no `ALLOW_LIVE_PAYMENTS=true`, and no real charge will be made during this validation.
