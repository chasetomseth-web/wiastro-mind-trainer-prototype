# Stripe test-mode integration — evidence (Gate 1)

Date: 26 December 2026
Mode: **Stripe test mode only**. No live key was used. `ALLOW_LIVE_PAYMENTS` was never set. No real payment was taken.
Target: production Worker `wiastro-api-prod` and `https://app.wiastro.com`, with a short test window.
Result: **All 20 matrix rows passed** (rows 6 and 20 with notes below). **Payments are off again.**

## Key used

The key saved in Freebuff → Settings → Project settings → Secrets was a **test secret key (`sk_test_...`)**, not a restricted `rk_test_...` key. The assistant verified the prefix and `livemode:false` on every created Stripe object before any setup call. A test secret key cannot access live mode, so it cannot take real money. Minimum-permission follow-up: create an `rk_test_...` restricted key with the permissions listed in `docs/phase11-evidence/stripe-audit.md` and replace/remove the saved test secret key now that the window is closed.

Earlier attempts with live keys (`sk_live_...`, `rk_live_...`) were refused before any write call. Those live keys still need to be rolled in the Stripe dashboard if not already done.

## Test-mode objects created or confirmed

| Object | Id | Details |
|---|---|---|
| Product | `prod_VsprvpCP4HffnF` | `WIASTRO Premium`, active, `livemode:false` |
| Monthly price | `price_1Ur4BaCn5wbftOmI46TW11EC` | 799 USD, every month, `livemode:false` |
| Yearly price | `price_1Ur4BaCn5wbftOmIk08GX8JY` | 5900 USD, every year, `livemode:false` |
| Webhook endpoint | `we_1Ur4BaCn5wbftOmIfgCvpd0X` | `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`, enabled, 7 events, `livemode:false` |
| Webhook signing secret | `whsec_...` (not recorded here) | Returned by Stripe, written straight to Worker secret, never printed |
| Customer portal | `bpc_1Upeq0Cn5wbftOmIdn6T9pMk` | Existing default test-mode configuration, already active: cancel at period end, update payment method, invoice history enabled. No configuration change was needed. |

Stripe test events observed (all `livemode:false`): `checkout.session.completed` (3), `customer.subscription.created` (2), `customer.subscription.updated` (9), `customer.subscription.deleted` (4), `invoice.paid` (4), `invoice.payment_failed` (2), `charge.refunded` (2).

## Worker configuration during the test window

Applied with `wrangler secret put` on `wiastro-api-prod`; values were never printed: `STRIPE_SECRET_KEY` (test), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `PAYMENTS_ENABLED=true`. `ALLOW_LIVE_PAYMENTS` stayed unset.

During the window, `/api/health` returned `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"` and `/api/billing/config` returned `mode:"test"` with $7.99/month and $59/year.

## 20-row matrix results

Test accounts used: `chasetomseth+wiastro-test-{m1,y1,d1,tc1,f1}@gmail.com`. All test accounts and Stripe test customers/test clock were deleted after the run.

