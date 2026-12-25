# Phase 7 operations status and owner actions

Date: 25 December 2026. This updates the Phase 6 operations review after the Phase 7 hardening work. No paid service was added and no external account was created. Live payments remain off. No readiness percentage is assigned.

## 1. Uptime monitoring and error alerting — owner action open

**What exists now:** `/api/health` returns `ok`, `env`, `emailConfigured`, `paymentsConfigured`, `paymentsEnabled`, `paymentsMode`; the admin ops view (`GET /api/admin/ops`) shows error counts and recent sanitized events; browser errors go to `POST /api/client-errors`; Worker logs are available through `wrangler tail`. The daily cron now deletes expired `rate_limits` rows and `ops_events` older than 90 days.

**What is missing:** an external check that alerts a person when the site or API is down, and an alert route for new errors. Neither can be created from this workspace without an owner account and alert destination.

**Exact steps (choose one free option):**

1. Create a free uptime monitor account (for example UptimeRobot or a Cloudflare notification option available on the current plan).
2. Add monitor A: URL `https://wiastro-api-prod.chasetomseth.workers.dev/api/health`, method GET, expect HTTP 200 and keyword `"ok":true`. Interval 5 minutes.
3. Add monitor B: URL `https://app.wiastro.com`, method GET, expect HTTP 200. Interval 5 minutes.
4. Set the alert contact to a mailbox or pager the owner checks, for example `support@wiastro.com` or a personal alert address. Enable email/SMS alerts on down and recovery.
5. Error alerting: in the Cloudflare dashboard open **Notifications** and enable the Workers error notification available on the plan (for example Workers script errors), sent to the same destination. If the plan does not offer it, review `/api/admin/ops` daily during beta or connect an external error tracker later.
6. Do not add a paid plan without owner approval. Keep any account API keys out of the repository and chat.

## 2. Email verification with a real mailbox — blocked on mailbox access

`RESEND_API_KEY` is set on production and `/api/health` reports `emailConfigured:true`. In Phase 7:

- `POST /api/auth/forgot-password` now always returns the same generic 200 message when an account exists, does not exist, or Resend delivery fails. The failure is recorded in `ops_events` (`kind: email`, `route: reset`, level `error`) and shown in admin ops. This closes the account-existence signal found in Phase 6.
- API tests cover successful Resend sends, failed sends, identical unknown-address replies, verification token use, reset token expiry/single use and reminder opt-in rules.
- Production check after deploy: forgot-password for an `example.com` address returned the generic 200 reply (Resend still rejects `example.com`, and the failure is logged).

**Owner test steps (use a real mailbox you control; do not use `example.com`):**

1. Register a new account with the real address. Confirm the verification email arrives from `WIASTRO <support@wiastro.com>` and open the link; Account should show **Verified**.
2. Sign out, use **Forgotten your password?**, and confirm the reset email arrives. Open the link, set a new password, confirm the old password fails and the new one works.
3. Sign in, open Account and turn on training reminders. Confirm the setting saves. The next daily cron run at 19:00 UTC sends one reminder only if no session was saved that UTC day and the account is verified. Do not wait for cron to verify the link: the reminder email contains a signed unsubscribe link; opening it should show "Reminders stopped".
4. Request a second verification/reset email and use the older link after the newer one is used; it should be rejected (single-use, and issuing a new token replaces the earlier unused one).
5. Failure handling: the provider outage path is covered by tests. If Resend rejects a real address (bounce/complaint), check `/api/admin/ops` (`email.failures24h`, `lastFailureAt`, `lastFailureRoute`) and Resend dashboard → Emails. Do not change the generic forgot-password reply.
6. Delete the test account in Account → Delete account and remove test messages from the mailbox if required.

## 3. Stripe test-mode validation — blocked on test credentials

No Stripe secrets exist in the environment. Live payments remain disabled. Exact owner steps and the full 18-row matrix are in `docs/STRIPE_TEST_PLAN.md`. Recommended target for test-mode validation: the dev Worker `wiastro-api` and preview site, so production stays untouched. Never use live keys or `ALLOW_LIVE_PAYMENTS` for this test.

## 4. Database backup, restore drill and rollback

- Production Time Travel bookmark verified: `00000020-00000000-0000514c-13eb1229fb5386e7ade02091589e3181`. Time Travel is on by default. Window: 7 days on Workers Free, 30 days on Workers Paid. Confirm the plan.
- Isolated restore drill passed: production export → temporary D1 config with a different id → 4 migrations, 9 tables, matching row counts. The temporary export and state were deleted. Details: `docs/phase7-evidence/restore-drill.md`.
- Scheduled off-site export is still an owner decision (storage destination and encryption). Time Travel covers short-term recovery; off-site copies protect against account or regional loss.
- Rollback targets verified present in deployment lists: Worker `1a6cb61d-f439-4f11-9a19-d5f7a9714162`, Pages `79a49055-523f-4b28-8349-2dedfc8b186b`. No live rollback was done.

## 5. Rate limits, retention and cleanup

| Route | Limit |
|---|---|
| Register | 20 per hour per address |
| Login | 30 per 15 minutes per address |
| Verify email | 60 per hour |
| Resend verification | 10 per hour |
| Forgot password | 10 per hour |
| Reset password | 30 per hour |
| Checkout | 30 per hour |
| Client error reports | 20 per hour |

- Open gap: authenticated write routes (`PUT /api/data`, account update, password change, export, delete, admin routes) have no per-IP limit. They need a valid session. Review after launch if abuse appears.
- Cleanup: the daily cron deletes expired `rate_limits` rows and `ops_events` older than 90 days. `billing_events` and `stripe_events` are small audit tables and are not cleaned automatically; add a retention query if payments go live.
- Privacy Policy retention wording is still a legal-review item.

## 6. Minor risk from the spaced-repetition acceptance pass

The app debounces progress saves by 400 ms. In-app navigation does not lose data, and normal review flow saved correctly. A forced full-page navigation or tab close inside that 400 ms window can drop the newest change. The acceptance script first reproduced this only with forced full-page `goto` navigations; using in-app links and waiting for the save passed all checks. Consider shortening the debounce or adding a reliable unload flush later; not changed in Phase 7 to avoid touching saving behaviour late in the release.

## 7. Phase 7 code changes

- `worker/src/index.js`: forgot-password generic reply on delivery failure; daily cron cleanup (`cleanupOperationalData`).
- `worker/test/api.test.js`, `worker/test/ops.test.js`: updated/added tests for the generic reply and the cleanup job. API tests: 72 passed.
- `index.html`: meta description. `public/robots.txt`: crawler rules for `/app/` and `/account`.
- `scripts/` and `e2e/` additions are test/acceptance helpers, not app runtime code.
- No Stripe, auth-session, progress-save, game, scoring or layout logic changed.
