# Stripe test-mode integration — evidence (Gate 1)

Date: 26 December 2026
Mode: **Stripe test mode only**. No live key was used. `ALLOW_LIVE_PAYMENTS` was never set. No real payment was taken.
Target: production Worker `wiastro-api-prod` and `https://app.wiastro.com`, with a short test window.
Result: **All 20 matrix rows passed** (rows 6 and 20 with notes below). **Payments are off again.** A regression rerun after the declined-checkout fix (27 December 2026) also passed all 20 rows plus the fixed scenarios; see the rerun section below.

## Key used

The key saved in Freebuff → Settings → Project settings → Secrets was a **test secret key (`sk_test_...`)**, not a restricted `rk_test_...` key. The assistant verified the prefix and `livemode:false` on every created Stripe object before any setup call. A test secret key cannot access live mode, so it cannot take real money. Minimum-permission follow-up: create an `rk_test_...` restricted key with the permissions listed in `docs/phase11-evidence/stripe-audit.md` and replace/remove the saved test secret key now that the window is closed.

Earlier attempts with live keys (`sk_live_...`, `rk_live_...`) were refused before any write call. Those live keys still need to be rolled in the Stripe dashboard if not already done.

## Test-mode objects created or confirmed

| Object | Id | Details |
|---|---|---|
| Product | `prod_VsprvpCP4HffnF` | `WIASTRO Premium`, active, `livemode:false` |
| Monthly price | `price_1Ur4BaCn5wbftOmI46TW11EC` | 799 USD, every month, `livemode:false` |
| Yearly price | `price_1Ur4BaCn5wbftOmIk08GX8JY` | 5900 USD, every year, `livemode:false` |
| Webhook endpoint | `we_1Ur4rYCn5wbftOmIE0IN17Nv` (replaced `we_1Ur4BaCn5wbftOmIfgCvpd0X` on 27 Dec 2026 for the regression rerun) | `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`, enabled, 7 events, `livemode:false` |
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

## Defect found (fixed in commit `ef4fa3e`, deployed 27 December 2026)

A **declined Checkout payment** leaves an `incomplete` Stripe subscription with an open Checkout Session. Stripe sends `invoice.payment_failed`, and the app stored `subscription_status = past_due` even though `plan = free`. While that state existed:

- `POST /api/billing/checkout` returned **409** (“You already have an active Premium subscription”), so the free user could not start a new Checkout from the Premium page.
- `DELETE /api/account` returned **502**, because Stripe refuses to cancel a subscription while its Checkout Session is still open (“You cannot cancel a subscription with an active checkout session. Expire the checkout session instead.”).

**Fix (`ef4fa3e`, Worker `e974e8e8-d2a0-400c-9976-bab191efc3ba`):**
- New `listOpenCheckoutSessions` / `expireCheckoutSession` / `expireOpenCheckoutSessions` helpers in `worker/src/stripe.js`.
- A retry Checkout for an existing customer expires old open Checkout Sessions and cancels an incomplete subscription left by a declined or abandoned Checkout before creating one new Checkout Session. Only one open Checkout Session exists at a time, preventing duplicate subscriptions or charges.
- Active and past-due Premium (grace) subscriptions are still blocked from a second checkout with 409.
- Account deletion expires open Checkout Sessions before canceling a subscription; abandoned sessions are also closed for customers with no active subscription. A failed Stripe cancel still blocks deletion with 502.
- A declined first payment is now stored as `subscription_status = incomplete` (not `past_due`); real past-due Premium grace still uses `past_due`.
- Late events for an older subscription (`subscription.deleted` / ended status, or `invoice.payment_failed` for a different subscription id) are ignored so they cannot overwrite a newer active subscription.

Automated regression tests added in `worker/test/stripe.test.js` (32 tests pass; full API suite 92 tests pass) cover declined payments, abandoned sessions, retry cleanup order, cleanup failure, past-due grace blocking, deletion with incomplete checkout, abandoned-session deletion, best-effort cleanup failure on no-subscription accounts, and stale old-subscription events.

## Cleanup and final production state

