# WIASTRO Mind Trainer — operations runbook

Practical steps for monitoring, backups, recovery and incidents. Commands run from the
repository root. No secret values belong in this file, in logs or in git.

Live setup: frontend on Cloudflare Pages (`wiastro-mind-trainer`, `app.wiastro.com`), API on
Cloudflare Workers (`wiastro-api-prod`, production; `wiastro-api`, dev), database on Cloudflare
D1 (`wiastro-production`, `wiastro-dev`), email through Resend, payments through Stripe (not open
yet). See `DEPLOY.md` and `docs/STRIPE_SETUP.md`.

## 1. Health checks

Public, safe to call without a key:

```sh
curl -sS https://wiastro-api-prod.chasetomseth.workers.dev/api/health
# {"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"live-blocked"}
```

- `ok` — the D1 database answered `SELECT 1`.
- `emailConfigured` — `RESEND_API_KEY` is set on the Worker (or the Worker is in dev mode).
- `paymentsConfigured` / `paymentsEnabled` / `paymentsMode` — Stripe keys are complete, checkouts
  are open (`PAYMENTS_ENABLED=true`), and the mode is `off`, `test`, `live-blocked` or `live`.
  Production currently has live keys configured but `ALLOW_LIVE_PAYMENTS` unset, so it reports
  `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"live-blocked"`.
- The endpoint never returns keys, key names, user counts or error details.

Dev: `curl -sS https://wiastro-api.chasetomseth.workers.dev/api/health`.

Local check after deploying a Worker:

```sh
curl -sS https://wiastro-api-prod.chasetomseth.workers.dev/api/health | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>console.log(JSON.parse(s)))"
```

## 2. Admin operations view

`GET /api/admin/ops` needs a signed-in admin account. It returns counts by event kind and level
(last 24 hours and 7 days), email failure details and the 50 newest sanitized ops events.

Promote an existing account to admin (use the email of a real account; keep the list small):

```sh
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "UPDATE users SET role='admin' WHERE email='owner@example.com';"
```

Read the ops view with an admin session token (create one by logging in through
`POST /api/auth/login`; do not paste tokens into shared logs):

```sh
curl -sS https://wiastro-api-prod.chasetomseth.workers.dev/api/admin/ops \
  -H "Authorization: Bearer $ADMIN_SESSION_TOKEN"
```

Response shape: `generatedAt`, `health` (same flags as `/api/health`), `counts`
(`[{ kind, level, last24h, last7d }]`), `email` (`failures24h`, `lastFailureAt`,
`lastFailureRoute`), `recent` (`[{ id, kind, level, route, message, createdAt }]`).

Useful queries:

```sh
# Last 20 ops events
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "SELECT id, kind, level, route, message, created_at FROM ops_events ORDER BY id DESC LIMIT 20;"

# Email failures in the last day
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "SELECT route, message, created_at FROM ops_events WHERE kind='email' AND level='error' AND created_at >= datetime('now','-1 day') ORDER BY id DESC LIMIT 20;"
```

Data stored in ops tables is sanitized: no emails, names, IP addresses, session tokens,
passwords or card data. `ops_events` is for diagnostics, not analytics. The scheduled job
deletes `ops_events` older than 90 days and expired `rate_limits`; a manual cleanup is only
needed after an incident or restore:

```sh
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "DELETE FROM ops_events WHERE created_at < datetime('now','-90 day');"
```

## 3. Logs and error reporting

**Where logs live:** Cloudflare dashboard → Workers & Pages → `wiastro-api-prod` → Logs
(Workers Logs), or stream them:

```sh
npx wrangler tail -c worker/wrangler.toml --env production --format pretty
npx wrangler tail -c worker/wrangler.toml --env production --format json --status error
```

**Log format:** one JSON line per event. Examples:

- `{"ops":"email","level":"error","route":"reset","message":"resend failed (status 500)"}`
- `{"ops":"api","level":"error","route":"PUT /api/data","message":"..."}`
- `{"ops":"billing","level":"error","route":"billing/webhook","message":"webhook failed (invoice.paid)"}`
- `{"ops":"client_error","level":"error","route":"/app/workouts","message":"TypeError: ... line 12 [source]"}`

**Backend errors:** unexpected API errors are caught in `handleRequest`, logged as `kind:"api"`,
stored in `ops_events` and returned to the client as a generic 500 message. Stack traces are not
returned to the browser and are not stored.

**Frontend error reporting:** the browser sends uncaught errors and unhandled promise rejections to
`POST /api/client-errors` (JSON `{ message, source, path, line }`, rate limited to 20 per hour per
address). The Worker redacts emails, bearer tokens and long token-like strings, drops query
strings from paths, then stores and logs the sanitized text. Client reports are never linked to
a user id or IP in storage. The endpoint returns `202 {ok:true}`; a failed report never breaks
the app.

