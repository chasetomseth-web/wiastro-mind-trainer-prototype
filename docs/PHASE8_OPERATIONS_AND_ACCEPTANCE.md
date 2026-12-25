# Phase 8 payment, email and production monitoring status

Date: 25 December 2026. Live payments stay disabled. No external account was created and no credential was added by the build team. No readiness percentage is assigned.

## 1. Payment validation (Stripe test mode)

**Status: not run. Blocked on owner Stripe test credentials.**

Evidence from the production API on 25 December 2026:

```json
{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}
```

- No `STRIPE_*` variables exist in this workspace.
- `PAYMENTS_ENABLED` is not set and `ALLOW_LIVE_PAYMENTS` is not set.
- The 18-row Stripe test matrix is written in `docs/STRIPE_TEST_PLAN.md`. It covers monthly $7.99, annual $59, successful checkout, failed checkout, failed renewal, billing portal, cancel at period end, expiration, reactivation, recovery, duplicate/out-of-order webhooks, account deletion with an active subscription, webhook signature rejection, live-key guard and Premium activation/removal.
- Existing automated coverage: 15 mocked Stripe API tests pass as part of the 72 API tests. Mocked tests do not prove a real Stripe test-mode checkout, webhook signature or billing portal.
- Premium access activation and removal have been verified in the app only through mocked API tests and the free-access gates (free accounts are blocked from premium programs, insights and long workouts; API returns 403/402). They have not been exercised through a real Stripe subscription.

### Owner actions required

1. In Stripe **Test mode**, create `WIASTRO Premium` with monthly $7.99 USD and annual $59.00 USD recurring prices. Copy the two `price_...` ids.
2. Create a test webhook endpoint for the chosen environment with `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid` and `invoice.payment_failed`. Copy the `whsec_...` secret.
3. Save `STRIPE_SECRET_KEY` (test key `sk_test_...`), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY` and `STRIPE_PRICE_YEARLY` on the dev Worker (recommended, with the preview site) or the production Worker for a short test window. Use the steps in `docs/STRIPE_TEST_PLAN.md`. Never paste secrets into chat or a file.
4. Set `PAYMENTS_ENABLED=true` only for the test window. Never set `ALLOW_LIVE_PAYMENTS` or a live key during validation.
5. Tell the build team when the variables are saved so the test matrix can be executed and recorded.
6. After validation, set `PAYMENTS_ENABLED=false` (or remove it) so checkouts close again. Live keys and a public launch need separate explicit approval.

## 2. Email validation (real mailbox)

**Status: real-mailbox acceptance not run. Blocked on an authorized mailbox.** `RESEND_API_KEY` is set on production and `/api/health` reports `emailConfigured:true`. Automated tests cover token use, expiry, single use, resend limits, reminder consent and generic replies. Those tests do not prove real inbox delivery. No delivery claim is made.

### Real-mailbox acceptance test (owner or approved tester)

Use a real mailbox you control; do not use `example.com` or a disposable address.

| # | Step | Expected result | Status |
|---|---|---|---|
| 1 | Register with the real address. | Account created; banner shows "Verify your email address." | Not run |
| 2 | Check the inbox and spam folder. | Message from `WIASTRO <support@wiastro.com>` with a verify link arrives. Record delivery time and mail headers. | Not run |
| 3 | Open the verify link. | Account shows **Verified**; banner disappears after reload. | Not run |
| 4 | Open the same verify link again. | Rejected as used or not valid; no second verification change. | Not run |
| 5 | Sign in, open Account and choose resend verification if shown, or request a new verification link in dev/test flow. | A new message arrives. Using the old verification link after a newer one was issued fails. | Not run |
| 6 | Wait past the 24-hour verification link lifetime (or use a token older than 24 hours from the test setup). | Link is rejected as expired; account stays unverified. | Not run (time-dependent) |
| 7 | Sign out and use **Forgotten your password?** with the real address. | Same generic success message appears; a reset message arrives. | Not run |
| 8 | Open the reset link, set a new password. | Success message; old password fails (401); new password signs in. | Not run |
| 9 | Repeat forgot-password with an unknown address and again with the real address while Resend is unavailable. | Same generic success message in all cases; no account-existence leak. Failures appear in `/api/admin/ops` and `ops_events`. | API tests pass; live real-mailbox check not run |
| 10 | Repeat a reset link after it was used, and request a newer reset link before using the older one. | Used and older links are rejected. | Not run |
| 11 | Sign in, turn on training reminders in Account, reload. | Setting persists. When the cron sends a reminder, the signed unsubscribe link opens without login and stops reminders. | Consent save covered by E2E; real delivery not run |
| 12 | Account recovery path: sign in, change password, sign out, sign in with the new password; then delete the account and try to sign in again. | New password works; deleted account cannot sign in (401); old session has no user. | Recovery steps covered by E2E; real-mailbox portion not run |
| 13 | Delete the test account and remove or archive test messages as needed. | Account deleted; no production test data remains. | Not run |

### Owner actions required

1. Provide access to a real mailbox or run rows 1–13 yourself and record the dates, inbox/spam result and any Resend dashboard errors.
2. Confirm the Resend sending domain and `support@wiastro.com` sender are verified.
3. If any message does not arrive, check Resend dashboard → Emails and `/api/admin/ops` (`email.failures24h`, `lastFailureAt`, `lastFailureRoute`).

## 3. Production monitoring and backups

### What exists today

- **Health endpoint:** `GET /api/health` returns `ok`, `env`, `emailConfigured` and the payment flags. Production status on 25 December 2026: `ok:true`, `env:"production"`, `emailConfigured:true`, payments off.
- **Error reporting:** browser errors go to `POST /api/client-errors` (sanitized, caps per session); the app has a render error boundary. Worker errors are written to `ops_events`; admin-only `GET /api/admin/ops` shows counts and recent sanitized events. `wrangler tail` shows live Worker logs.
- **Data hygiene:** daily cron at 19:00 UTC sends reminders and deletes expired `rate_limits` rows and `ops_events` older than 90 days. `billing_events` and `stripe_events` are small audit tables and are not cleaned automatically.
- **Backup:** Cloudflare D1 Time Travel is on. Production bookmark `00000020-00000000-0000514c-13eb1229fb5386e7ade02091589e3181` was verified in Phase 7; the isolated restore drill passed (`docs/phase7-evidence/restore-drill.md`). Time Travel window is 7 days on Workers Free and 30 days on Workers Paid; confirm the plan.
- **Runbook:** `docs/RUNBOOK.md` covers health checks, logs, Resend/Stripe checks, Time Travel restore, manual export, Worker/Pages rollback and incident steps.

### What is missing (owner action)

1. **External uptime monitoring:** no monitor or alert destination exists. In a free monitor account (or a Cloudflare notification available on the current plan), add:
   - `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` every 5 minutes, expect HTTP 200 and keyword `"ok":true`.
   - `https://app.wiastro.com` every 5 minutes, expect HTTP 200.
   - Alert to a mailbox the owner checks (for example `support@wiastro.com` or a personal alert address) on down and recovery.
