# Phase 11 — Owner-assisted launch readiness checklist

Date: 26 December 2026
Status: **NO-GO for public launch.** Live payments stay **off** (`paymentsEnabled:false`, `paymentsMode:"off"`).
Companion report: `LAUNCH_READINESS.md`. No new features and no homepage redesign are in scope for Phase 11.

This checklist turns the remaining launch blockers from `LAUNCH_READINESS.md` section 7 into one ordered list. Work one external dependency at a time. **Gate 1 (Stripe test mode) is complete for test mode only: matrix passed 26 December 2026, declined-checkout defect fixed in `ef4fa3e`, regression rerun passed 27 December 2026; live payments remain off.** Results: `docs/phase11-evidence/stripe-test-matrix.md`. **Gate 2 (real-mailbox email acceptance) is complete (27 December 2026): all 9 messages delivered to the owner's inbox, links and account-recovery checks passed, no code defect.** Results: `docs/phase11-evidence/email-matrix.md`. **Gate 3 (monitoring and alerts) is complete (27 December 2026):** UptimeRobot monitors and the Cloudflare Worker error notification for `wiastro-api-prod` alert `hello@wiastro.com`, `OPS_ALERT_EMAIL` is set, and the owner confirmed delivery of the UptimeRobot down/recovery emails and the Cloudflare alerts. Results: `docs/phase11-evidence/monitoring.md`. **Gate 4 (off-site encrypted backups and restore test) is complete (31 December 2026):** the first production backup and restore test both passed; daily backups are active. Results: `docs/phase11-evidence/backup-restore-drill.md`. BorgBase support contact remains deferred. The next useful work is non-production launch-readiness preparation.

