# Phase 6 launch operations review

Date: 25 December 2026. Scope: review of existing operational setup only. No production settings, secrets or infrastructure were changed. No readiness percentage is assigned.

Sources reviewed: `docs/RUNBOOK.md`, `DEPLOY.md`, `docs/STRIPE_TEST_PLAN.md`, `docs/STRIPE_SETUP.md`, `docs/BETA_PLAN.md`, `LEGAL_REVIEW.md`, `LAUNCH_CHECKLIST.md`, `worker/wrangler.toml`, `worker/src/index.js`, `src/monitor.js`, `.github/workflows/*.yml`, `src/LegalPages.jsx`.

## Critical launch blockers

1. **Legal pages are unreviewed drafts and business identity is missing.** `LEGAL_REVIEW.md` lists 14 open items; all six pages still show the launch-draft note. No registered business name, address, company number, governing law or jurisdiction is published. Retention wording says "limited time" instead of actual periods (Privacy Policy section 7; `LEGAL_REVIEW.md` items 1, 2, 7). Do not take paid public sign-ups before a lawyer approves the pages and the business identity is added.
2. **Stripe has never been run against real test-mode credentials.** `docs/STRIPE_TEST_PLAN.md` marks the matrix "not run"; all Stripe behaviour is covered only by mocked API tests. Monthly, annual, checkout failure, renewal, cancellation, past-due grace, duplicate and out-of-order webhook events, and live-key guard still need a real test-mode pass with test keys, prices and a webhook secret. Live payments must stay disabled until this pass and explicit owner approval.
3. **No external alerting or uptime monitoring.** `docs/RUNBOOK.md` confirms there is no Sentry-style service, no uptime pager and no scheduled alert email. `src/monitor.js` only sends sanitized errors to `/api/client-errors`, which land in D1 `ops_events`; nobody is notified. A broken login, email failure, webhook failure or site outage could go unnoticed. An external uptime check and an alert route (email or pager) are needed before public launch.
4. **Backup and restore are documented but not scheduled or tested.** Cloudflare D1 Time Travel (7 days on the free plan, 30 on paid) and manual `wrangler d1 export` are documented in `docs/RUNBOOK.md` section 7. There is no scheduled export, no recorded restore drill and no backup bookmark step in the release workflow. Verify a restore into a non-production copy and record the retention window before relying on it.
5. **Production email delivery to a real mailbox has not been verified end to end.** `RESEND_API_KEY` is configured and `/api/health` reports `emailConfigured:true`, but launch checks used `example.com` addresses, which Resend rejects. Registration, verification and password reset need a real temporary mailbox test before launch. Also `docs/STRIPE_SETUP.md` and `LEGAL_REVIEW.md` still contain stale Phase 3 wording that deletion does not cancel an active subscription; `worker/src/index.js` now cancels it first, so update those docs to avoid a wrong support/legal reference.

## Important pre-launch improvements