2. **Error alerting:** enable the Cloudflare Workers error notification available on the current plan and send it to the same destination. Until then, review `/api/admin/ops` daily during beta. Do not add a paid plan without owner approval.
3. **Scheduled off-site database export:** choose an encrypted storage destination and schedule a periodic D1 export. Time Travel alone does not protect against account or regional loss.
4. **Retention decisions:** confirm retention for `ops_events`, `rate_limits`, `billing_events`, `stripe_events`, Cloudflare logs/backups, Resend logs and Stripe records with the legal review.
5. **Authenticated write-route rate limits:** authenticated write routes (`PUT /api/data`, account update/password/export/delete, admin routes) still have no per-IP limit. Review after launch if abuse appears.
6. **Live payment audit cleanup:** add a retention query for `billing_events` / `stripe_events` before payments go live.

## 4. External services and approvals required

| Item | Needed from owner | Blocking what |
|---|---|---|
| Stripe test-mode prices, test key and webhook secret | Create in Stripe Test mode and save as Worker secrets/vars | Real payment matrix and Premium activation/removal through Stripe |
| Real mailbox access | Run the 13-row email acceptance test or provide access | Email delivery claim |
| Uptime monitor and alert destination | Create monitor/notification and provide destination | External downtime alerts |
| Off-site backup destination | Choose storage and encryption | Scheduled off-site exports |
| Written approval for live keys / `ALLOW_LIVE_PAYMENTS` | Explicit owner approval after test-mode validation | Any real payment |
| Lawyer review of the adopted legal policies | Qualified US/Canada counsel | Paid public launch |
| Psychology/education review of content | Qualified reviewer | Paid public launch |
| Physical device and screen-reader testing | Someone with real devices/assistive tech | Full accessibility sign-off |
| Public launch announcement | Explicit owner approval | Launch |