Rules for every gate:
- Never paste a secret API key, signing secret, password or token into chat, a code file or a document.
- Put secrets in **Freebuff → Settings → Project settings → Secrets** (they reach only the assistant's commands) or directly in the Cloudflare dashboard (Worker → Settings → Variables and Secrets) or Stripe dashboard. The assistant applies and verifies them without printing values.
- Live Stripe keys, `ALLOW_LIVE_PAYMENTS=true` and a public launch need separate explicit approval from you.
- `LAUNCH_READINESS.md` is updated after each gate closes, with the date and evidence.

## Priority overview

| # | Gate | Who can finish it | Status |
|---|---|---|---|
| 1 | Stripe test-mode integration and 20-row matrix | Owner creates Stripe test products, webhook, portal and saves 5 values; Freebuff runs the matrix and reports | **Done in test mode (27 Dec 2026 rerun)** — declined-checkout defect fixed (`ef4fa3e`) and rerun passed; payments off again |
| 2 | Real-mailbox email acceptance | Owner provides an inbox they control; Freebuff runs the test account and records results | **Done (27 Dec 2026)** — 9 real messages delivered to Inbox; links, expiry, recovery, unsubscribe, moderation, rate limiting passed; no defect |
| 3 | Monitoring and alerts (uptime, error digest, notifications) | Owner creates monitor/chooses mailbox; Freebuff configures `OPS_ALERT_EMAIL` and verifies | **Done (27 Dec 2026)** — UptimeRobot monitors (5 min, down/recovery) and Cloudflare Worker error alerts for `wiastro-api-prod` to `hello@wiastro.com`; owner confirmed delivery; no paid plan; payments off. Evidence: `docs/phase11-evidence/monitoring.md` |
| 4 | Off-site encrypted backups and restore test | Owner chooses storage/retention; Freebuff runs export and restore drill | **Done (31 Dec 2026)** — first production backup (`wiastro-production-20261231T043508Z`) and restore test passed; daily backups active; Option A 90-day limit. Evidence: `docs/phase11-evidence/backup-restore-drill.md` |
| 5 | Age assurance decision and moderation staffing | Owner decides and names a moderator; Freebuff sets up the admin account and tests the flow | **Done (31 Dec 2026):** owner account is `admin`, owner is initial moderator; 18+ self-attestation accepted; contact `support@wiastro.com`; reports acknowledged within 2 business days; underage process documented; live moderation test 28/28 checks passed; throwaway accounts deleted; payments off. Evidence: `docs/phase11-evidence/gate5-moderation.md` |
| 6 | Legal and professional review | Owner engages reviewers; Freebuff packages the review material and applies approved wording | **Closed by owner risk acceptance (31 Dec 2026) — not professionally cleared.** Internal corrections applied in source and tested; not deployed. Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md` |
| 7 | Safari, Edge, physical-device and screen-reader testing | Owner supplies devices/testers or access; Freebuff prepares scripts and fixes defects | Emulation passed 1 Jan 2027; manual TalkBack and physical-device tests **deferred by owner decision (1 Jan 2027), not passed**; Safari (macOS/iOS) and Edge on Windows/macOS untested |
| 8 | Controlled beta, then launch approval | Owner invites testers and gives approvals; Freebuff supports beta and runs final acceptance | CI green and beta plan ready (`docs/BETA_PLAN.md`); owner must approve beta start and tester list; public launch and live payments still need separate approval. Evidence: `docs/phase11-evidence/gate8-launch-readiness.md` |

What the assistant can do alone is listed at the end (section 10). It is already done as far as the current environment allows.

---

## Gate 1 — Stripe test-mode integration (completed in test mode, 26 December 2026)

**Status: completed in test mode only.** All 20 matrix rows passed against production with test keys on 26 December 2026. The declined-checkout defect found in that run was fixed in commit `ef4fa3e`, deployed as Worker `e974e8e8-d2a0-400c-9976-bab191efc3ba`, and the full matrix was rerun on 27 December 2026 with all rows passing again. Test accounts, test clock and test customers were deleted after both runs; Worker test secrets were removed and payments are off again. The key used was `sk_test_...` (not restricted `rk_test_...`). Full evidence, Stripe test object ids and regression results are in `docs/phase11-evidence/stripe-test-matrix.md`. Live payments stay off and need Gate 8 approval. Next step: Gate 2.

### What is required
1. A Stripe account in **Test mode** with the `WIASTRO Premium` product and two recurring test prices: **$7.99 USD / month** and **$59.00 USD / year**.
2. A test-mode webhook endpoint pointing to `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook` with 7 events: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`.
3. The customer portal activated (cancel, update card, view invoices).
4. Five values saved outside chat:
   - `STRIPE_SECRET_KEY` = test secret key `sk_test_...` (not live).
   - `STRIPE_WEBHOOK_SECRET` = signing secret `whsec_...` of that test endpoint.
   - `STRIPE_PRICE_MONTHLY` = monthly test price id `price_...`.
   - `STRIPE_PRICE_YEARLY` = yearly test price id `price_...`.
   - `PAYMENTS_ENABLED` = `true` for the test window only.
5. A short reply from you saying the values are saved.

Use the **production Worker and production site only with test keys** for a short test window. Why not the dev environment: the dev Worker still runs older Phase 3 code and its `APP_URL` is `http://localhost:3000`, so Checkout return links would not work. Production has 0 real users today, and a test key cannot take real money. The API blocks any live key unless `ALLOW_LIVE_PAYMENTS=true` is also set (that flag stays unset).

### Why it is required
Payment code is covered only by mocked tests. Real Stripe test mode is the only way to prove hosted Checkout, the hosted portal, real webhook delivery and signatures, renewal grace and recovery, expiration, refunds and the 30-day money-back process. It also protects the legal claims in the Subscription Policy. Without it, paid sign-ups cannot be approved.

### Can Freebuff complete it alone?
**No for setup; yes for the test run.**
- Owner-only part: Stripe account access, creating test products/prices, creating the webhook endpoint and copying its signing secret, portal settings, and saving the five values.
- Freebuff part: applying the values to the Worker without printing them, confirming test mode, running the 20-row matrix in `docs/STRIPE_TEST_PLAN.md` (hosted Checkout with test cards, portal, webhooks, test clocks, refunds, deletion, live-key guard), recording evidence, and removing the test secrets and closing checkout when done.

### What you need to do (about 10 minutes, test mode only)
1. Sign in at <https://dashboard.stripe.com> and switch the dashboard to **Test mode**.
2. Open **Product catalog → Add product**. Name it `WIASTRO Premium`. Add two recurring prices:
   - `$7.99 USD`, every month.
   - `$59.00 USD`, every year.
   Copy each price id (`price_...`).
3. Open **Developers → Webhooks → Add endpoint**. Endpoint URL: `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook`. Select the 7 events listed above. Save and copy the **Signing secret** (`whsec_...`). Do not copy the endpoint's "secret" from any other environment.
4. Open **Settings → Billing → Customer portal**. Activate it. Allow customers to cancel subscriptions, update payment methods and view invoices. Set cancellation to take effect at the end of the billing period for this test.
5. Save the five values. Pick **one** way:
   - **Option A (recommended):** Freebuff → **Settings → Project settings → Secrets**. Add five entries with these exact names: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `PAYMENTS_ENABLED` (value `true`). They reach only this workspace's commands and are never shown in chat.
   - **Option B:** Cloudflare dashboard → Workers & Pages → `wiastro-api-prod` → Settings → Variables and Secrets. Add the same names. `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` must be type **Secret**; `PAYMENTS_ENABLED` may be a plain variable or a secret.
6. Do **not** create or save a live key, and do **not** set `ALLOW_LIVE_PAYMENTS`.
7. Reply to the assistant with one line: "Stripe test values are saved." Do not include the values in the message.

If you prefer not to use Stripe directly, this gate waits. No other gate is sent to you in the same message.

### What Freebuff does after you finish
1. Applies the values to the production Worker (`wrangler secret put` reading from the secret store, never echoing values). If Option B was used, applies only `PAYMENTS_ENABLED` and checks the rest through `/api/health` and `/api/billing/config`.
2. Confirms `GET /api/health` shows `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"` and `GET /api/billing/config` shows the two test prices. Stops and reports if mode is not `test`.
3. Runs the complete 20-row matrix in `docs/STRIPE_TEST_PLAN.md` against production with isolated test accounts and Stripe test cards. Uses Stripe test clocks for cancel, expiry, failed renewal and recovery. Issues a partial and a full refund in test mode. Deletes every test account through the app.
4. Records each row (pass/fail, Stripe event ids, `billing_events` rows) in `docs/phase11-evidence/stripe-test-matrix.md` and fixes any code defect found (with tests and a normal deploy).
5. Closes checkouts again: removes `PAYMENTS_ENABLED` (and the test secrets so they cannot be confused with live values). Confirms `/api/health` returns `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
6. Confirms production D1 has no test user rows; records any retained Stripe test event/audit rows and their cleanup.
7. Updates `LAUNCH_READINESS.md` section 2, section 7 and the gate table. The gate stays marked open for **live** payments until you approve Gate 8 separately.

### How we verify it is resolved
- All 20 rows in `docs/STRIPE_TEST_PLAN.md` have a dated result and evidence. No row is marked passed without a real Stripe test-mode event.
- Webhook deliveries in the Stripe test dashboard show HTTP 200 for all 7 event types; duplicate and out-of-order events behave as specified.
- Test account state matches each row: Premium on active, grace on `past_due`, Free after cancel/expiry/full refund/account deletion.
- After cleanup: `/api/health` and `/api/billing/config` show payments off, no `STRIPE_*` secret remains on the Worker, production has 0 users, and the test-mode webhook endpoint is disabled or documented as test-only.
- Rollback target recorded (`DEPLOY.md`), no live payment was enabled.

---

## Gate 2 — Real-mailbox email acceptance (completed 27 December 2026)

**Status: completed 27 December 2026.** Real test mailbox `wiastromindtrainer@gmail.com` (plus-addresses for the throwaway test account and temporary admin). All 9 test messages — 2 verification, 4 reset, 1 reminder, 1 moderation decision and 1 admin verification — arrived in Inbox from `WIASTRO <support@wiastro.com>` and showed **delivered** in the owner's Resend dashboard. Verification, resend, expiry, used/older links, password reset and old-password rejection, reminder opt-in and unsubscribe, moderation notice (reason and 30-day appeal address), rate limiting, account recovery and deleted-account login all passed. No defect was found; no code change or deployment was needed. Test accounts and test data were removed; production is back to 0 users and payments remain off. Full evidence: `docs/phase11-evidence/email-matrix.md`.

### What is required
An email inbox you control (not `example.com`) and your permission to use it for a test account and the email checks. No new secret: production Resend is configured and `emailConfigured:true`.

### Why it is required
The Resend sender and key are verified, but the full Phase 10 email set has not been checked against a fresh real inbox. Users must receive verification, reset, reminder, unsubscribe and moderation emails, and deleted-account login must behave correctly.

### Can Freebuff complete it alone?
**No.** Freebuff can create the test account and trigger every email and record delivery status from the API/Resend logs, but a human must open the inbox to confirm arrival, spam placement and that links work.

### What you need to do
1. Reply with the mailbox address to use for one test account (or create the test account yourself with that address). A Gmail alias or plus-address is fine.
2. When asked, open the inbox and click the links that Freebuff sends (verification, reset, reminder unsubscribe).
3. Report what arrived, in inbox or spam, and whether the moderation notice included the reason and appeal address.

### What Freebuff does after you finish
Runs the matrix from `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` rows 1–13 plus the moderation notice test, using one throwaway account: register → verify → resend → reset (old password fails) → used/expired links rejected → enable reminders → reminder email → unsubscribe link → deleted-account login. Checks `GET /api/admin/ops` (`email.failures24h`) and Resend delivery status. Deletes the test account and records results in `docs/phase11-evidence/email-matrix.md`.

### How we verify it is resolved
- Each expected email arrived from `WIASTRO <support@wiastro.com>` with working links.
- Resend shows delivered (not just sent); `ops_events` shows no email errors during the window.
- Old password returns 401 after reset; used and expired links are rejected; deleted account cannot log in.
- Evidence file lists date, arrival time, inbox/spam result and any Resend errors.

---

## Gate 3 — Monitoring and alerts (completed 27 December 2026)

**Status: completed 27 December 2026.** Alert mailbox `hello@wiastro.com`. UptimeRobot (FREE plan) monitors `https://www.wiastro.com`, `https://app.wiastro.com` and `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` (GET, 5-minute interval); all are UP. The real down and recovery emails (incident `395409960202168874`, 02:58 and 03:15 UTC) were delivered and the owner confirmed receipt. `OPS_ALERT_EMAIL` is set to `hello@wiastro.com`. Cloudflare policy `3c0234d0203145f49d1fab10b8965345` (`workers_observability_real_time_issue`, enabled) plus automation `8ae53b11-a14d-4566-876a-efa9f744746b` (enabled, scoped to service `wiastro-api-prod`, first-occurrence threshold) send Worker issue alerts to the same mailbox; Workers Observability Issues is enabled on the Worker and recorded in `worker/wrangler.toml`. Cloudflare accepted the API test notifications and the owner confirmed the Cloudflare alerts arrived. One Cloudflare Worker issue group from 4 browser CSS-preload error reports (public legal routes, 03:42–03:43 UTC) was checked: it was not a test event and not an API outage; all routes and the CSS file returned 200, there was no recurrence, and the issue was marked resolved in Cloudflare. No paid plan or paid service was added, no code was deployed, and live payments stayed off. Full evidence: `docs/phase11-evidence/monitoring.md`.

### What is required
1. An external uptime monitor (free tier is enough) for:
   - `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` — expect HTTP 200 and keyword `"ok":true`, every 5 minutes.
   - `https://app.wiastro.com` — expect HTTP 200, every 5 minutes.
2. An alert destination mailbox you check.
3. `OPS_ALERT_EMAIL` (plain Worker variable) set to that mailbox, so the daily 19:00 UTC cron sends one error digest when new error events exist.
4. The available Cloudflare Workers error notification for `wiastro-api-prod` sent to the same mailbox.

### Why it is required
Today nobody is alerted when the site or API is down, or when errors appear. The admin ops view and Cloudflare logs exist, but they need a person to look. Users must not be the first to notice an outage. No paid plan should be added without your approval.

### Can Freebuff complete it alone?
**Partly.** Freebuff can set `OPS_ALERT_EMAIL` once you provide it, verify `/api/health` and the digest path with tests, and document the alert links. Creating the monitor account and choosing the mailbox are owner actions.

### What you need to do
1. Pick a mailbox you check for alerts. Tell the assistant the address (not a secret).
2. Create a free uptime-monitor account (for example UptimeRobot, Better Stack or a similar free HTTP monitor). Add the two monitors in the list above.
3. Set down and recovery alerts to that mailbox.
4. In Cloudflare dashboard → Workers & Pages → `wiastro-api-prod` → Settings, enable the available error notification to the same mailbox. Do not accept a paid plan.
5. Reply "Monitoring is set up" with the monitor service name and the alert mailbox.

### What Freebuff does after you finish
Sets `OPS_ALERT_EMAIL` on the production Worker (via `wrangler secret put` or dashboard-compatible var without redeploying code), verifies the variable is present without printing other secrets, and confirms the cron digest logic with the existing `worker/test/ops.test.js`. Documents the monitor URLs and alert mailbox (non-secret) in `docs/RUNBOOK.md`.

### How we verify it is resolved
- Both monitors show "up" with green checks; a manual pause/test produces a down alert at the mailbox, then a recovery alert.
- `OPS_ALERT_EMAIL` is set, and the next 19:00 UTC cron run records a `kind='alert'` row only when new errors exist (or a forced test proves the send).
- Cloudflare notification is enabled and shows the same destination.
- `docs/RUNBOOK.md` lists the monitor service, checks and alert mailbox; no paid plan was added.

---

## Gate 4 — Off-site encrypted backups and restore test

### What is required
1. A chosen encrypted off-site storage destination with access control (for example an encrypted archive in owner-controlled cloud storage, or a password-manager/encrypted-vault attachment).
2. A schedule for D1 exports (daily or weekly) that matches the policy window of up to 90 days.
3. One restore test into a **non-production** database.
4. Confirmation of the Workers plan and the D1 Time Travel retention window (7 days Free, 30 days Paid).
5. A retention cleanup decision for `moderation_actions`, `reports`, `billing_events`, `stripe_events` and `ops_events` before live payments.

### Why it is required
D1 Time Travel is a fast in-place recovery tool, not an off-site backup. A bad deploy, account compromise or Cloudflare region issue needs an independent encrypted copy and a proven restore. The Privacy Policy promises backups up to 90 days.

### Setup status (31 December 2026)
- BorgBase free plan repo `wiastro-backups` (US region) exists. One SSH key only, `wiastro-automated-backups` (id `252733`), has append-only access. No full-access key exists. Stale-backup alert is 2 days. Usage was 0 before the first backup. The alert test reached the owner's confirmed alert mailbox.
- BorgBase read-only API check: `format: borg1`, `borgVersion: LATEST`, usage 0.0, repository not initialized. Owner observed **Borg 1.4.x** on the BorgBase dashboard for `fa1lgzic` (owner-observed). `fa1lgzic` is the intended repository. Remaining compatibility questions are unverified, not confirmed. BorgBase support contact is deferred and is not an active task.
- Read-only BorgBase API check, 31 December 2026: one repo `fa1lgzic` (`wiastro-backups`), region `us`, host `box-us13.borgbase.com`, format `borg1`, `borgVersion: LATEST`, `quotaEnabled: false`, usage `0.0`, `lastModified: null` (empty, not initialized, no backup yet). Append-only key `252733` only; no full-access keys. One SSH key: `252733` (`wiastro-automated-backups`), SHA-256 `AlmeaY4pIaXunU15Ny6Y6paqk15DCQ4ZAu94JeCHxXo`. Repository matches the expected configuration. This was the state before the first run; the check did not show that backups worked. The API token was kept out of files, docs and chat. GitHub check the same day: `BACKUP_ENABLED` was `false` before the first run. Later that day, `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` were saved in the backup repo from the approved environment.
- Private GitHub repo `chasetomseth-web/wiastro-backups` commit `68f59e0` contains `backup.yml` (daily 08:00 UTC and manual) and `restore-test.yml` (monthly and manual), plus the minimal production D1 config. Both workflows check that the installed Borg client reports 1.x before they contact the repository. Both are active in GitHub.
- Safety switch: repository variable `BACKUP_ENABLED=true` after the successful rerun on 31 December 2026. Daily backup at 08:00 UTC and monthly restore test on day 1 at 09:00 UTC are active. To pause, set it to `false`.
- Secrets stored (names only): `BORG_SSH_KEY`, `BORG_PASSPHRASE`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. None are still required. Cloudflare check, 31 December 2026: the token in the approved environment is active and lists D1 databases including `wiastro-production`. The successful D1 export confirmed the D1 Edit scope.
- Cloudflare Workers is on the Free plan: D1 Time Travel window is 7 days.
- GitHub Actions has a $0 budget with usage blocked.
- GitHub email check: owner confirmed the default GitHub notification email is configured and failed-workflow email notifications are enabled. This is the current record; the earlier API check showed the alert mailbox as a verified secondary address.
- First backup attempt, 31 December 2026 (run `52900766703`): owner approval given. Repo init, D1 export (20,620 bytes, 295 lines, about 17.8 s), encrypted upload and plaintext deletion passed. Archive `wiastro-production-20261231T042302Z` is in BorgBase. The run failed at "Verify uploaded archive listing" because the always-run cleanup step deleted the SSH key before that step. Retention audit was skipped and the restore test did not run. `BACKUP_ENABLED` was set back to `false`, and the cleanup step was moved to the end of `backup.yml` (commit `271e4c5b7c19`).
- Rerun, 31 December 2026: `backup.yml` run `52902278507` passed all steps (D1 export 20,620 bytes, 295 lines, about 17 s; archive `wiastro-production-20261231T043508Z`; listing verified; 90-day audit passed; plaintext deleted). `restore-test.yml` run `52902418290` passed all steps (integrity ok, 5 migrations, 20 tables, foreign keys ok, `ops_events` 59 rows, other tables 0; temporary database deleted). **Gate 4 is complete.** Evidence: `docs/phase11-evidence/backup-restore-drill.md`.
- No Gate 4 items remain open. Retention automatic deletion stays off; monthly prune/compact stays manual (RUNBOOK section 7). BorgBase support contact is deferred, not an active task.

### Retention decision (provisional, 28 December 2026)
The owner provisionally approved these periods for documentation only. No automatic deletion is implemented for these tables (the daily cron cleans only `rate_limits` and `ops_events`). Moderation, report and financial periods need legal review before automatic deletion begins.

| Data | Retention |
|---|---|
| Moderation actions | 24 months |
| Resolved reports | 24 months after resolution |
| Billing events | 7 years |
| Stripe events | 90 days |
| Operations events | 90 days |
| Backups | Maximum 90 days |

- **Backups stay within 90 days.** Keep the newest 30 daily copies at each maintenance run; the hard limit is 90 days. Do not keep monthly copies for 12 months. Delete archives older than 90 days. This matches the Privacy Policy.
- Keep all records tied to an open appeal, incident, legal claim or legal hold protected from deletion. Apply the period only after it closes.
- Automatic deletion needs separate explicit owner approval.

### Can Freebuff complete it alone?
**Partly.** Freebuff can run the export, encrypt it with a key you hold, run a restore drill into a temporary recovery database and clean up. Choosing the destination, holding the encryption secret and approving any paid storage are owner actions.

### What you need to do
1. Choose the encrypted destination and retention. Done: BorgBase `wiastro-backups`, Option A, maximum 90 days.
2. Create the encryption passphrase and keep it in your password manager. Done: passphrase is in the owner's password manager and in the private repo secret `BORG_PASSPHRASE`.
3. Confirm the Cloudflare Workers plan. Done: Free, 7-day Time Travel window.
4. **Before the first backup — Cloudflare credentials:** create a Cloudflare API token with **Account → D1 → Edit** (not read-only D1 Read; export needs write). D1 permission applies to the whole account. Save these two values as GitHub Actions secrets in `chasetomseth-web/wiastro-backups` (Settings → Secrets and variables → Actions): `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Do not send the values in chat.
5. **Before the first backup — GitHub failure alerts:** Done. The owner confirmed the default GitHub notification email is configured and failed-workflow email notifications are enabled.
6. **Before the first backup — approve the pause:** reply that you approve the production D1 export interruption window. D1 export blocks other database requests during the run. The first production run waits for this explicit approval.
7. **After the first backup — local copy and maintenance:** add a BorgBase key for your own computer (or keep an offline maintenance key) so you can make the local encrypted copy and do the monthly prune/compact in `docs/RUNBOOK.md` section 7. No full-access key exists today; BorgBase server-side compaction can free space without one.

### What Freebuff does after you finish steps 4–6
Runs the backup workflow manually once with `BACKUP_ENABLED=true`, measures the production export time, confirms the encrypted archive exists in BorgBase and the plaintext was deleted, then runs the restore-test workflow into a temporary local SQLite database in the runner. It records the results in `docs/phase11-evidence/backup-restore-drill.md` and updates the docs. Production code, settings, payments and automatic data deletion stay unchanged. The daily 08:00 UTC schedule continues after the first approved run.

### How we verify it is resolved
- An encrypted off-site copy exists with a dated archive name; the plaintext is not kept in the workspace, repo or runner.
- Restore test proves the export imports into a clean local database with matching migration count, required tables, foreign-key check and row counts; no remote database is created and production is not touched.
- Retention: 90-day hard limit audited by the workflow without deleting; owner monthly prune/compact documented for Option A; Workers plan confirmed (Free, 7-day Time Travel window); cleanup plan for moderation, report, billing, Stripe and ops tables is documented and owner-approved for documentation only. Automatic cleanup is not active and needs separate owner approval after legal review.
- Evidence file records date, archive size, export duration, encryption method, restore result and deletion of temporary data.

---

## Gate 5 — Age assurance decision and moderation staffing

### Owner decision (31 December 2026)

- The owner-approved WiAstro account is the **initial administrator** (email in owner records only, not written in this public repo).
- The owner of WiAstro is the **initial moderator**. No other moderator is named.
- The moderation contact is **support@wiastro.com**.
- **No additional moderator hiring is authorized.**
- **Age assurance:** 18+ self-attestation with clear disclosure (self-reported, not an identity check).
- **Moderation reports:** acknowledge within **2 business days**.
- **Underage accounts:** the review and restriction process is documented in `docs/phase11-evidence/gate5-moderation.md` and `docs/RUNBOOK.md`.
- Evidence: `docs/phase11-evidence/gate5-moderation.md`.

**Gate 5 closed 31 December 2026.** The owner approved the production change. The account `wiastromindtrainer@gmail.com` was set to `admin`, and the live moderation test passed (28/28 checks); all 4 throwaway accounts were deleted. Payments stayed off and no deploy was made. Owner follow-up: verify the email and use **Forgot password** to set your own password.

### What is required
1. A written decision on age assurance. Either:
   - **Accept self-attestation** (current behaviour: 18+ checkbox, `age_method = self_attestation`, no ID), with the limitation stated honestly; or
   - **Approve a provider** (for example Stripe Identity, Persona or Yoti) with a contract and privacy review before any integration.
2. At least one named admin/moderator account (register normally, then the assistant promotes it with the SQL in `DEPLOY.md`; no shared personal login).
3. Confirmed monitoring of `support@wiastro.com` for appeals and minor-account reports, with response targets (policy aim: reply within 30 days; set a shorter internal target if you can).
4. Rules for repeat abuse, spam and ban evasion, and how you will handle a minor-account report.

### Why it is required
The policies and community features assume an adult audience, a moderation queue and an appeal route. Self-attestation is the only check today. Without a named moderator, reports and appeals would sit unanswered. Stronger age assurance adds privacy and cost obligations, so it needs an owner decision, not an engineering default.

### Can Freebuff complete it alone?
**No for the decisions and staffing. Partly for setup.** Freebuff can promote the admin account, test the report/removal/appeal-notice flow, and document response targets in `docs/RUNBOOK.md`. Choosing self-attestation vs a provider is an owner/legal decision.

### What you need to do
1. **Age assurance (decided 31 Dec 2026):** 18+ self-attestation accepted, with the limitation stated in the UI. Lawyer review was not done; the owner accepted this residual risk on 31 Dec 2026 under Gate 6.
2. **Initial administrator and moderator (decided 31 Dec 2026):** the owner-approved account and the owner. No additional moderator hiring is authorized.
3. **Moderation contact (decided 31 Dec 2026):** `support@wiastro.com`. Reports are acknowledged within 2 business days; policy appeal reply aim stays 30 days.
4. **Underage accounts (decided 31 Dec 2026):** use the written process in `docs/phase11-evidence/gate5-moderation.md` and `docs/RUNBOOK.md`.
5. **Production admin promotion (done 31 Dec 2026):** the owner account is `admin`; admin endpoints and the report/removal/notice/appeal flow passed live; throwaway accounts deleted. See `docs/phase11-evidence/gate5-moderation.md`.

### What Freebuff does after you finish
Promotes the named account to `admin` with the documented SQL, verifies `GET /api/admin/ops` and `GET /api/admin/users` work for it, runs a test report → removal → moderation notice → appeal path with two throwaway accounts, then deletes them. Documents the moderator list (email only in owner records, not in git), response targets and escalation steps in `docs/RUNBOOK.md` without putting personal emails in public docs.

### How we verify it is resolved
- Written age-assurance decision is recorded in `LAUNCH_READINESS.md` and `LEGAL_REVIEW.md`.
- **Done (31 Dec 2026):** the designated admin account is promoted and can open the admin ops/users endpoints; no shared login.
- Test report/removal notice carries the reason and appeal address; appeal steps and response targets are documented (report acknowledgement within 2 business days; appeal reply aim within 30 days).
- Minor-account report process is written down for support.

---

## Gate 6 — Legal and professional review

### Owner decision (31 December 2026)

The owner accepted the documented risks of launching without professional legal or psychology/education review. **Gate 6 is closed by owner risk acceptance.** No lawyer or content reviewer approved the policies or content, and no legal or psychology clearance is claimed. The reviewer budget stays $0. The acceptance does not cover live payments, Gate 7 testing or Gate 8 public launch approval. Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`.

Rules: do not say the policies or content were lawyer-reviewed, professionally approved or clinically validated. Keep the Gate 6 internal corrections in the next approved deploy (they are in source and not deployed yet).

### What is required
1. A qualified US/Canada lawyer reviews all nine policies, the Phase 10 wording changes and `docs/PHASE9_POLICY_COMPLIANCE.md`, and approves final wording.
2. A qualified psychology/education reviewer checks the 126 exercises and 502 content items and confirms no overclaims.
3. The owner's business identity and any needed details are confirmed.

### Why it is required
The policy text is adopted on 25 December 2026, but no lawyer has approved it. Phase 9 changed community, leaderboard, age and retention behaviour, and Phase 10 corrected leaderboard opt-in, community audience, subscription cancellation on deletion and effective dates. Gate 6 internal corrections (Batches 1–6) were applied in source on 31 December 2026 and are not deployed. The content claims were internally audited but not independently reviewed. Legal and professional sign-off would normally be required before paid sign-ups or public marketing. On 31 December 2026 the owner accepted the documented risks of proceeding without it; no sign-off was obtained.

### Can Freebuff complete it alone?
**No.** Freebuff prepares a reviewer pack, answers technical questions about what the product does, applies approved wording changes with tests, and records the approval date. Engaging and paying reviewers is an owner action.

### What you need to do
1. Choose a qualified lawyer with US/Canada consumer, privacy and subscription experience. Send the reviewer pack that Freebuff prepares (list below).
2. Choose a qualified psychology/education reviewer for the content review. Send the exercise/content sample and `SCORING.md`.
3. Ask both to reply in writing with approval or required changes.
4. Decide the open policy questions from `LEGAL_REVIEW.md` (retention periods, age wording, 30-day money-back support process, one-account rule).
5. Relay approvals or requested changes to the assistant (no secrets involved).

### What Freebuff does after you finish
Prepares `docs/phase11-evidence/reviewer-pack.md` (policy text locations, product behaviour summary, known limitations, data flows, subprocessors, Phase 10 changes, content inventory and claims limits). Applies any approved wording changes in `src/LegalPages.jsx` or content, runs the legal/science/content tests and build, deploys, and verifies live pages. Records reviewer names/dates/approval scope (only with your permission) in `LAUNCH_READINESS.md` and `LEGAL_REVIEW.md`.

### How we verify it is resolved
- **Closed by owner risk acceptance (31 Dec 2026), not by professional approval:** written acceptance recorded in `docs/phase11-evidence/gate6-owner-risk-acceptance.md`.
- Internal Gate 6 corrections applied in source, tested and recorded (not deployed).
- Legal routes return 200 live, tests pass, and the policy wording matches the app (leaderboard opt-in, signed-in community, subscription cancellation on deletion, self-attested age).
- No statement claims legal or professional clearance.

---

## Gate 7 — Safari, Edge, physical devices and manual screen reader

### Owner decision (1 January 2027)
- The owner directed that the remaining manual TalkBack and physical-device testing be skipped.
- These tests are recorded as **deferred by owner decision, not passed**. No pass result is claimed for them.
- The owner accepts the residual risk of launching without those tests.
- Safari (macOS/iOS) and Edge on Windows/macOS were not part of that decision and remain untested.

### Progress (1 January 2027) — emulation passed; open items listed below
- Chrome DevTools-style device emulation on the local preview build passed for the new mobile dashboard, navigation and guided onboarding: Samsung Galaxy, small and large Android, iPhone, tablet, desktop, portrait and landscape, horizontal overflow, touch targets, text readability, tour positioning and buttons, reduced motion, keyboard, accessibility labels, axe scans, console errors and throttled network. Evidence: `docs/phase11-evidence/gate7-emulation-mobile-a11y.md`.
- Two defects were found and fixed in source: the tour card covered the target on short landscape screens, and the guided-tour launch buttons and footer links were smaller than 44 px on mobile.
- Follow-up pass (1 Jan 2027): Playwright e2e ran locally after unpacking browser libraries (onboarding 8/8, accessibility 12/12 including a new tour test). Edge 143 and Firefox 162 passed the new-feature script. A production-build slow-network check found and removed an unused landing-hero preload (48 KB) that loaded on every page; Slow 3G first heading dropped from 14.3 s to 12.0 s, Fast 3G is 4.1 s. Evidence: `docs/phase11-evidence/gate7-emulation-mobile-a11y.md`, `gate7-cross-browser.json`, `gate7-prod-performance.json`.
- Owner reported that TalkBack reads the production dashboard clearly on a physical Samsung Galaxy. That is one manual physical-device check; it did not cover the new (undeployed) screens or the rest of the Gate 7 flows.
- Still untested: Safari (no macOS/iOS here; WebKit fails with an EGL display error) and Edge on Windows/macOS.
- Deferred by owner decision (1 January 2027), not passed: full physical iPhone/Android flows and the full manual screen-reader pass.
- Temporary owner preview of the updated dashboard and tour: `https://pv-3a6c3c20b790-agent37-ede27243-976c-459e-85fe-3a3980d608ee.freebuff.site` (production build from this workspace with local test Worker; not production).

### What is required
Testing on browsers and devices that automated Chromium/Firefox cannot cover:
- Safari on macOS and iOS (WebKit could not launch in this sandbox).
- Microsoft Edge on desktop.
- At least one physical iPhone and one physical Android device.
- Manual keyboard and screen-reader testing (VoiceOver or NVDA) on Community, Leaderboards, profiles, composer, comments, settings, moderation, age confirmation and the main training flows.

### Why it is required
Automated emulation is not physical-device testing. Safari/Edge have different rendering, cookie, touch and focus behaviour, and screen-reader and physical touch use cannot be proven by Playwright. The Accessibility Statement must be honest about what was tested.

### Can Freebuff complete it alone?
**No for execution.** Freebuff can prepare a short test script, a bug-report template and fix any defects found, then rerun the automated suites. You or testers need the devices/browsers.

### What you need to do
1. Arrange access to at least: one Mac (Safari), one Windows or Edge desktop, one iPhone, one Android phone. If hardware is limited, hire a remote device-testing service or ask two beta testers with those devices (Gate 8) to run the script.
2. Run the script Freebuff provides (about 20–30 minutes per device): homepage load, register with age/policy boxes, guest game, login, setup, one drill, Community post/comment/report, Leaderboards opt-in, Account settings, legal pages. Record device, OS and browser versions.
3. For screen reader: test with VoiceOver (macOS/iOS) or NVDA (Windows) and keyboard only on the same flows. Record focus order, dialog focus return, error announcements and label names.
4. Send the results and any screenshots to the assistant.

### What Freebuff does after you finish
Fixes any defects found using the normal test-and-deploy routine, reruns affected automated tests, updates `ACCESSIBILITY.md`, the Accessibility Statement if needed, and `docs/phase11-evidence/device-testing.md`. Re-checks legal and accessibility routes live.

### How we verify it is resolved
- Results table lists each device/browser/OS/version with pass/fail per flow; all blocker defects fixed and retested.
- Manual screen-reader results recorded for the listed pages, with open issues documented in `ACCESSIBILITY.md`.
- Automated suites and production build still pass after fixes.

---

## Gate 8 — Controlled beta, launch approval and live-payments approval

### Final launch-readiness review (1 January 2027)
- Report: `docs/phase11-evidence/gate8-launch-readiness.md`.
- Production at source `502931b` (Worker `7baecc2c`, Pages `f01cd537`) is healthy and payments are off (`paymentsMode:"off"`). Read-only production checks passed; no production data was changed during the review.
- Automated tests passed: API 92, web 199, e2e 95 passed (13 skipped, 0 failed). Workflow run `53079804829` for `56d1e49` passed all three jobs and the GitHub Pages mirror deployed. Cloudflare production was not changed.
- Safari/Edge on Windows/macOS: free options tried; local WebKit cannot launch without missing libraries and root, and no macOS/Windows devices exist in this VM. No paid service was bought. Risks and controls are recorded in `docs/phase11-evidence/safari-edge-risk-review.md`.
- Controlled beta plan ready: `docs/BETA_PLAN.md` (invites, feedback, usability and engagement measures, exit criteria, privacy, US$0 tool rule). No testers invited yet.
- **Still required for launch:** owner approval for beta start and tester list; owner decision to accept the Safari/Edge risks or supply free device access; controlled beta and beta report; explicit written owner approval for public launch. Live payments need separate written approval and accountant/tax advice.

### What is required
1. A small invited beta (10–20 adults) run per `docs/BETA_PLAN.md`, with no paid features open.
2. Review of beta feedback and exit criteria.
3. Explicit written owner approval to launch publicly.
4. Separate explicit written owner approval before any live Stripe key or `ALLOW_LIVE_PAYMENTS=true`.

### Why it is required
No real users have used the product yet. Launch approval is the owner's decision, and live payments are a separate financial/legal step. Beta feedback alone cannot approve live payments. Both approvals are recorded so no one enables live billing by accident.

### Can Freebuff complete it alone?
**No for recruiting, running the beta or approvals.** Freebuff can prepare a monitoring and health-check routine, triage feedback, fix defects, and run the final production acceptance checks.

### What you need to do
1. Invite 10–20 adults (18+) by email with the beta link; keep the tester list outside the app.
2. Collect feedback through the in-app "Send beta feedback" mail link and the two-week script in `docs/BETA_PLAN.md`.
3. Send the assistant feedback themes, bug reports and exit-criteria counts (aggregate only; no personal data).
4. When exit criteria are met and Gates 1–7 are closed, send: "I approve public launch of WiAstro" — and, separately, only if you choose to take money: "I approve enabling live payments and setting ALLOW_LIVE_PAYMENTS=true."
5. Before live payments: create Stripe **live** products/prices that exactly match $7.99/month and $59/year, create the live webhook endpoint, and save the live values the same way as Gate 1 (never in chat). Confirm tax settings, business identity and the 30-day money-back support process.

### What Freebuff does after you finish
Triages and fixes defects with tests; runs the final production acceptance checklist, live homepage and cross-device checks; for live payments applies live secrets only after the written approval, sets `ALLOW_LIVE_PAYMENTS=true` and `PAYMENTS_ENABLED=true` only after both are approved, runs a small real-charge smoke test only if you approve (or leaves the first real charge to you), and records rollback targets. Updates `LAUNCH_READINESS.md` to GO only when every gate is closed with dated evidence. Otherwise keeps NO-GO.

### How we verify it is resolved
- Beta report with real counts and quotes (aggregate only), exit criteria met or gaps documented.
- Every gate 1–7 shows closed with dated evidence in `LAUNCH_READINESS.md`.
- Launch approval (and live-payments approval, if any) is recorded verbatim in `LAUNCH_READINESS.md` with date.
- After any live-payment change: `/api/health` shows the intended mode, live webhook deliveries return 200, one real subscription/cancel/refund is verified, and rollback targets are recorded.

---

## 9. Current production snapshot (27 December 2026, after Gate 3)

| Check | Result |
|---|---|
| Production `/api/health` | `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}` |
| Dev `/api/health` | `{"ok":true,"env":"dev","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}` |
| Production Worker secrets | `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY`, `RESEND_API_KEY` only. No Stripe secrets. |
| Monitoring and alerts | UptimeRobot `hello@wiastro.com` (3 monitors UP, 300 s interval, down/recovery alerts); Cloudflare policy `3c0234d0203145f49d1fab10b8965345` + automation `8ae53b11-a14d-4566-876a-efa9f744746b` scoped to `wiastro-api-prod`; `observability.issues.enabled=true` on the Worker. Evidence: `docs/phase11-evidence/monitoring.md`. |
| Production D1 | 0 users, 0 admins, 0 sessions, 0 email tokens, 0 billing events, 0 Stripe events, 0 reports, 0 moderation actions, 0 rate limits, 50 sanitized ops events (5 `client_error`: 4 from one resolved CSS-preload browser report group and 1 older smoke test), 0 `alert` digest rows. |
| Live releases | No code deployment was made for Gate 3; Pages `968544fa-6835-4842-ac9b-35714b086f4d` (source `30c84fe`), Worker code unchanged (Gate 3 set the `OPS_ALERT_EMAIL` secret and enabled Workers Observability Issues in script settings). |

## 10. Work the assistant continues without the owner

Done in Phase 10/11:
- All local unit/API/content tests, production build, Chromium/Firefox E2E, content audit, live acceptance and customer journey checks.
- Fixed can-wait items: report target visibility, opt-in full-program test, daily error digest code, reusable cross-device script.
- Read-only production checks in section 9 and this checklist.

Safe to continue while a gate is waiting:
- Keep the docs (`LAUNCH_READINESS.md`, `DEPLOY.md`, `RUNBOOK.md`, this checklist) current after every change.
- Prepare the test script for Gate 7.
- Triage and fix defects found in any test run, with focused checks, without adding features.
- Monitor production health and error logs read-only.

Not allowed without owner approval:
- Any live Stripe key, `ALLOW_LIVE_PAYMENTS=true`, paid Cloudflare plan, paid service, public launch announcement, marketing email, or opening paid sign-ups.
- Adding features or redesigning the homepage.