**Error digest (Phase 10 code; on since 27 December 2026):** the daily cron can email a short error digest to the
owner. Production has `OPS_ALERT_EMAIL` set to `hello@wiastro.com` (Gate 3); the next 19:00 UTC cron run sends the first live digest. Set the Worker variable `OPS_ALERT_EMAIL` to a mailbox the owner checks (production
already has `RESEND_API_KEY`). When set, the 19:00 UTC cron counts `level='error'` rows in
`ops_events` newer than the last digest and sends one email with counts and sanitized routes
(no emails, tokens or user data). It is gated to `ENVIRONMENT=production`; without the
variable nothing is sent. After a successful send it records `kind='alert'` so the same errors
are not mailed twice. Failures appear as `email` / `ops_alert` in `ops_events` and the next
cron retries. Set it from the Cloudflare dashboard (Worker → Settings → Variables and Secrets)
or with `npx wrangler deploy -c worker/wrangler.toml --env production --var OPS_ALERT_EMAIL:owner@example.com`.
The address is not a secret and is not stored in git.

**Monitoring and alerting (Gate 3, configured 27 December 2026):** external uptime monitoring
runs on UptimeRobot (free plan) and Cloudflare Workers Observability Issues sends Worker error
alerts. Both alert `hello@wiastro.com`, and `OPS_ALERT_EMAIL` is set to the same address on
production. See “Phase 11 additions — monitoring and alerts” at the end of this file for monitor
IDs, alert policy IDs and response steps. No external error-tracking service (for example
Sentry) and no paid plan are in use.

## 4. Email delivery (Resend)

- Provider: Resend HTTP API, sender `WIASTRO <support@wiastro.com>` in production.
- Configuration: `RESEND_API_KEY` on the Worker. `GET /api/health` shows `emailConfigured`.
- Send attempts using Resend are recorded in `ops_events` as `kind:"email"` with `route` =
  `verify`, `reset` or `reminder`, `level:"info"` (`sent`) or `level:"error"`
  (`resend failed (status NNN)` or `network error`). Recipient addresses and message bodies are
  not logged when Resend fails.
- Failure behavior: register still returns 201 with `emailSent:false`; resend-verification returns 502 when Resend fails in production so the signed-in user knows to retry. `/api/auth/forgot-password` always returns the same generic 200 message for known, unknown and failed-delivery addresses (changed in Phase 7); the failure is recorded in `ops_events` (`kind='email'`, `route='reset'`, `level='error'`). This avoids showing whether an account exists during an outage.
- Check the admin ops view (`email.failures24h`, `lastFailureAt`, `lastFailureRoute`) or filter
  `ops_events` for `kind='email' AND level='error'`.
- Also check the Resend dashboard for delivery, bounce and complaint status, and confirm the
  sending domain is still verified.

Steps when email fails:

1. Call `/api/health`. If `emailConfigured` is false, the key is missing; set it:
   `printf '%s' "$RESEND_API_KEY" | npx wrangler secret put RESEND_API_KEY -c worker/wrangler.toml --env production`
2. Check `admin/ops` for the Resend status code. 401/403 = bad or revoked key; 429 = rate limit;
   5xx = Resend outage. Check the Resend status page.
3. If Resend is down, tell users to retry later. Account creation and training still work; email
   verification and password reset wait until email returns.
4. Test with a real temporary mailbox (not `example.com`; Resend rejects it) after any fix.

Rotate a leaked key: create a new key in Resend, `wrangler secret put RESEND_API_KEY`, then
revoke the old key. Note: the reminder unsubscribe links fall back to `RESEND_API_KEY` as their
signing key unless `REMINDER_SIGNING_KEY` is set. Set `REMINDER_SIGNING_KEY` to a random 32+ byte
string so key rotation does not invalidate old unsubscribe links.

## 5. Payments and Stripe monitoring

Status today: **payments are closed** (`paymentsEnabled:false`, `mode:"off"`). Billing code and
routes exist, but no Stripe keys are set in production. Setup steps are in `docs/STRIPE_SETUP.md`.
Do not set live keys or `ALLOW_LIVE_PAYMENTS` without explicit approval.

Tables:

- `stripe_events` — processed Stripe webhook event ids (idempotency). An event id is inserted
  before handling; a failed handler removes the row so Stripe can retry.
- `billing_events` — audit trail (`event_type`, `user_id`, `status`, `created_at`), no PII.
- `ops_events` — `kind:"billing"` for checkout/portal/webhook failures and payment failures.

Monitor Stripe in the Stripe dashboard → Developers → Webhooks (delivery attempts and response
codes) and → Events. Check local records:

```sh
# Recent billing events
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "SELECT event_type, status, created_at FROM billing_events ORDER BY rowid DESC LIMIT 20;"

# Recent webhook event ids
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "SELECT event_id, type, received_at FROM stripe_events ORDER BY received_at DESC LIMIT 20;"

# Billing errors in ops
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "SELECT route, message, created_at FROM ops_events WHERE kind='billing' ORDER BY id DESC LIMIT 20;"
```

Failure handling: Stripe retries failed webhook deliveries. If a webhook fails repeatedly, check
`ops_events` (`kind='billing'`) and Worker logs, confirm `STRIPE_WEBHOOK_SECRET` matches the
endpoint, then resend the event from the Stripe dashboard. Entitlement rules: `active` and
`trialing` = Premium; `past_due` keeps Premium during the grace period (`invoice.payment_failed`
records a warning); `canceled`, `unpaid` and `incomplete_expired` = Free. `cancel_at_period_end`
keeps Premium until Stripe sends the update that ends the period.