- All test accounts deleted through `DELETE /api/account` (`y1`, `f1`, `tc1`, `m1`, `d1`); `d1` needed the Checkout Session expiry described above. Final D1 counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `billing_events` 0, `stripe_events` 0, `rate_limits` 0. Older `ops_events` rows before this window remain; test-window billing/email ops rows were removed.
- Stripe test clock `clock_1Ur4MLCn5wbftOmIP8FCBrKH` deleted; all test customers (`cus_...` for `m1`, `y1`, `d1`, `tc1`, `f1`) deleted; no test subscriptions remain.
- Worker secrets deleted: `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`. Remaining Worker secrets: `RESEND_API_KEY`, `REMINDER_SIGNING_KEY`. `ALLOW_LIVE_PAYMENTS` was never set.
- Final `/api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- Final `/api/billing/config`: `configured:false`, `paymentsEnabled:false`, `mode:"off"`, display monthly $7.99 / yearly $59.
- Retained in **Stripe test mode only** (all `livemode:false`): product `WIASTRO Premium`, both prices, webhook endpoint `we_1Ur4BaCn5wbftOmIfgCvpd0X` (later deleted and replaced by `we_1Ur4rYCn5wbftOmIE0IN17Nv` for the regression rerun; both test mode only), default portal configuration. No live Stripe resource was changed.
- Freebuff project secret `STRIPE_SECRET_KEY` still holds the owner-saved test key; the owner should remove or replace it with a restricted `rk_test_...` key. The earlier live keys should be rolled in the Stripe dashboard if not done already.

## Regression rerun after the fix — 27 December 2026

Code commit `ef4fa3e` was deployed to production Worker `wiastro-api-prod` version `e974e8e8-d2a0-400c-9976-bab191efc3ba`. CI run `52028277442` for `ef4fa3e` completed **success** on attempt 2 after attempt 1 failed only in the unrelated E2E `antiRepeat.spec.js` timing check (history length 19 vs 24); the rerun passed. A fresh test-mode window was opened with the test key only (`ALLOW_LIVE_PAYMENTS` unset). The old test webhook endpoint was deleted and replaced by `we_1Ur4rYCn5wbftOmIE0IN17Nv` (same URL, same 7 events, `livemode:false`) to obtain a new signing secret, which was written straight to the Worker. No live key or live resource was used.

Fresh test accounts: `chasetomseth+wiastro-test-{r2m,r2y,r2d,r2del,r2tc,r2f}@gmail.com`. All were deleted after the run.

| # | Rerun result | Evidence |
|---|---|---|
| 1 | **Passed** | `r2m` monthly Checkout `cs_test_a06Tt06ZyJU4InJnHmVl8bAebJkHlPhj2V7A5Pa5kk6nj8nDtBXUl0fTMU`, card `4242...`; redirect to thank-you; active monthly Premium, period end 2027-01-27. |
| 2 | **Passed** | `r2y` yearly Checkout `cs_test_a0XetbpL4aGDc0WR1GBjLhQlAJSWQRJYMkVrEZ56TJmUvrZrQ9JR9GH2nK`, card `4242...`; active yearly Premium; charge `ch_3Ur4swCn5wbftOmI1jGqGtYh` amount 5900 USD. |
| 3 | **Passed; defect fixed** | `r2d` and `r2del` paid with declined card `4000 0000 0000 0002`: Checkout showed “Your card was declined”, accounts stayed `plan:free`, and status was now **`incomplete`** (not `past_due`). `r2d` retried checkout: `POST /api/billing/checkout` returned 200 (no 409); Stripe showed the old session expired and the old subscription `incomplete_expired`; the retry payment with `4242...` activated Premium. `r2del` deleted the account directly: `DELETE /api/account` returned 200; its open Checkout Session was expired, its incomplete subscription was `incomplete_expired`, and the user row was removed. No duplicate active subscription or duplicate charge. |
| 4 | **Passed** | Real `checkout.session.completed` webhooks activated `r2m`/`r2y`/`r2d` to `plan:premium`, `status:active`. |
| 5 | **Passed** | Hosted portal for `r2m` showed WIASTRO Premium $7.99 due Jan 26, 2027, Visa ••••4242, **Cancel plan** and **Change payment method**. |
| 6 | **Passed** | Stripe API `POST /v1/subscriptions/{id}` with `cancel_at_period_end=true` on `sub_1Ur4sfCn5wbftOmI7yac7C7T` returned 200; webhook synced `cancelAtPeriodEnd:true`, account stayed active Premium. |
| 7 | **Passed** | Immediate Stripe cancel of `sub_1Ur4sfCn5wbftOmI7yac7C7T` returned 200 canceled; webhook set `plan:free`, `premium:false`, `status:canceled`. |
| 8 | **Passed** | Canceled `r2m` started a new monthly Checkout `cs_test_a0e1793A0CBtCYYM3wtKFXNPLuGz8ZJ56ruHmSUK3KWlBHuGSsxrK906Tk`, paid with `4242...`, and became active Premium with new period end 2027-01-27. |
| 9 | **Passed** | `r2tc` on test clock `clock_1Ur4wPCn5wbftOmIOF7cyp7v`: initial payment succeeded; default payment method changed to `pm_card_chargeCustomerFail` (••••0341); clock advanced 40 days; renewal invoice `in_1Ur4x9Cn5wbftOmIvWvlZp50` was `open`, `attempted:true`; `invoice.payment_failed` set `past_due`; plan stayed `premium:true` in grace. |
| 10 | **Passed** | `pm_card_visa` attached and set as default; invoice `in_1Ur4x9Cn5wbftOmIvWvlZp50` paid; `invoice.paid` webhook synced `status:active`, `premium:true`, warning cleared. |
| 11 | **Passed** | Signed duplicate event `evt_test_r2_dup_<unix>`: first `200 {"received":true}`, second `200 {"received":true,"duplicate":true}`. |
| 12 | **Passed** | Signed newer `evt_test_r2_new_<unix>` → received; older `evt_test_r2_old_<unix>` with `cancel_at_period_end=true` → `200 {"received":true,"stale":true}`; `r2m` stayed `cancelAtPeriodEnd:false`. |
| 13 | **Passed** | `DELETE /api/account` for active Premium `r2m` returned 200; Stripe subscription `sub_1Ur4vlCn5wbftOmIE2rCnRuM` became `canceled`; `r2m` user row count 0. |
| 14 | **Passed** | Active Premium `r2f`: invalid test key on Worker → `DELETE /api/account` returned 502, account still existed Premium, `billing_events` recorded `account.delete.cancel-failed` status 401; original test key restored, health returned to test mode, portal returned 200; `r2f` then deleted normally (200) and subscription `sub_1Ur50SCn5wbftOmIo6gfMCDi` became canceled. |
| 15 | **Passed (API)** | Free `r2f`: insights 403 `premium_required`; save premium program `deep-focus` 402 `premium_required`. |
| 16 | **Passed (API)** | Active Premium `r2y`: insights 200; save `deep-focus` 200 `{ok:true,version:1}`. |
| 17 | **Passed (unit)** | `worker/test/stripe.test.js` 24→32 tests passed (full API suite 92 passed), including live-key guard `live-blocked` for `sk_live_`/`rk_live_` without `ALLOW_LIVE_PAYMENTS=true`. No live key was used. |
| 18 | **Passed** | Wrong `Stripe-Signature` v1 → 400 `Invalid webhook signature.`; no event stored. |
| 19 | **Passed** | `r2y` charge `ch_3Ur4swCn5wbftOmI1jGqGtYh` (5900 USD): partial refund 100 (`re_3Ur4swCn5wbftOmI1PQF3bC2`) recorded `refund.partial`, kept Premium active; remaining refund 5800 (`re_3Ur4swCn5wbftOmI1bdIiLyx`) made charge `amount_refunded:5900`, `refunded:true`, recorded `refund.completed`, canceled subscription `sub_1Ur4swCn5wbftOmIxQ9BDfy0`, set `plan:free`, `status:canceled`. |
| 20 | **Manual process — not automated** | Same refund + cancel path passed in row 19. Owner must still confirm the written 30-day money-back support process. |

**Extra abandoned-session check (part of the fix):** `r2f` started two monthly Checkouts in a row before paying. Stripe showed the first session `cs_test_a060ETvTugbmejIbs4Z2Ax0xBRpfpMTiIsmQa77XVmMcGsC3G62SfXqYuM` as `expired`, the second `cs_test_a0oS5POUBfkMEYA7j2HRXnwSl0cAuQRBZwjNl71hYm7FN8Y1p0UpOrkoG2` as `open`, and no subscription existed until the second was paid. Paying the second with `4242...` activated Premium with one subscription.

**Rerun cleanup and final state (27 December 2026):** all 6 test accounts deleted; test clock `clock_1Ur4wPCn5wbftOmIOF7cyp7v` deleted; all 5 test customers deleted; D1 final counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `billing_events` 0, `stripe_events` 0, `rate_limits` 0 (only 46 older pre-window `ops_events` remain). Worker secrets `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` deleted; remaining Worker secrets are `RESEND_API_KEY` and `REMINDER_SIGNING_KEY`. Final `/api/health`: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. `/api/billing/config`: `configured:false`, `paymentsEnabled:false`, `mode:"off"`. The test-mode webhook endpoint `we_1Ur4rYCn5wbftOmIE0IN17Nv` remains enabled in Stripe test mode only (`livemode:false`) and is documented as test-only.

## Remaining launch requirements

1. Owner confirms the 30-day money-back support process and response targets (row 20).
2. Owner replaces/removes the saved test key and rolls the accidentally saved live keys.
3. Gate 1 is complete for **test mode only**, including the declined-checkout fix and regression rerun. Live payments remain off and need all Gate 8 approvals, live keys and `ALLOW_LIVE_PAYMENTS=true` set separately with explicit owner approval.
4. Gates 2–8 remain open as listed in `docs/PHASE11_OWNER_CHECKLIST.md` and `LAUNCH_READINESS.md`. Next step: Gate 2 (real-mailbox email acceptance).

## Third test-mode window — 1 January 2027

Owner approved a temporary test-mode window on the production Worker and supplied the webhook signing secret. Mode: **Stripe test mode only** (`sk_test_...` key, `ALLOW_LIVE_PAYMENTS` never set). Test accounts: `chasetomseth+wiastro-test-v3{m1,y1,d1,tc1,f1}@gmail.com`. Fresh test clock `clock_1UtBSyCn5wbftOmINT18VLrt`. All 20 matrix rows passed. Payments are off again and all test data was removed.

**Method note:** the hosted Checkout payment form could not be submitted in the automated browser because Stripe showed an hCaptcha challenge. Checkout Sessions were created by the app and the hosted page showed the correct product and price (`$7.99/month`; session `amount_total` 799 monthly, 5900 yearly). Subscription payments were then completed through Stripe's test API on the same app-created customers. Every plan change came from real Stripe webhook events except the signed test events in rows 11 and 12. The real `checkout.session.completed` path was covered by the 26–27 December run and the mocked tests; it did not fire in this window.

| # | Result | Evidence |
|---|---|---|
| 1 | **Passed with note** | `m1`: Checkout Session `cs_test_a00KRF2TrloiRhDe6wf0WukfOvIIm1MJMKhnO9zknZ2IQY2gES91sEL0Cq` (799 USD/month), hosted page showed WIASTRO Premium $7.99/month. Session expired; monthly subscription `sub_1UtBOyCn5wbftOmIdw7cVwiw` paid via test API; real webhooks activated Premium (active, monthly, period end 2027-02-01). |
| 2 | **Passed with note** | `y1`: Checkout Session `cs_test_a0n2Mvncd1axm7oYzZI573qgBDsUegLsKMBLnVAHwHnGpm2OeyfBDbFSE` amount 5900 USD/year. Yearly subscription `sub_1UtBPnCn5wbftOmIk0Kko0ACo` active, price `price_1Ur4BaCn5wbftOmIk08GX8JY`, amount 5900, interval year; Premium active, period end 2028-01-01. |
| 3 | **Passed** | `d1`: Checkout Session `cs_test_a0VhRUmlxFfM2bXHIEcdOXT7zmn4lExZxo8uf6zhWylhEwArXIy5JGm1Yw`; declined card token `tok_chargeCustomerFail` created incomplete subscription `sub_1UtBPrCn5wbftOmIOP38f3sY` with failed invoice; account stayed `free`, status `incomplete`. Retry checkout returned HTTP 200; expired retry session moved status to `incomplete_expired`. |
| 4 | **Passed** | Real `customer.subscription.created` and `invoice.paid` webhooks set `plan:premium`, `status:active`, interval and period end for `m1` and `y1`. |
| 5 | **Passed** | `/api/billing/portal` returned a `billing.stripe.com` session. Hosted portal showed WIASTRO Premium $7.99 due Feb 1, 2027, Visa ••••4242, **Cancel plan**, **Pause plan** and **Change payment method**. |
| 6 | **Passed** | Stripe API `cancel_at_period_end=true` on `sub_1UtBOyCn5wbftOmIdw7cVwiw`; real `customer.subscription.updated` set `cancelAtPeriodEnd:true`; Premium stayed active. |
| 7 | **Passed** | Immediate cancel of `sub_1UtBOyCn5wbftOmIdw7cVwiw`; real `customer.subscription.deleted` set `plan:free`, `premium:false`, `status:canceled`. |
| 8 | **Passed** | Canceled `m1` started a new monthly Checkout (HTTP 200, `cs_test_a0FdvIOrikPppTd9ZlzXowr82I1GEeM9qziv1rpnX74qGbz0ORhVvg7Ml6`); new subscription `sub_1UtBR2Cn5wbftOmIG95Ss27i` active; Premium active again with period end 2027-02-01. |
| 9 | **Passed** | `tc1` on test clock: initial invoice `in_1UtBTYCn5wbftOmImPUSd5Yv` paid; default payment method changed to failing card; clock advanced 40 days; renewal invoice `in_1UtBTkCn5wbftOmI37ooJU26` open, attempted 4 times; real `invoice.payment_failed` set `past_due`; Premium stayed `true` in grace. |
| 10 | **Passed** | Valid card added; renewal invoice paid; real `invoice.paid` synced `status:active`, `premium:true`, warning cleared. |
| 11 | **Passed** | Signed duplicate event `evt_test_r3_dup_<unix>`: first `200 {"received":true}`, second `200 {"received":true,"duplicate":true}`. |
| 12 | **Passed** | Signed newer event `evt_test_r3_new_<unix>` → received; older `evt_test_r3_old_<unix>` with `cancel_at_period_end=true` → `200 {"received":true,"stale":true}`; `m1` stayed `cancelAtPeriodEnd:false`. |
| 13 | **Passed** | `DELETE /api/account` for active Premium `m1` returned 200; Stripe subscription `sub_1UtBR2Cn5wbftOmIG95Ss27i` became `canceled`; user row count 0. |
| 14 | **Passed** | Active Premium `f1` (`sub_1UtBUgCn5wbftOmI6LBUjhfX`): invalid test key on Worker → `DELETE /api/account` returned 502, account stayed Premium; original test key restored, health returned to test mode, portal returned 200; then normal delete returned 200 and subscription became `canceled`. |
| 15 | **Passed (API)** | Free `d1`: insights 403 `premium_required`; save premium program `deep-focus` 402 `premium_required`. |
| 16 | **Passed (API)** | Premium `y1`: insights 200; save `deep-focus` 200 `{ok:true,version:1}`. |
| 17 | **Passed (unit)** | `worker/test/stripe.test.js` 32/32 passed, including `live-blocked` for live keys without `ALLOW_LIVE_PAYMENTS=true`. No live key used. |
| 18 | **Passed** | Wrong `Stripe-Signature` v1 → 400 `Invalid webhook signature.` |
| 19 | **Passed** | `y1` charge `ch_3UtBPoCn5wbftOmI1uXTKVH4` (5900 USD): partial refund 100 (`re_3UtBPoCn5wbftOmI17n2X81Z`) kept Premium active (`refund.partial`); remaining 5800 (`re_3UtBPoCn5wbftOmI1jStSoVH`) made charge `amount_refunded:5900`, `refunded:true`; subscription `sub_1UtBPnCn5wbftOmI0Kko0ACo` canceled; account `plan:free`, `status:canceled` (`refund.completed`). |
| 20 | **Manual process — not automated** | Same refund and cancel path passed in row 19. Owner must still confirm the written 30-day money-back support process. |

**Cleanup and final production state (1 January 2027):** all 5 test accounts deleted through `DELETE /api/account`; test clock and all 5 test customers deleted; test-window D1 rows removed (`billing_events` 0, `stripe_events` 0, `rate_limits` 0; test-window billing and email `ops_events` rows removed). One pre-existing account (`wiastromindtrainer@gmail.com`) and its data were left untouched. Worker test secrets `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` deleted; remaining secrets: `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY`, `RESEND_API_KEY`; `ALLOW_LIVE_PAYMENTS` was never set. Final `/api/health`: `{"ok":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`; `/api/billing/config`: `configured:false`, `paymentsEnabled:false`, `mode:"off"`. All charges in this window were `livemode:false` test-mode charges; 0 live-mode charges. Test product, both test prices, test webhook `we_1Ur4rYCn5wbftOmIE0IN17Nv` and portal configuration remain in test mode only. Gate 8 stays open for the owner's live-payments decision.

## Fourth test-mode window — hosted Checkout form verification (1 January 2027)

At the owner's request, the real hosted Checkout form was verified end to end in test mode without using the direct Stripe API to complete the payment. Mode: **Stripe test mode only** (`sk_test_...`, `ALLOW_LIVE_PAYMENTS` never set). Test account: `chasetomseth+wiastro-test-v4hc@gmail.com`. Payments are off again and all test data was removed.

**Method:** The test secrets and `PAYMENTS_ENABLED=true` were applied to the production Worker. `/api/health` showed `paymentsMode:"test"`. In the cloud browser the test account completed the normal setup flow, opened the Premium page, and clicked **Subscribe monthly — $7.99**. The app created Checkout Session `cs_test_a0LPbalse0oCCI7QoqeT2mKyp6NJkAXSharvc6sdWmV5URe6S3mNdrpBky` and redirected to the Stripe-hosted Checkout page. The hosted page showed "Subscribe to WIASTRO Premium", "$7.99 per month" and the card form. The card form was filled in the browser with test card `4242 4242 4242 4242`, expiry `12/34`, CVC `123`, ZIP `83702` and name `Wiastro Checkout Test`, then submitted on the hosted page. No Stripe API call was used to confirm or complete the payment. The first submit showed a Link phone validation message because "Save my information for faster checkout" was checked; after that the hosted form submitted and the browser redirected to `https://app.wiastro.com/premium/thank-you?session_id=cs_test_a0LPbalse0oCCI7QoqeT2mKyp6NJkAXSharvc6sdWmV5URe6S3mNdrpBky`. The hCaptcha widget was present in the hosted page and did not stop the test-mode payment. Automated submission succeeded, so no manual step was needed.

**Result: Passed.**

- Hosted Checkout page: "Subscribe to WIASTRO Premium", "$7.99 per month", Sandbox (test) page, card form.
- Thank-you page: "Thank you", "Your Premium access is confirmed by the server", "Welcome to Premium, Wiastro Checkout Test."
- Checkout Session: `status: complete`, `payment_status: paid`, `mode: subscription`, `amount_total: 799`, `currency: usd`, `livemode: false`, customer `cus_Vv4KEFnX6RvtLr`, subscription `sub_1UtEHCCn5wbftOmIHu0jsQCx`.
- Subscription: `active`, price `price_1Ur4BaCn5wbftOmI46TW11EC`, amount 799, interval month, `livemode: false`.
- Charge `ch_3UtEHCCn5wbftOmI0AYr99O0`: 799 USD, `paid: true`, `status: succeeded`, `livemode: false`. Invoice `in_1UtEHCCn5wbftOmIqdfyElrB`: `paid`, 799 USD, `livemode: false`.
- Real webhook events processed: `customer.subscription.created` (`evt_1UtEHFCn5wbftOmIyyxUNwvB`), `customer.subscription.updated` (`evt_1UtEHFCn5wbftOmIuIJUNRXD`), `invoice.paid` (`evt_1UtEHFCn5wbftOmIDOAs1N14`), `checkout.session.completed` (`evt_1UtEHFCn5wbftOmIIySa3LFg`), and `customer.subscription.deleted` during cleanup.
- `/api/billing/status`: `plan: premium`, `premium: true`, `mode: test`, `subscription.status: active`, `interval: monthly`, `currentPeriodEnd: 2027-02-01T22:26:22.000Z`, `hasCustomer: true`, `canManage: true`.
- D1 before cleanup: test user row had `plan: premium`, `subscription_status: active`, `subscription_interval: monthly`, customer and subscription ids stored; `billing_events` recorded `checkout.created` and `subscription.synced` active.

**Cleanup and final production state:** Test account deleted through `DELETE /api/account` (HTTP 200). Test customer `cus_Vv4KEFnX6RvtLr` deleted in Stripe test mode; subscription `sub_1UtEHCCn5wbftOmIHu0jsQCx` ended as `canceled`. Test-window D1 rows removed. Final counts: `users` 1, `user_data` 1, `sessions` 1, `email_tokens` 2, `billing_events` 0, `stripe_events` 0, `rate_limits` 0, `ops_events` 69; only the pre-existing account `wiastromindtrainer@gmail.com` remains. Worker test secrets `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` deleted; remaining secret names: `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY`, `RESEND_API_KEY`; `ALLOW_LIVE_PAYMENTS` was never set. Final `/api/health`: `paymentsMode:"off"`, `paymentsConfigured:false`, `paymentsEnabled:false`. `/api/billing/config`: `mode:"off"`, `configured:false`, `paymentsEnabled:false`. No live-mode Stripe call or object was made in this window. Cleanup order note: the test customer was deleted before the account delete, so the account cleanup logged one non-blocking checkout-cleanup warning; account deletion still returned 200 and all test rows were removed.
