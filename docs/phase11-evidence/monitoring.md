# Gate 3 — Monitoring and alerts evidence

Date: 27 December 2026
Status: **Complete** (all Gate 3 acceptance criteria met)
Alert mailbox: `hello@wiastro.com`
Paid plans or services added: **none** (UptimeRobot FREE, Cloudflare free alert types / Workers Observability Issues open beta)
Live payments: **off** before and after (`paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`)

## 1. Owner confirmation

The owner confirmed on 27 December 2026 that the alert messages arrived at `hello@wiastro.com`:

- the Cloudflare monitoring alerts;
- the UptimeRobot downtime and recovery notification emails.

## 2. UptimeRobot (external uptime monitors)

Account: `hello@wiastro.com`, plan `FREE` (monitor limit 50; 3 monitors used). No paid upgrade.

| Monitor ID | Target | Method | Interval | Expected | State at gate close |
|---|---|---|---|---|---|
| `805174600` | `https://www.wiastro.com` | HTTP | 300 s | 200 | UP |
| `805174609` | `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` | GET | 300 s | 200 + `"ok":true` | UP |
| `805174615` | `https://app.wiastro.com` | HTTP (HEAD) | 300 s | 200 | UP |

- Alert contact `9204254`: email `hello@wiastro.com`, enabled for Up and Down (`UpAndDown`), attached to all three monitors.
- The API health monitor was initially set to `HEAD`; the Worker health route only accepts `GET`, so the monitor returned 404. It was corrected to `GET` through the UptimeRobot API (`editMonitor`, `http_method=2`) on 27 December 2026. The monitor returned to UP.
- Real incident `395409960202168874` (404 from the HEAD configuration, not an API outage): started `2026-12-27T02:58:00.874Z`, resolved `2026-12-27T03:15:10.874Z`.
- Alert deliveries confirmed through the UptimeRobot API:
  - Down email to `hello@wiastro.com` — status `SUCCESS`, `2026-12-27T02:58:02.000Z`.
  - Recovery email to `hello@wiastro.com` — status `SUCCESS`, `2026-12-27T03:15:12.000Z`.
- The owner confirmed receipt of both emails at `hello@wiastro.com`. A separate dashboard test notification was not sent; the real down/recovery pair satisfies the delivery check.
- Direct `GET /api/health` returned `200 {"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}` after the fix and at gate close.

## 3. Daily error digest (`OPS_ALERT_EMAIL`)

- Worker secret `OPS_ALERT_EMAIL` is set to `hello@wiastro.com` on `wiastro-api-prod` (set with `wrangler secret put`; value never printed).
- Production Worker secret names: `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY`, `RESEND_API_KEY`. No Stripe secret exists on production.
- The digest runs from the existing daily `0 19 * * *` UTC cron. No `kind='alert'` row exists yet because no 19:00 UTC cron has run since the address was set; the next run is 19:00 UTC on 27 December 2026. The digest logic is covered by `worker/test/ops.test.js` (14/14 passed on 27 December 2026).

## 4. Cloudflare Worker error notification (`wiastro-api-prod`)

Configured through the existing Cloudflare API token. No paid plan or paid service was added.