Refunds (Phase 10): subscribe the webhook to `charge.refunded` as well. A partial refund is
recorded in `billing_events` (`refund.partial`) and does not change access. A full refund sets
the account to Free, cancels any live subscription immediately and records `refund.completed`.
If Stripe cannot cancel the subscription the event returns 500 so Stripe retries, the account
keeps its previous plan until a retry succeeds, and `webhook.failed` is logged. Refunds are
issued manually from the Stripe dashboard or per the 30-day money-back process; there is no
self-service refund button. The production webhook is configured for the live endpoint, but
live payments stay disabled (`paymentsMode:"live-blocked"`).

## 6. Training reminder cron

Optional email: "A short WIASTRO session today?". Rules:

- Sent only when `ENVIRONMENT=production` **and** `RESEND_API_KEY` is set. Dev and local runs skip.
- Only to accounts with `reminders_enabled=1` (explicit opt-in from Account settings) **and**
  `email_verified=1`.
- Time zone: uses `setup.timezone` from the account's saved data (IANA zone via `Intl`, so daylight
  saving is handled automatically). Missing time zone falls back to UTC.
- Send time: each account is evaluated at **18:00 in its saved local time**. The Worker checks
  hourly (`0 * * * *`), so the matching local hour is sent exactly once per local day.
- Preferred days: `personalize.weekdays` (for example `['mon','wed','fri']`) is used when set.
  If no days are selected, `personalize.days` maps to a spread pattern (3 = Mon/Wed/Fri,
  4 = Mon/Tue/Thu/Sat, 5 = Mon–Fri, 6 = Mon–Sat, every day = all seven). No preference means
  every day.
- Skipped when the account already has a saved session whose date falls on that local day.
- Duplicate protection: `users.reminder_last_sent_date` stores the last successful local date;
  a second trigger, retry or hourly check cannot send twice on that local day.
- Each email links to `/app/workout?source=plan` and to a one-click unsubscribe URL
  (`/api/reminders/unsubscribe?token=<userId>.<hmac>`). Unsubscribe turns reminders off; the
  token is signed (`REMINDER_SIGNING_KEY`, else `RESEND_API_KEY`) and is not stored in the DB.
- Cron schedule: `0 * * * *` (minute 0 of every hour), configured in `worker/wrangler.toml` for
  top level and `[env.production.triggers]`. The owner error digest still runs once per day at
  19:00 UTC from the same hourly job. Migration `0007_reminder_schedule.sql` adds
  `reminder_last_sent_date`.
- Run summary: `ops_events` row with `kind='reminders'`, `route='scheduled'`, message
  `candidates N, sent N, skipped N, failed N`; each send is also an `email` / `reminder` op event.

Test locally without sending real email (dev environment skips sending):

```sh
npx wrangler dev -c worker/wrangler.toml --test-scheduled
# in another terminal:
curl -sS "http://localhost:8787/__scheduled?cron=0+*+*+*+*"
```

The log shows `{"reminders":"skipped","reason":"not-production"}`. Automated tests cover the
production path with a mocked Resend call, including DST, preferred days and duplicate checks:

```sh
npm run test:api -- worker/test/ops.test.js
```

Optional secrets/vars (worker/wrangler.toml comments): set `REMINDER_SIGNING_KEY` as a secret on
production; `API_URL` defaults to `https://wiastro-api-prod.chasetomseth.workers.dev` for
unsubscribe links.

## 7. Database backup and restore

D1 binding: `DB` → database `wiastro-production` (production) and `wiastro-dev` (dev).
Migrations live in `worker/migrations/` and are additive. Apply them **before** deploying a
Worker that needs new columns/tables:

```sh
npm run db:migrate:prod
npm run db:migrate:dev:remote
```

### Time Travel (quick recovery)

Cloudflare D1 Time Travel keeps point-in-time history: **7 days on the Workers Free plan, 30 days
on Workers Paid**. Confirm the current window and bookmarks:

```sh
npx wrangler d1 time-travel info wiastro-production -c worker/wrangler.toml --env production
```

Restore the whole database to a timestamp or bookmark (check the timestamp twice; this replaces
current data):

```sh
npx wrangler d1 time-travel restore wiastro-production -c worker/wrangler.toml --env production \
  --timestamp "2026-12-24T12:00:00Z"
# or
npx wrangler d1 time-travel restore wiastro-production -c worker/wrangler.toml --env production \
  --bookmark "<bookmark-from-info>"
```

The command prints the bookmark of the state before the restore. Keep it: it is the undo point.
After a restore, check `/api/health`, sign in with a test account, and confirm `GET /api/data`
returns the expected version.

### Manual export (off-site copy)

```sh
npx wrangler d1 export wiastro-production -c worker/wrangler.toml --env production --remote \
  --output backup-$(date +%Y%m%d-%H%M).sql
```

The export contains personal data (emails, names, password hashes, progress). Store it encrypted
and access-controlled; do not commit it or leave it in a shared workspace. Delete old copies when
no longer needed. For a schema-only copy add `--no-data`; for specific tables add
`--table users --table user_data`.

### Restore from a manual SQL export

Do not import a full dump over the live database: it contains `CREATE TABLE` statements and
would conflict with existing tables. Instead:

1. Create a recovery database: `npx wrangler d1 create wiastro-recovery`.
2. Import the SQL file: `npx wrangler d1 execute wiastro-recovery -c worker/wrangler.toml --remote --file backup-YYYYMMDD-HHMM.sql`
   (check the export header for the target name and follow the prompt).
