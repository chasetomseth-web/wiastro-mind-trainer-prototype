# Stripe test-mode validation plan

Status: **run against real Stripe test mode on 26 December 2026, regression rerun on 27 December 2026, and hosted Checkout verified on 1 January 2027** — all 20 rows passed on both matrix runs (rows 6 and 20 with notes), with evidence in `docs/phase11-evidence/stripe-test-matrix.md`. Since then the production Worker has live-mode Stripe secrets configured but live payments switched off; `/api/health` reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"live-blocked"`. Automated tests now cover all eleven live webhook events including refund retry, async payment failure and subscription creation. Gate 1 in `docs/PHASE11_OWNER_CHECKLIST.md` remains complete for test mode only; live payments still need Gate 8 approval. Current status: `LAUNCH_READINESS.md`.

## Exact configuration steps (owner action)

Recommended target: an **isolated test Worker** with its own test D1 database and Stripe test-mode webhook endpoint, using a test key (`sk_test_...` or `rk_test_...`) and test prices. Do not replace production credentials. Production currently has live Stripe secrets, so the previous practice of temporarily swapping secrets on `wiastro-api-prod` is no longer routine and requires explicit owner approval. If no isolated test Worker is available, stop and document the missing environment; do not disable production Stripe configuration to run these tests. In all cases leave `ALLOW_LIVE_PAYMENTS` unset.

1. In Stripe, switch the dashboard to **Test mode**. Go to **Product catalog → Add product** and create `WIASTRO Premium` with two recurring prices:
   - Monthly: **$7.99 USD**, billing period every month. Copy the price id (`price_...`).
   - Yearly: **$59.00 USD**, billing period every year. Copy the price id (`price_...`).
2. Create or choose a webhook endpoint in **Test mode**: **Developers → Webhooks → Add endpoint**. Point it at the isolated test Worker's `/api/billing/webhook` URL (for example a dedicated `wiastro-api-test` deployment). Do not repoint the production live endpoint. Select all eleven events: `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`, `charge.dispute.created`, `radar.early_fraud_warning.created`. Copy the signing secret (`whsec_...`).
3. In Stripe **Developers → API keys**, copy the test secret key (`sk_test_...`). Do not use a live key.
4. Save the test values as secrets/vars on the **isolated test Worker** only. Never paste them into chat, a file in the repo or documentation, and never overwrite secrets on `wiastro-api-prod` for a test.
5. Set `PAYMENTS_ENABLED=true` on the isolated test Worker only. Leave `ALLOW_LIVE_PAYMENTS` unset everywhere.
6. Check the isolated Worker: `curl -sS <isolated-worker-url>/api/health` should show `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"`. If it shows `live` or `live-blocked`, stop and correct the test environment.
7. Test with a frontend build pointed at the isolated test Worker (`VITE_API_URL=<isolated-worker-url>`) or direct API calls. Use Stripe test cards: `4242 4242 4242 4242` (success), `4000 0000 0000 3220` (3D Secure), `4000 0000 0000 0341` (declined renewal with a test clock). Use any future expiry date, any CVC and any postal code.
8. Run the manual test matrix below and keep notes of the Stripe event ids and `billing_events` rows. Use only test accounts in the isolated environment.
9. Close checkouts when done: remove `PAYMENTS_ENABLED` on the isolated test Worker and delete its test accounts. Production stays `live-blocked` throughout. Never set live keys or `ALLOW_LIVE_PAYMENTS` without separate explicit owner approval.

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
- Apply all migrations through `0007_reminder_schedule.sql` before deploying the current Worker.

## What needs owner action

1. Provide or approve a dedicated isolated test Worker (for example `wiastro-api-test`), its own test D1 database and a test-mode webhook endpoint. The current Stripe test account has matching WIASTRO test prices, but no separate WiAstro test Worker/webhook exists yet.
2. Save the test values on that isolated Worker only. Do not replace production secrets; production stays `live-blocked`.
3. Run the matrix against the isolated environment with test accounts only.
4. After the matrix passes, give separate explicit approval before any live payment activation or `ALLOW_LIVE_PAYMENTS=true`. Until then payments stay disabled.

No live payment activation, no `ALLOW_LIVE_PAYMENTS=true`, and no real charge is part of this validation.