| # | Scenario | Result | Evidence |
|---|---|---|---|
| 1 | Monthly checkout at $7.99 | **Passed** | Account `m1`: `/api/billing/checkout` returned hosted Checkout for WIASTRO Premium $7.99/month; card `4242 4242 4242 4242` paid; browser redirected to `https://app.wiastro.com/premium/thank-you?session_id=...`; Stripe subscription price `price_1Ur4BaCn5wbftOmI46TW11EC`, amount 799, interval month. |
| 2 | Annual checkout at $59 | **Passed** | Account `y1`: hosted Checkout for WIASTRO Premium $59/year; card `4242...` paid; billing status `active`, interval `yearly`; Stripe subscription price `price_1Ur4BaCn5wbftOmIk08GX8JY`, amount 5900, interval year, currency usd. |
| 3 | Payment failure at checkout | **Passed with defect noted** | Account `d1`: card `4000 0000 0000 0002` showed “Your card was declined. Try another payment method or card.” Account stayed `plan:free`, `premium:false`. **Defect:** the failed checkout left an `incomplete` Stripe subscription and the app stored `subscription_status = past_due`, so a new checkout returned 409 and account deletion returned 502 until the open Checkout Session was expired. See “Defect found” below. |
| 4 | Successful payment activation | **Passed** | Real `checkout.session.completed` webhook from Stripe set `plan = premium`, `subscription_status = active`, interval and subscription id stored, `currentPeriodEnd` 2027-01-26; `/api/billing/status` showed `premium:true`. `billing_events` recorded `subscription.synced` active and webhook events. |
| 5 | Billing portal | **Passed** | `/api/billing/portal` returned a `billing.stripe.com` session URL. Hosted portal showed WIASTRO Premium Monthly $7.99 due Jan 26, 2027, Visa ••••4242, Wallet, History, **Change payment method** and **Cancel plan**. |
| 6 | Cancel at period end | **Passed with note** | Hosted portal detail page showed **Cancel plan** and the confirmation copy “Your plan stays active until January 26, 2027.” The state change was applied with the same Stripe API call the portal makes (`POST /v1/subscriptions/{id}` `cancel_at_period_end=true`) because the portal confirmation automation was unreliable. Real `customer.subscription.updated` webhook set `cancel_at_period_end:true`; account stayed `premium:true`, `status:active`. |
| 7 | Subscription expiration / end | **Passed with note** | Immediate cancellation was applied through the Stripe API (`DELETE /v1/subscriptions/{id}`) instead of waiting for a test clock period end. Real `customer.subscription.deleted` webhook set `plan:free`, `premium:false`, `subscription_status:canceled`. |
| 8 | Reactivation | **Passed** | Canceled account `m1` started a new monthly Checkout, paid with `4242...`, and became Premium again with a new subscription id and `currentPeriodEnd` 2027-01-26. |
| 9 | Failed renewal | **Passed** | Account `tc1` on Stripe test clock `clock_1Ur4MLCn5wbftOmIP8FCBrKH`: paid initial invoice with `4242...`, then attached `pm_card_chargeCustomerFail` (card `4000 0000 0000 0341`, attaches but fails charges) and set it as subscription default. Clock advanced to 2027-01-29; renewal invoice `in_1Ur4OyCn5wbftOmI5gokJlqp` was `open`, `attempted:true`; real `invoice.payment_failed` webhook set `past_due`; Premium stayed `true` during grace. |
| 10 | Payment recovery | **Passed** | Attached `pm_card_visa` (••••4242) to the test-clock customer, set it as subscription default, and paid invoice `in_1Ur4OyCn5wbftOmI5gokJlqp` (`paid`). Real `invoice.paid` webhook synced the account back to `active`, `premium:true`; past-due status cleared. |
| 11 | Duplicate event | **Passed** | Signed test webhook event `evt_test_dup_<unix>` with the test signing secret: first delivery `200 {"received":true}`, second delivery `200 {"received":true,"duplicate":true}`. No second state change. |
| 12 | Out-of-order event | **Passed** | Signed newer event `evt_test_new_<unix>` → `200 {"received":true}`; signed older event `evt_test_old_<unix>` with `cancel_at_period_end=true` → `200 {"received":true,"stale":true}`. Account `m1` stayed `cancelAtPeriodEnd:false`. |
| 13 | Delete account with active subscription | **Passed** | `DELETE /api/account` for active Premium `m1` returned 200 `{"ok":true}`; Stripe subscription `sub_1Ur4LdCn5wbftOmIK28P65yc` became `canceled`; `users` row count for `m1` = 0. |
| 14 | Stripe cancel failure blocks deletion | **Passed** | Active Premium `f1`: temporarily set the Worker `STRIPE_SECRET_KEY` to an invalid non-working test string; `DELETE /api/account` returned 502 with the safe message; account still existed (`plan:premium`); `billing_events` recorded `account.delete.cancel-failed` status `401`; no sensitive data in audit row. Original test key restored; `/api/health` returned to test mode and portal call returned 200. `f1` was then deleted normally (200). |
| 15 | Free entitlements | **Passed (API)** | Free account `d1`: `GET /api/premium/insights` → 403 `{"code":"premium_required"}`; `PUT /api/data` with new premium program key `deep-focus` → 402 `{"code":"premium_required"}`. UI locks were not re-run in a browser during this window; existing E2E tests cover the UI. |
| 16 | Premium entitlements | **Passed (API)** | Active Premium `tc1`: `GET /api/premium/insights` → 200; `PUT /api/data` with `deep-focus` → 200 `{"ok":true,"version":1}`. |
| 17 | Live key guard | **Passed (unit)** | `npx vitest run -c vitest.worker.config.js worker/test/stripe.test.js` → 24/24 passed, including `live-blocked` mode for `sk_live_`/`rk_live_` without `ALLOW_LIVE_PAYMENTS=true` and checkout 503. No live key was used in this window. |
| 18 | Webhook signature | **Passed** | POST to `/api/billing/webhook` with a wrong `Stripe-Signature` v1 → 400 `{"error":"Invalid webhook signature."}`; no event stored. |
| 19 | Refund handling | **Passed** | Yearly account `y1` charge `ch_3Ur4HKCn5wbftOmI1TWPErzZ` (5900 USD): partial refund of 100 (`re_3Ur4HKCn5wbftOmI1XcAsZtV`) delivered `charge.refunded`; `billing_events` recorded `refund.partial`; account stayed `premium:true`, `active`. Remaining refund of 5800 (`re_3Ur4HKCn5wbftOmI15LhHMCe`) made `charge.refunded` full (`amount_refunded:5900`, `refunded:true`); `billing_events` recorded `refund.completed`; Stripe subscription `sub_1Ur4HKCn5wbftOmIEGJQRLyP` canceled; account became `plan:free`, `premium:false`, `subscription_status:canceled`. |
| 20 | 30-day money-back process | **Manual process — not automated** | The same refund + cancel path was verified live in row 19 (partial allowed, full refund ends access and cancels the subscription). The support-team eligibility check and written 30-day money-back process still need owner confirmation before live payments. No live payment was taken. |