3. Verify row counts and a test login against the recovery database.
4. Point the production binding at the recovery database: change `database_id` under
   `[[env.production.d1_databases]]` in `worker/wrangler.toml`, apply any missing migrations, then
   deploy the production Worker and check `/api/health`. Keep the old database until the recovery
   is confirmed.

### Off-site encrypted backups (Gate 4 — complete, 31 December 2026)

**Status: complete, 31 December 2026. First production backup and restore test both passed; daily backups are active.**
The daily backup and monthly restore-test workflows exist in the private repo
`chasetomseth-web/wiastro-backups`. Repository variable `BACKUP_ENABLED=true`: the daily backup at
08:00 UTC and the monthly restore test on day 1 at 09:00 UTC are active. Evidence:
`docs/phase11-evidence/backup-restore-drill.md`. Gate 4 is complete. BorgBase support contact is
deferred and is not an active task.

- **Storage:** BorgBase free plan repo `wiastro-backups` (US region, `ssh://fa1lgzic@fa1lgzic.repo.borgbase.com/./repo`), client-side encrypted with Borg (`repokey-blake2`). One SSH key only, `wiastro-automated-backups` (id `252733`), with append-only access. No full-access key exists. Stale-backup alert is set to 2 days and was tested successfully to the owner's confirmed alert mailbox. The BorgBase ed25519 host key is pinned in both workflows.
- **Format and version:** `format: borg1`, `borgVersion: LATEST`. The repo is now initialized. Borg 1.4.4 client worked with it in both runs. Two archives exist: `wiastro-production-20261231T042302Z` (first run) and `wiastro-production-20261231T043508Z` (rerun).
- **Read-only API check (31 December 2026):** the BorgBase GraphQL API returned one repository: id `fa1lgzic`, name `wiastro-backups`, region `us`, path `ssh://fa1lgzic@fa1lgzic.repo.borgbase.com/./repo`, host `box-us13.borgbase.com`, format `borg1`, `borgVersion: LATEST`, `quotaEnabled: false`, usage `0.0`, `lastModified: null` (empty, not initialized, no backup yet). Append-only keys: `252733` only. Full-access keys: none. SSH keys: one key, id `252733`, name `wiastro-automated-backups`, SHA-256 fingerprint `AlmeaY4pIaXunU15Ny6Y6paqk15DCQ4ZAu94JeCHxXo`. This matches the expected configuration. This was the state before the first run. The API token was kept out of files, docs and chat.
- **Automation:** GitHub Actions in the private repo `chasetomseth-web/wiastro-backups` — `backup.yml` (daily at 08:00 UTC and manual) and `restore-test.yml` (day 1 of each month at 09:00 UTC and manual). Both workflows require a Borg 1.x client and fail before any repository access if `borg --version` is not 1.x. Secrets stored there (names only as of 31 December 2026): `BORG_SSH_KEY`, `BORG_PASSPHRASE`, `CLOUDFLARE_API_TOKEN` (Account → D1 → Edit) and `CLOUDFLARE_ACCOUNT_ID`. The two Cloudflare values came from the approved environment and were saved with the GitHub API without printing them. No secret values are printed or committed. GitHub check on 31 December 2026: repository variable `BACKUP_ENABLED` is `true` after the successful rerun. The Cloudflare token was checked the same day: active, and it lists D1 databases including `wiastro-production`. The first export confirmed the D1 Edit scope.
- **Backup job:** exports `wiastro-production` with Wrangler `4.177.0` into the runner temporary folder, encrypts it into a Borg archive `wiastro-production-YYYYMMDDTHHMMSSZ`, deletes the plaintext in an always-run step, checks the archive listing, and audits the 90-day limit. It never prunes or deletes archives. A failed run sends the GitHub failed-workflow email.
- **Restore test:** downloads and decrypts the newest archive into a temporary local SQLite database in the runner, checks `PRAGMA integrity_check`, 5 migrations, 20 required tables, foreign keys and row counts, then deletes the temporary files. It never contacts Cloudflare or production.
- **Cloudflare plan:** Workers Free. D1 Time Travel window is 7 days. A separate off-site copy is still required.
- **D1 export pause:** a D1 export blocks other database requests during the run. The dev test took 3.5 s warm (22.8 s cold including tool startup). The two production exports on 31 December 2026 each took about 17 s.
- **First backup attempt (31 December 2026, run `52900766703`):** owner approval was given and `BACKUP_ENABLED` was set to `true`. Steps 1–9 passed: Borg 1.4.4 client check, SSH setup, first-time repo init, D1 export (20,620 bytes, 295 lines, about 17.8 s of export time), encrypted upload and plaintext deletion. Archive `wiastro-production-20261231T042302Z` exists in BorgBase (20.62 kB original, 3.25 kB compressed; repo usage 0.1024 MB, lastModified `2026-12-31T04:23:21Z`). Step 10 "Verify uploaded archive listing" failed: the always-run cleanup step "Delete temporary plaintext files and SSH key" ran before it and removed the SSH key and known_hosts, so `borg list` could not connect. Step 11 (90-day retention audit) was skipped. The restore test did not run. Fix applied: the cleanup step was moved to the end of the job (commit `271e4c5b7c19`), and `BACKUP_ENABLED` was set back to `false` until the fixed rerun passed.
- **Successful rerun (31 December 2026, run `52902278507`):** `backup.yml` passed all steps. D1 export: 20,620 bytes, 295 lines, about 17 s. Archive `wiastro-production-20261231T043508Z` uploaded (20.62 kB original, 3.25 kB compressed, 0 B new deduplication). Archive listing verified, 90-day retention audit passed, plaintext and SSH key deleted. The cleanup step was moved to the end of the job in commit `271e4c5b7c19` before this run.
- **Restore test (31 December 2026, run `52902418290`):** `restore-test.yml` passed all steps. Newest archive `wiastro-production-20261231T043508Z` decrypted (20,620 bytes) into a temporary local SQLite database: `PRAGMA integrity_check` ok, 5 migrations (expected 5), 20 required tables present, foreign key check ok, `ops_events` 59 rows, `d1_migrations` 5 rows, all other tables 0. Temporary database and SSH key deleted.
- **Alerts:** GitHub built-in failed-workflow email notification is configured by the owner on the default GitHub notification email; BorgBase sends a stale-backup alert after 2 days.
- **Same-provider note:** production runs on Cloudflare; backups are on BorgBase with separate credentials. GitHub Actions runs the workflow and holds the secrets. Losing the GitHub or BorgBase account needs the passphrase from the owner's password manager and the local encrypted copy.

