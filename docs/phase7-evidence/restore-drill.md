# Phase 7 database restore drill evidence

Date: 25 December 2026. Target: production D1 `wiastro-production` (`241bd772-62fc-4dff-9887-e315274d639b`).

## Production state at drill time

- Production rows before export: users 0, user_data 0, sessions 0, email_tokens 0, rate_limits 19, ops_events 16, billing_events 0, stripe_events 0.
- D1 Time Travel bookmark returned by `npx wrangler d1 time-travel info -c worker/wrangler.toml --env production wiastro-production`:
  `00000020-00000000-0000514c-13eb1229fb5386e7ade02091589e3181`.
- Time Travel is on by default. The retention window depends on the Workers plan: 7 days on Free, 30 days on Paid. Confirm the plan before relying on the window. No retention setting was changed.

## Drill steps

1. Exported production to a local SQL file with `wrangler d1 export wiastro-production ... --remote --output`. File size 8.1 KB; it held schema, 4 migration rows and operational rows only (no user rows at the time). The file was deleted after the drill.
2. Created a separate temporary config with a different database id (`00000000-0000-0000-0000-0000000007d1`, name `wiastro-recovery-drill`) and local persistence folder, so the restore could not touch the development or production database.
3. Imported the SQL file into the isolated local D1 with `wrangler d1 execute wiastro-recovery-drill ... --local --persist-to ... --file <backup>.sql`.
4. Queried migration count, row counts and table list in the isolated database.
5. Deleted the temporary config, local state folder and SQL export.

## Drill result

| Check | Result |
|---|---|
| Import | Success, no SQL errors |
| Applied migrations | 4 (`0001_init`, `0002_billing`, `0003_ops_reminders`, `0004_billing_event_order`) |
| Tables present | 9 (`users`, `sessions`, `email_tokens`, `user_data`, `rate_limits`, `ops_events`, `billing_events`, `stripe_events`, plus `sqlite_sequence`) |
| Row counts | Matched production: users 0, user_data 0, sessions 0, email_tokens 0, rate_limits 19, ops_events 16, billing_events 0, stripe_events 0 |
| Healthy restored schema | `PRAGMA defer_foreign_keys` import and integrity checks passed through D1 queries |

## Limit

Production held no user accounts at drill time, so the drill did not prove a test login against restored real user data. The schema and all row counts restored exactly. Repeat the user-data login check after the first real accounts exist. No production database data was changed during the drill.