- Notification policy `3c0234d0203145f49d1fab10b8965345` — name `WiAstro API prod - Worker error notification` — alert type `workers_observability_real_time_issue`, `enabled: true`, email mechanism `hello@wiastro.com`.
- Workers Observability issue automation `8ae53b11-a14d-4566-876a-efa9f744746b` — name `WiAstro API prod - notify on first Worker issue` — `enabled: true`, scope `service` / `workers`, service `wiastro-api-prod`, trigger `occurrence_threshold`, threshold `1`, linked to policy `3c0234d0203145f49d1fab10b8965345`. This scopes alerts to the production API Worker only.
- Workers Observability Issues is enabled for the Worker (`observability.issues.enabled = true`), set through `PATCH /accounts/{account_id}/workers/scripts/wiastro-api-prod/script-settings`. No code deployment was made.
- `[observability.issues] enabled = true` was added to `worker/wrangler.toml` (dev and production) so a future deploy does not turn Issues off. `npx wrangler deploy --dry-run -c worker/wrangler.toml --env production` passed.
- An initial account-wide `workers_observability_issue_detected` policy was created and tested, then replaced by the scoped policy and automation above and deleted, so only the `wiastro-api-prod`-scoped policy remains.
- Test delivery: `POST /accounts/{account_id}/alerting/v3/policies/{policy_id}/test` returned `{"result":true,"success":true}` for the final policy (and for the earlier test policy). The owner confirmed receipt of the Cloudflare monitoring alerts at `hello@wiastro.com`.
- The policy stays enabled and re-checked at gate close; only one alerting policy exists.

## 5. Check of Cloudflare production Worker log events

The owner was told the alert email came from the new Cloudflare notification. The events were checked directly:

- The automation sent a notification at `2026-12-27T03:42:32Z` (`status: succeeded`) for Cloudflare issue group `2c6bdca8-26e7-4f5d-8184-88903f87d277`.
- That group contains **4** Worker log events, not test events generated by Freebuff. They are browser error reports sent to `POST /api/client-errors` and logged by the Worker as `client_error`:
  - message `Unable to preload CSS for /assets/AppRoutes-Dsso_Hx9.css line 0 [render]`
  - routes `/terms` (03:42:14Z), `/contact` (03:42:17Z), `/privacy` (03:42:33Z), `/cookies` (03:43:45Z)
  - matching D1 rows: `ops_events` id 159–162, `kind='client_error'`, `level='error'`.
- These are client-side (browser) CSS preload reports, not server or API errors. Checks made:
  - `/api/health` returned `ok:true` with payments off; no API or billing errors were recorded.
  - `https://app.wiastro.com/`, `/terms`, `/contact`, `/privacy` and `/cookies` all returned 200.
  - `/assets/AppRoutes-Dsso_Hx9.css` returned 200 `text/css` (45,954 bytes) at check time.
  - The matching old JS chunk `/assets/AppRoutes-Dsso_Hx9.js` now returns the 200 HTML fallback (old hashed JS is gone), which is consistent with a browser using a stale cached bundle or a transient asset fetch failure.
  - No new occurrences arrived after 03:43:45Z; the count stayed at 4.
- Cloudflare issue `2c6bdca8-26e7-4f5d-8184-88903f87d277` was marked `resolved` through the Cloudflare API after these checks. Cloudflare automatically changes a resolved issue back to `active` if the same failure occurs again.
- The only other `client_error` row in production is the earlier older smoke-test row from 24 December 2026; `ops_events` total is 50.

## 6. Gate 3 acceptance checklist

| Criterion | Result |
|---|---|
| API health and website monitors are UP with 5-minute (300 s) intervals | Pass — 3 monitors UP, interval 300 s |
| Down and recovery alerts reach the mailbox | Pass — UptimeRobot down and recovery emails `SUCCESS`; owner confirmed receipt at `hello@wiastro.com` |
| `OPS_ALERT_EMAIL` is set to the final mailbox | Pass — `hello@wiastro.com` |
| Cloudflare Worker error notification exists for `wiastro-api-prod`, is enabled and targets the same mailbox | Pass — scoped policy + automation enabled; Issues enabled on the Worker |
| Alert delivery tested without disrupting production | Pass — Cloudflare API test notifications accepted; production code unchanged; `/api/health` OK |
| No paid plan or paid service added | Pass — UptimeRobot FREE; Cloudflare free alert type/open beta |
| Live payments stay off | Pass — `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"` |
| Docs updated and evidence recorded | Pass — this file plus `docs/RUNBOOK.md`, `LAUNCH_READINESS.md`, `docs/PHASE11_OWNER_CHECKLIST.md` |