#### Option A monthly maintenance (manual, not automated)

The daily workflow never prunes. The owner does maintenance outside the workflow from a computer
with a BorgBase key and the passphrase from the password manager:

1. List archives: `borg list --short "$BORG_REPO"`. Delete any archive older than 90 days.
2. Prune to the newest 30 daily copies: `borg prune --list --keep-daily 30 "$BORG_REPO"`.
3. Compact to free space. With an append-only key, prune only marks archives; use BorgBase
   **More → Compact repository** (or the **Compaction** tab), or `borg compact` with an offline
   full-access key. No full-access key exists today; server-side compaction keeps it that way.
4. Confirm the remaining archives are all within 90 days and record the maintenance date.

The backup workflow also fails with a GitHub email if any archive is older than 90 days. It does
not delete anything.

#### Local independent encrypted copy (owner)

Keep one current encrypted copy on the owner's computer, separate from GitHub and BorgBase:

1. On the owner's computer, install Borg and add a BorgBase SSH key for that computer (append-only is enough) if none exists.
2. Load the passphrase from the password manager into `BORG_PASSPHRASE` without echoing it.
3. Extract the newest archive into a private temporary folder (`borg extract "$BORG_REPO::<archive>" wiastro-production.sql`).
4. Put the file into the owner's encrypted storage (OS-encrypted drive, VeraCrypt or AES-256 archive), then delete the plaintext SQL and clear shell history.
5. Keep only the current copy; delete local copies older than 90 days. Never commit or paste the file or passphrase.

#### Approved retention periods (provisional, 28 December 2026)

The owner provisionally approved these periods for documentation only. No automatic deletion is
implemented for these tables. The scheduled cleanup deletes only expired `rate_limits` rows and
`ops_events` older than 90 days. Do not add deletion for other tables without explicit owner
approval after legal review.

| Data | Retention |
|---|---|
| `moderation_actions` | 24 months |
| Resolved `reports` | 24 months after resolution |
| `billing_events` | 7 years |
| `stripe_events` | 90 days |
| `ops_events` | 90 days (already cleaned daily) |
| Backups | Maximum 90 days |

Rules:
- **Backups stay within 90 days.** Keep the newest 30 daily copies at each maintenance run; the
  hard limit is 90 days. Do not keep monthly copies for 12 months. Delete any backup older than
  90 days. This matches Privacy Policy section 2.9.
- Keep all records tied to an open appeal, incident, legal claim or legal hold protected from
  deletion. Apply the period above only after it closes.
- The moderation, report and financial periods need legal review before automatic deletion
  begins.

## 8. Rollback

- **Worker:** list versions and roll back to a previous version id:

  ```sh
  npx wrangler deployments list -c worker/wrangler.toml --env production
  npx wrangler rollback <version-id> -c worker/wrangler.toml --env production -m "reason"
  ```

  Migrations are forward-only. If a new Worker version expects new columns and you roll back the
  code, keep the new columns (additive migrations do not break older code). Never drop tables or
  columns as part of a quick rollback; use Time Travel if data itself is wrong.

- **Frontend (Cloudflare Pages):** list deployments, then use the Cloudflare dashboard
  (Workers & Pages → `wiastro-mind-trainer` → Deployments → Rollback) on the deployment to
  restore. Previous build ids and rollback targets are kept in `DEPLOY.md` and
  `LAUNCH_CHECKLIST.md`. GitHub Pages mirror: re-run or revert the workflow commit.
- **Secrets:** rolling back code does not restore secrets. Keep the previous value of a rotated
  secret in a password manager until the change is confirmed.

## 9. Incident procedures

1. **Bad deploy (site or API errors):** confirm with `/api/health` and a login. Roll back the
   Worker and/or Pages deployment (section 8). Re-run the local tests (`npm run test:all`) before
   deploying a fix.
2. **Resend outage or key failure:** follow section 4. Auth and training still work. If the key
   was revoked, replace it; if Resend is down, wait and advise users to retry.
3. **Stripe webhook failures:** follow section 5. Check the Stripe dashboard deliveries, the
   webhook secret, `ops_events` and Worker logs. Resend failed events from Stripe after a fix.
   If payments were live, pause checkout only if needed by unsetting `PAYMENTS_ENABLED` (keep the
   portal working so subscribers can manage billing).