- **Rate-limit table grows without cleanup.** `rateLimit` in `worker/src/index.js` inserts rows keyed by action and IP and never deletes expired rows. `ops_events` and `billing_events` also have no scheduled cleanup; `docs/RUNBOOK.md` says to delete `ops_events` older than 90 days "when needed". Add a scheduled cleanup or documented operational query for `rate_limits` and old ops/billing rows, and align the periods with the Privacy Policy.
- **Several authenticated write routes have no rate limit.** Login, register, verification, forgot/reset, checkout and client-error reports are limited, but `PUT /api/data`, password change, account update, account deletion, export and admin routes are not. Normal use depends on the session, but add limits or monitoring for abusive scripts and accidental client loops.
- **Email failure can reveal whether an account exists.** In `forgotPassword`, an unknown email always returns 200, but an existing email returns 502 when Resend delivery fails. In an email outage this difference reveals account existence. Return the same generic success for delivery failures on reset/verification resend, or document the accepted risk.
- **Reminder signing key has a weak fallback.** `reminderSigningKey` falls back to `RESEND_API_KEY`, and then to a fixed local string (`worker/src/index.js`). `docs/RUNBOOK.md` recommends setting `REMINDER_SIGNING_KEY`, but it is not enforced in production. Confirm it is set on production; otherwise rotating the email key invalidates unsubscribe links.
- **Production deploy is manual and not smoke-tested by CI.** `.github/workflows/deploy.yml` runs tests, builds and deploys only the GitHub Pages mirror (using the dev API). It does not deploy `app.wiastro.com` or run post-deploy checks. `DEPLOY.md` shows Cloudflare Pages deployment is a manual Wrangler step. Add a recorded post-deploy checklist (health flags, bundle hash, signed-out and signed-in smoke test) or a protected deploy workflow.
- **No security headers or CSP are set by the Worker JSON responses.** JSON responses set `Cache-Control: no-store` and restricted CORS origins, which is good. Security headers for the Pages site (CSP, HSTS, frame-ancestors, Referrer-Policy) are not documented in this repo. Review Cloudflare Pages headers before public launch; the app currently relies on inline styles and a Google Fonts/CSS setup, so test any CSP carefully.
- **Support is email only with no tracked queue or response target.** `/contact` and Account give `support@wiastro.com` and a beta feedback mailto link. `docs/BETA_PLAN.md` says feedback is handled outside the product. That is acceptable for a small beta, but define an owner, triage log, privacy-safe retention and a stated response expectation before paid users arrive.
- **No current automated browser coverage for real Safari, Firefox, Edge, iOS Safari or Android Chrome.** CI runs Chromium desktop and a Pixel 7 Chromium profile. Manual device and screen-reader testing remain open (`LAUNCH_CHECKLIST.md`). Run a real cross-browser pass after this review.

## Post-launch enhancements

- Add an in-app feedback form or survey tool if email feedback volume grows; today there is none (`docs/BETA_PLAN.md` section 9).
- Add richer operations dashboards or logs export if traffic grows; `/api/admin/ops` is limited to counts, email failures and the latest 50 sanitized events.
- Consider scheduled off-site encrypted D1 exports and automated restore drills beyond Cloudflare Time Travel.
- Consider status-page or incident communication for paying users.
- Add automated accessibility statement and keyboard/screen-reader checks to the release process if selling in markets with accessibility rules.

## Owner approvals needed

1. Choose and configure an external uptime monitor and alert destination (email or pager). Do not add a paid plan without approval.
2. Provide Stripe test-mode secrets and test prices in the Worker secrets store, and approve a short test-mode validation window. Keep live keys and `ALLOW_LIVE_PAYMENTS` unset until explicit approval.
3. Confirm `REMINDER_SIGNING_KEY` is set on production (do not paste it in chat or docs).
4. Approve a real test mailbox for email verification and password-reset testing, then delete the test account and mailbox data.
5. Engage a lawyer for the six legal pages and add the registered business identity and actual retention periods.
6. Approve a production backup/restore drill and decide whether scheduled D1 exports are required before launch.
7. Approve any change to support response commitments, beta recruitment or public sign-up timing.

## Current strengths

- Account deletion removes sessions, email tokens, progress data and the user row, and cancels an active Stripe subscription first (`worker/src/index.js`). Export, delete and password change are available in the Account page.
- Passwords use salted PBKDF2; sessions are stored hashed; CORS is restricted to listed app origins; API responses use `no-store`.
- Sanitized client error reports and ops events exclude emails, tokens and long token-like strings (`src/monitor.js`, `worker/src/index.js`).
- Rollback targets and procedures for Pages, Worker and D1 are documented in `DEPLOY.md` and `docs/RUNBOOK.md`.
- Payments remain closed by configuration (`PAYMENTS_ENABLED` unset; health reports `paymentsEnabled:false`, `paymentsMode:"off"`).