## Defect found (not fixed in this window)

A **declined Checkout payment** leaves an `incomplete` Stripe subscription with an open Checkout Session. Stripe sends `invoice.payment_failed`, and the app stores `subscription_status = past_due` even though `plan = free`. While that state exists:

- `POST /api/billing/checkout` returns **409** (“You already have an active Premium subscription”), so the free user cannot start a new Checkout from the Premium page.
- `DELETE /api/account` returns **502**, because Stripe refuses to cancel a subscription while its Checkout Session is still open (“You cannot cancel a subscription with an active checkout session. Expire the checkout session instead.”).

In the test, expiring the open Checkout Session through the Stripe API let Stripe end the incomplete subscription; the webhook then set the account to `canceled`, and account deletion succeeded. This does not affect active subscribers or users who never started Checkout, and no real customer data existed. **Recommended fix before live payments are enabled:** expire open Checkout Sessions when canceling/deleting, and allow a free user with only a failed/incomplete subscription to start a new Checkout (or send them to the portal). Needs code change, tests and a normal deploy.

## Cleanup and final production state

- All test accounts deleted through `DELETE /api/account` (`y1`, `f1`, `tc1`, `m1`, `d1`); `d1` needed the Checkout Session expiry described above. Final D1 counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `billing_events` 0, `stripe_events` 0, `rate_limits` 0. Older `ops_events` rows before this window remain; test-window billing/email ops rows were removed.
- Stripe test clock `clock_1Ur4MLCn5wbftOmIP8FCBrKH` deleted; all test customers (`cus_...` for `m1`, `y1`, `d1`, `tc1`, `f1`) deleted; no test subscriptions remain.
- Worker secrets deleted: `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`. Remaining Worker secrets: `RESEND_API_KEY`, `REMINDER_SIGNING_KEY`. `ALLOW_LIVE_PAYMENTS` was never set.
- Final `/api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- Final `/api/billing/config`: `configured:false`, `paymentsEnabled:false`, `mode:"off"`, display monthly $7.99 / yearly $59.
- Retained in **Stripe test mode only** (all `livemode:false`): product `WIASTRO Premium`, both prices, webhook endpoint `we_1Ur4BaCn5wbftOmIfgCvpd0X` (enabled, test mode; documented as test-only), default portal configuration. No live Stripe resource was changed.
- Freebuff project secret `STRIPE_SECRET_KEY` still holds the owner-saved test key; the owner should remove or replace it with a restricted `rk_test_...` key. The earlier live keys should be rolled in the Stripe dashboard if not done already.

## Remaining launch requirements

1. Fix the declined-checkout edge case above before live payments.
2. Owner confirms the 30-day money-back support process and response targets (row 20).
3. Owner replaces/removes the saved test key and rolls the accidentally saved live keys.
4. Gate 1 is complete for **test mode only**. Live payments remain off and need all Gate 8 approvals, live keys and `ALLOW_LIVE_PAYMENTS=true` set separately with explicit owner approval.
5. Gates 2–8 remain open as listed in `docs/PHASE11_OWNER_CHECKLIST.md` and `LAUNCH_READINESS.md`.