4. **D1 unavailable or corrupt data:** `/api/health` returns 500/`ok:false`. Check Cloudflare D1
   status. Restore with Time Travel (section 7) or restore the latest export into a recovery
   database. Do not run destructive SQL against production without a fresh export or bookmark.
5. **Leaked secret (Resend, Stripe, Cloudflare token, GitHub token):** revoke it at the provider,
   create a new one, `wrangler secret put` it for the affected environment, redeploy if needed,
   check logs/ops for misuse. Rotate `REMINDER_SIGNING_KEY` too if it was the leaked value.
6. **Abusive or buggy account:** use admin routes to inspect (`GET /api/admin/users`,
   `PATCH /api/admin/users/:id`), or delete the account through the app/support flow. Do not
   store extra personal data in ops logs.
7. **Site down, database healthy:** check the Pages deployment and DNS; roll back Pages if the
   newest frontend build is the cause. Frontend errors show up as `client_error` ops events.

## 10. Privacy rules for operators

- Never log or paste passwords, session tokens, full email bodies, card data or API keys.
- Ops events and Worker logs must stay sanitized: use `recordOp` / `sanitizeText`; do not add
  `console.log` calls that print request bodies, headers or user rows.
- Admin access is limited to named accounts with `role='admin'`. Remove admin rights from
  accounts that no longer need them:
  `UPDATE users SET role='user' WHERE email='...';`
- Exports and D1 backups contain personal data. Store them encrypted, limit access and delete
  them when no longer needed.
- Account deletion (Account → Delete account) removes the user row, sessions, email tokens,
  progress and subscription link rows. Billing/tax records in Stripe (when payments are live)
  and email delivery logs in Resend follow those providers' policies; see the Privacy Policy.
- Reminder emails require explicit opt-in and include an unsubscribe link. Do not enable
  reminders for users yourself.

## 11. Release checklist (operations side)

1. Apply any new migrations for dev and production before deploying the new Worker.
2. Run `npm run test:all && npm run build`; all tests must pass.
3. Deploy Worker (if changed) and Pages (preview then production) as described in `DEPLOY.md`.
4. Check `/api/health`, sign in, play one exercise, and check `/api/admin/ops` for errors.
5. Record Worker version ids and Pages deployment ids as rollback targets.
6. Keep payments closed (`PAYMENTS_ENABLED` unset) until checkout has been tested in Stripe test
   mode and live payments are explicitly approved.


## Phase 4 — operational readiness procedures

No paid service or external subscription was added in Phase 4. Use existing Cloudflare, Resend, Stripe and the admin ops endpoint.

### Health checks

- `GET https://wiastro-api-prod.chasetomseth.workers.dev/api/health` returns `ok`, `env`, `emailConfigured`, `paymentsConfigured`, `paymentsEnabled`, `paymentsMode`. Use it as the first check in any incident.
- `GET https://app.wiastro.com` and `GET https://app.wiastro.com/privacy` should return 200 and the current asset hash in the HTML.

### External uptime check (completed in Phase 11, 27 December 2026)

> **Completed (Gate 3):** UptimeRobot now monitors the API health endpoint, `https://app.wiastro.com` and `https://www.wiastro.com` every 5 minutes and alerts `hello@wiastro.com`. See “Phase 11 additions — monitoring and alerts” at the end of this file. The original Phase 4 instructions below are kept for history.

No monitor was configured in Phase 4. To add one without paid services, create a free uptime-monitor account (for example a free HTTP monitor plan) and watch:

1. `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` expecting HTTP 200 and body containing `"ok":true`.
2. `https://app.wiastro.com` expecting HTTP 200.

Point alerts at the support mailbox. Do not add a paid plan without owner approval. Until a monitor exists, rely on Cloudflare analytics and user reports.

### Error and failure visibility

- `GET /api/admin/ops` (admin bearer token) returns counts, email failures and recent sanitized ops events. Use it after any report of failed email, failed payment or client error.
- Client errors arrive through `POST /api/client-errors` and are sanitized (no emails, tokens or long token-like strings, max 5 per page session). Server errors and billing errors are also stored as sanitized events.
- Email failures: Resend delivery failures are recorded by `trackEmail` without recipient addresses. Check `GET /api/admin/ops` for email failure counts before blaming the user's inbox.
- Payment failures: `invoice.payment_failed` and subscription status changes are saved in `billing_events` and `ops_events`; the account keeps Premium during `past_due` retries and the Premium/Account screen shows the status. Stripe's own dashboard is the source for retry state.
- There is **no automated alert email or pager yet**. A scheduled follow-up could email `OPS_ALERT_EMAIL` when new error events exist; it is not implemented and not claimed.

### Support request workflow

1. Users email `support@wiastro.com` or use `/contact` and `/data-requests`.
2. Ask for the account email and, for game issues, the approximate time and exercise name. Never ask for a password.
3. For data export or deletion requests where the user cannot sign in, verify control of the account email before acting. Prefer the in-app Account page buttons when the user can sign in.
4. For billing issues once payments are open: use the Stripe dashboard to find the customer by email, check status and invoices, and direct the user to Account → Manage billing for card updates or cancellation.
5. Do not paste passwords, tokens, session cookies or full card data into tickets, ops events or logs.

