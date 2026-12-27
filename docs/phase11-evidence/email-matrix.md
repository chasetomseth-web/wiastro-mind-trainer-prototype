# Real-mailbox email acceptance — evidence (Gate 2)

Date: 27 December 2026
Test window: 01:49–02:40 UTC (6:49–7:40 PM local time for the owner)
Target: production API `wiastro-api-prod` and `https://app.wiastro.com`
Result: **Passed.** All 9 test messages were delivered and arrived in the owner's Inbox. All links, expiry checks, password recovery, reminder opt-out, moderation notice and rate limiting behaved as specified. No product defect was found, so no code change or deployment was made. Live payments stayed off.

## Test setup

- Owner-controlled inbox: `wiastromindtrainer@gmail.com` (Gmail).
- Throwaway test account: `wiastromindtrainer+wiastro-test@gmail.com` (`WiAstro Gate 2 Test`).
- Throwaway moderation admin: `wiastromindtrainer+wiastro-admin@gmail.com`, promoted to `admin` only for the notice test.
- Production sender: `WIASTRO <support@wiastro.com>`, configured by `EMAIL_FROM`; `GET /api/health` returned `emailConfigured:true`, `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- The production Resend key is send-only. The assistant could not list messages through the Resend API; the owner checked the Resend dashboard and reported all 9 test messages as **delivered**.
- Reminder test used one owner-approved one-off call of the production scheduled handler through `wrangler dev -c worker/wrangler.toml --env production --remote --test-scheduled` and `GET /__scheduled?cron=0+19+*+*+*`. No code or deploy change was needed. The handler logged `candidates 1, sent 1, skipped 0, failed 0`.
- No password, passkey, API key or link token is recorded in this file.

## Delivery results

All messages were plain text, sent from `WIASTRO <support@wiastro.com>`, and reported by the owner as **Inbox**. The Resend dashboard showed **delivered** for all 9.

| # | Message | Recipient | Sent (UTC) | Inbox/Spam | Resend |
|---|---|---|---|---|---|
| 1 | `Verify your WIASTRO email address` (registration) | test account | 01:49:16 | Inbox | Delivered |
| 2 | `Verify your WIASTRO email address` (resend) | test account | 01:49:19 | Inbox | Delivered |
| 3 | `Reset your WIASTRO password` (first request) | test account | 01:49:20 | Inbox | Delivered |
| 4 | `Reset your WIASTRO password` (second request, superseded the first) | test account | 01:49:20 | Inbox | Delivered |
| 5 | `Reset your WIASTRO password` (reissued after a token was exposed in chat) | test account | 02:01:00 | Inbox | Delivered |
| 6 | `Reset your WIASTRO password` (reissued again and used for the reset) | test account | 02:19:24 | Inbox | Delivered |
| 7 | `A short WIASTRO session today?` (reminder) | test account | 02:30:54 | Inbox | Delivered |
| 8 | `Verify your WIASTRO email address` (temporary admin registration) | temp admin | 02:31:30 | Inbox | Delivered |
| 9 | `WIASTRO community moderation decision` (reason and appeal test) | test account | 02:31:32 | Inbox | Delivered |

Owner report for the first four messages: both verification messages and both reset messages were in **Inbox**, from `WIASTRO <support@wiastro.com>`. Later reset, reminder, admin-verification and moderation messages were also reported in Inbox. The owner confirmed the Resend dashboard list showed all 9 messages as `delivered`.

## Acceptance matrix (`docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` rows 1–13 plus moderation)

| # | Step | Result | Evidence and notes |
|---|---|---|---|
| 1 | Register with the real address | **Passed** | `POST /api/auth/register` returned 201; user had `emailVerified:false`, `emailConfigured:true`, `emailSent:true`; first verification email arrived in Inbox. The registration banner was not separately screenshotted in this window. |
| 2 | Check inbox and spam | **Passed** | 9 messages delivered to Inbox; sender `WIASTRO <support@wiastro.com>`; subjects match `worker/src/email.js`; Resend dashboard shows all 9 as delivered. No test message was in Spam. |
| 3 | Open the verify link | **Passed** | Owner clicked the valid verification link; page showed "Your email address is verified."; database `email_verified = 1`. |
| 4 | Reuse the verify link | **Passed** | Owner clicked the same link again and the older/superseded verification link; page showed "That verification link is not valid or has expired." Direct API check of the superseded link returned 400. |
| 5 | Resend verification | **Passed** | `POST /api/auth/resend-verification` returned 200 and sent a second verification email. The earlier link stopped working; only the newest verification token was valid. |
| 6 | Expired verification link | **Passed** | A verification token with `expires_at` in the past was inserted for the unverified test account; `POST /api/auth/verify-email` returned 400 "That verification link is not valid or has expired." and `emailVerified` stayed false. Expiry was simulated in D1 instead of waiting 24 hours. |
| 7 | Forgot password | **Passed** | `POST /api/auth/forgot-password` returned 200 with the generic message; reset email arrived in Inbox. |
| 8 | Reset link and old-password check | **Passed with method note** | The real emailed reset link worked: `POST /api/auth/reset-password` returned 200; old password login returned 401; new password login returned 200; prior sessions were signed out. The owner did not complete the reset form in the UI; the assistant submitted the token from the actual emailed link to the production API. |
| 9 | Unknown address and failure visibility | **Passed for enumeration and error check; outage path not induced live** | Unknown address returned the same generic message as the real address. During the test window there were 0 `ops_events` rows with `kind='email'` and `level='error'`. `GET /api/admin/ops` returned `failures24h:17`, all from before this window (`lastFailureAt: 2026-12-26T17:12:43Z`, `lastFailureRoute:"verify"`). A live Resend outage was not created in production because that would require breaking the production key; failure handling is covered by automated tests. |
| 10 | Reused and older reset links | **Passed** | The used reset link returned 400 "That reset link is not valid or has expired."; the superseded older reset link returned 400 with the same message. Requesting a newer reset link removed the older unused reset token. |
| 11 | Reminder opt-in, delivery and unsubscribe | **Passed with method note** | Reminders were enabled with `PATCH /api/account {reminders:true}` and persisted on `GET /api/auth/me` (`remindersEnabled:true`). The one-off production scheduled run reported `candidates 1, sent 1, skipped 0, failed 0`; the reminder arrived in Inbox. The unsubscribe link from the reminder email returned HTTP 200 "Reminders stopped" and set `reminders_enabled=0`, `reminders_consent_at=NULL`. The owner did not click the Account checkbox or unsubscribe link in the UI; the assistant used the production API and the actual emailed unsubscribe link. |
| 12 | Account recovery path | **Passed** | Signed in (200), changed password (200), logged out, previous password failed (401), new password signed in (200); deleted account returned 200; deleted-account login returned 401; old session `GET /api/auth/me` returned `user:null`. |
| 13 | Delete test account and clean up | **Passed** | Both test accounts deleted through `DELETE /api/account` (200 each). Production D1 final counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `profiles` 0, `posts` 0, `comments` 0, `reports` 0, `moderation_actions` 0, `rate_limits` 0, `ops_events` 46 (the pre-window baseline), `billing_events` 0, `stripe_events` 0. Test-window `ops_events` rows were removed after evidence collection. |
| — | Moderation notice | **Passed** | Temporary admin account promoted by SQL; `POST /api/admin/moderation/users/<test-user>` with `restrict_user` and reason `Gate 2 test notice - reason check` returned 200. The email arrived in Inbox with subject "WIASTRO community moderation decision", action "Community posting restricted", the exact reason, and the 30-day appeal address `support@wiastro.com`. The test user was unrestricted immediately after; the temporary admin was deleted. |

## Other checks

- **Rate limiting:** forgot-password allowed 10 calls from the test IP in the hour; the 11th returned 429 "Too many tries. Wait a little, then try again." Other route limits (register, login, verify, resend, reset, community actions) remain covered by the existing API tests.
- **Branding:** all messages used `WIASTRO <support@wiastro.com>` and plain-text bodies; verification link uses `https://app.wiastro.com/verify-email`, reset link uses `https://app.wiastro.com/reset-password`, reminder uses `https://app.wiastro.com/app/workout?source=plan` and the production unsubscribe URL; moderation notice includes the reason and `support@wiastro.com`.
- **No defects found.** No code, configuration or deployment change was needed for Gate 2.
- **Limit:** Resend delivery status was checked visually in the owner's Resend dashboard, not through the API, because the production key is restricted to sending only.

## Cleanup and final production state

- Delete requests for both throwaway accounts returned 200 (`DELETE /api/account`); the test account was deleted with its current password after the password-change check.
- Test-window `ops_events`, `rate_limits` and `moderation_actions` rows were removed; all customer tables are back to 0 and `ops_events` is back to the 46 pre-window rows.
- Final `GET /api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- No Stripe secret or live payment setting was changed. Live payments remain off.
- Gate 2 is complete. Next gate: Gate 3 (monitoring and alerts), blocked on owner action.