### Account deletion with a subscription

- `DELETE /api/account` cancels an active Stripe subscription immediately before removing data. If Stripe cannot confirm the cancellation, the API returns 502, keeps the account, and records `account.delete.cancel-failed` in ops/billing events. Retry after checking Stripe status and the Worker's Stripe key. Accounts with no subscription or an already-canceled one delete normally.

### Database recovery and rollback verification

- Backup: Cloudflare D1 Time Travel. Bookmark before each migration or risky release. Restore steps are in the backup section above; test a restore only into a non-production copy or with an explicit owner decision.
- Worker rollback: `npx wrangler rollback <version-id> -c worker/wrangler.toml --env production`. Record the current version from `npx wrangler versions list` before deploying.
- Pages rollback: Cloudflare dashboard → Pages → deployments → select the previous production deployment. Record its ID before each deploy.
- Phase 4 rollback targets are in `DEPLOY.md`. Additive migrations mean an older Worker ignores the new columns/tables.
- Rollback has not been exercised in production in Phase 4; verify the target version appears in `wrangler versions list` and deployment list rather than by rolling back the live site.


## Phase 5 additions

- Billing webhook ordering: migration `0004_billing_event_order.sql` adds `event_created` and `subject_id` to `stripe_events`. If a late event is older than the newest processed event for the same subscription, the webhook returns `{received:true, stale:true}` and records `webhook.stale` in billing events. Duplicate events still return `duplicate:true`.
- Reading comprehension now serves original passages; a report about passage wording is a content issue, not a data issue.
- Beta support uses `support@wiastro.com` and the Account "Send beta feedback" email link. See `docs/BETA_PLAN.md`.
- Stripe test-mode steps are listed in `docs/STRIPE_TEST_PLAN.md`; test-mode evidence exists, and isolated testing requires a dedicated test Worker/webhook before changing production secrets.

## Phase 7 additions (25 December 2026)

- **Forgot-password failures:** delivery failure no longer returns 502. The response is the same generic 200 as an unknown address; the failure stays visible in `GET /api/admin/ops` and `ops_events`.
- **Daily cleanup:** the scheduled cron deletes expired `rate_limits` rows and `ops_events` older than 90 days before sending reminders. `rate_limits` and `ops_events` stay bounded without a manual SQL step.
- **Backup drill:** an isolated restore drill passed on 25 December 2026. Production export → temporary D1 config with a different id → 4 migrations, 9 tables and matching row counts; temporary files deleted. Production had 0 user rows at drill time. Record: `docs/phase7-evidence/restore-drill.md`.
- **Time Travel:** retention is 7 days on Free / 30 days on Paid; confirm the Workers plan and run `npx wrangler d1 time-travel info wiastro-production -c worker/wrangler.toml --env production` for the current bookmark. A scheduled off-site export is still an owner decision.
- **Rollback:** Worker rollback target `1a6cb61d-f439-4f11-9a19-d5f7a9714162` and Pages rollback target `79a49055-523f-4b28-8349-2dedfc8b186b` were confirmed in the deployment lists. No live rollback was exercised.
- **Uptime and alerting:** still no external monitor or alert destination. Owner steps are in `docs/PHASE7_OPERATIONS_REVIEW.md` section 1.
- **Email with a real mailbox:** completed 27 December 2026 (Gate 2) for verification, resend, reset, reminders, unsubscribe, moderation notice, rate limiting and deleted-account login. Results: `docs/phase11-evidence/email-matrix.md`.
- **Resolved in Phase 8:** progress saves wait 400 ms after a change, but pending saves now flush with `keepalive` on `pagehide` and on `visibilitychange` when the tab becomes hidden. A fast reload or tab close no longer drops the newest change. Only one save request runs at a time, so saves cannot race each other with the same version number. See `docs/PHASE8_FINAL_RELEASE_REPORT.md`.

## Phase 11 additions — moderation, age assurance and underage reports (Gate 5, 31 December 2026)

### Roles and contact

- **Initial administrator:** the owner-approved WiAstro account (email in owner records only, not written in this public repo).
- **Initial moderator:** the owner of WiAstro. No other moderator is named. No additional moderator hiring is authorized.
- **Moderation contact:** `support@wiastro.com`. Reports, moderation notices and appeals point here.
- **Target:** acknowledge moderation reports within **2 business days**. The policy appeal reply aim stays 30 days.
- **Age assurance:** 18+ self-attestation with clear disclosure. The UI says age is self-reported and not an identity check. No ID, date of birth or selfie is collected.
- Evidence: `docs/phase11-evidence/gate5-moderation.md`.

### Production admin promotion (done 31 December 2026)

The owner account `wiastromindtrainer@gmail.com` was registered and set to `admin` with the SQL in the Admin access section above and in `DEPLOY.md`, with owner approval. `GET /api/admin/ops` and `GET /api/admin/users` returned 200. The live moderation test passed (28/28 checks) and all 4 throwaway accounts were deleted. Payments stayed off and no deploy was made. Full record: `docs/phase11-evidence/gate5-moderation.md`.

Owner login: verify the email from the verification message, then use **Forgot password** on `https://app.wiastro.com` to set a password you control. After the next deploy updates policy versions to `2026-12-31`, accept the current policies when asked.

### Underage-account report process

1. Receive the report at `support@wiastro.com` or through an in-app report. Treat it as urgent.
2. Reply within 2 business days to confirm receipt. Do not ask a minor for a government ID or photo.
3. Review the account with the admin tools (`GET /api/admin/users`, `/app/moderation`). Use only the information needed for the decision.
4. If credible, restrict community posting or suspend the account. Suspension blocks login, revokes sessions and hides public content. Remove content that breaks the Community Standards.
5. Tell the account holder (or a parent or guardian who contacts support) that the service is for adults aged 18 and older. Explain the account deletion route (`/data-requests` or account settings). Delete the account when the report is confirmed or when deletion is requested.
6. Log the decision and reason in `moderation_actions` with opaque identifiers only. Do not copy report details or emails into public docs.
7. If the report involves a child under 13, a legal request or unclear facts, pause and get legal advice before deleting or sharing data.
8. Tell the person how to appeal to `support@wiastro.com`. The policy appeal window is 30 days.

## Phase 11 additions — monitoring and alerts (Gate 3, 27 December 2026)

All alert mail goes to `hello@wiastro.com`. No paid plan or paid service was added. Live payments stay off.

### What monitors and alerts exist

| Service | Check | Interval | Alert to |
|---|---|---|---|
| UptimeRobot monitor `805174600` | `https://www.wiastro.com` HTTP 200 | 300 s | `hello@wiastro.com` (down and recovery) |
| UptimeRobot monitor `805174609` | `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` GET 200 | 300 s | `hello@wiastro.com` (down and recovery) |
| UptimeRobot monitor `805174615` | `https://app.wiastro.com` HTTP 200 | 300 s | `hello@wiastro.com` (down and recovery) |
| Cloudflare policy `3c0234d0203145f49d1fab10b8965345` | Workers Observability issue on `wiastro-api-prod` | first occurrence | `hello@wiastro.com` |
| Daily digest (`OPS_ALERT_EMAIL`) | `ops_events` errors since last digest, 19:00 UTC cron | daily | `hello@wiastro.com` |

- UptimeRobot account: `hello@wiastro.com`, plan FREE. Alert contact `9204254` is enabled for Up and Down on all monitors. The API health monitor must use `GET` (the Worker health route does not answer `HEAD`).
- Cloudflare automation `8ae53b11-a14d-4566-876a-efa9f744746b` is scoped to service `wiastro-api-prod` and fires on the first occurrence. It is linked to policy `3c0234d0203145f49d1fab10b8965345` (type `workers_observability_real_time_issue`). Workers Observability Issues is enabled on the Worker (`observability.issues.enabled = true`), and `worker/wrangler.toml` now sets `[observability.issues] enabled = true` so future deploys keep it on.
- The owner confirmed receipt of the UptimeRobot down and recovery emails and the Cloudflare monitoring alerts at `hello@wiastro.com`. Evidence: `docs/phase11-evidence/monitoring.md`.

### When an alert email arrives

1. **UptimeRobot down alert:** open `/api/health` (or `https://app.wiastro.com`). If the API fails, follow incident procedure 1 or 4 in section 9. If only the website fails, follow procedure 7. Check the Cloudflare dashboard status when the endpoint does not answer. After recovery, confirm the UptimeRobot recovery email arrives.
2. **Cloudflare Worker error alert:** open Cloudflare dashboard → Workers & Pages → `wiastro-api-prod` → Observability → Issues. Read the issue title and first occurrence. A `client_error` issue is a browser error sent to `POST /api/client-errors`; check the affected route, the current Pages deployment and asset status. A server/API issue comes with 5xx or uncaught errors; check `/api/health`, `GET /api/admin/ops` and `wrangler tail` (section 2 and 3). After a fix and verification with no new occurrences, set the issue status to Resolved in Cloudflare; it reopens automatically if it happens again. If an issue is noisy and not actionable, use Ignored instead.
3. **Daily error digest:** the email lists counts and sanitized routes only. Check `GET /api/admin/ops` or `ops_events` for the same window. A failed digest send is recorded as `email` / `ops_alert` in `ops_events` and the next cron retries. No digest is sent when there are no new errors.

### How to test alert delivery without disrupting production

- **UptimeRobot:** use Test Notification for the alert contact in the UptimeRobot dashboard. Do not pause a live monitor to test.
- **Cloudflare:** send a test for the policy with `POST https://api.cloudflare.com/client/v4/accounts/<account_id>/alerting/v3/policies/3c0234d0203145f49d1fab10b8965345/test` using the API token (never print the token). The response is `{"result":true,"success":true}`.
- **Digest:** covered by `npm run test:api -- worker/test/ops.test.js`; do not change production `OPS_ALERT_EMAIL` for a test.

### Known lessons

- On 27 December 2026 the API health monitor was set to `HEAD` and reported 404. Fixed to `GET` via the UptimeRobot API. If the API monitor shows 404, check `http_method` first.
- The same day, Cloudflare Issues caught one browser-side error group: 4 `client_error` reports (`Unable to preload CSS for /assets/AppRoutes-Dsso_Hx9.css`) on `/terms`, `/contact`, `/privacy` and `/cookies` between 03:42 and 03:43 UTC. It was not an API error; all routes and the CSS file returned 200 and there was no recurrence. The issue was marked resolved in Cloudflare. Keep an eye on repeat `client_error` issues after deploys: they can come from stale cached pages.
