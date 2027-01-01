# Gate 4 — Off-site encrypted backups and restore test evidence

Date: 31 December 2026
Status: **Complete** — the production backup and the restore test both passed
Backup workflows repo: `chasetomseth-web/wiastro-backups` (private), branch `main`
BorgBase repo: `wiastro-backups` (`fa1lgzic`), US region, format `borg1`, append-only key `252733`, no full-access key
Live payments: off before and after; production app code, settings and user data unchanged

## 1. Approval and activation

- The owner approved the first production backup and restore test on 31 December 2026, including the temporary D1 export interruption and activation of the daily schedule.
- `BACKUP_ENABLED` was set to `true` for the first run, set back to `false` after that run failed at verification, and set to `true` again for the fixed rerun.
- Workflow fix: commit `271e4c5b7c19` in `chasetomseth-web/wiastro-backups` moved the step "Delete temporary plaintext files and SSH key" to the end of the `backup.yml` job, after archive verification and the retention audit.

## 2. Runs

| Run | Workflow | Trigger | Started (UTC) | Result |
|---|---|---|---|---|
| `52900766703` | `backup.yml` | manual | 2026-12-31 04:22:36 | Failed at archive verification; export and upload passed |
| `52902278507` | `backup.yml` | manual | 2026-12-31 04:34:43 | **Success** (all steps) |
| `52902418290` | `restore-test.yml` | manual | 2026-12-31 04:35:50 | **Success** (all steps) |

The first failure: the always-run cleanup step ran before "Verify uploaded archive listing" and deleted the SSH key, so the verification and retention audit could not connect. No other step failed. The archive from that run (`wiastro-production-20261231T042302Z`) remains in the repository.

## 3. Backup run details (run `52902278507`)

- Borg client: 1.4.4. Repository was already initialized by the first run.
- D1 export: 20,620 bytes, 295 lines. Export step took about 17 s (04:35:08 to 04:35:25 UTC).
- Archive: `wiastro-production-20261231T043508Z`, fingerprint `6bc13b080e76eace3938b35f0658bb4c2f421e14492273a98d5949d6a7e56e97`.
- Archive content: 1 file, `wiastro-production.sql`, 20,620 bytes.
- Size: this archive 20.62 kB original, 3.25 kB compressed, 0 B new deduplicated (same content as the first archive). All archives: 41.24 kB original, 6.49 kB compressed, 4.96 kB deduplicated.
- Steps passed: required secrets, Borg 1.x check, SSH setup, repo check, export and upload, archive listing verification (`wiastro-production.sql` listed), 90-day retention audit ("no archive is older than 90 days"), cleanup of plaintext and SSH key.
- BorgBase API after the run: `currentUsage` 0.118784 MB, `lastModified` `2026-12-31T04:35:27Z`. Two archives exist, both dated 31 December 2026.

## 4. Restore test details (run `52902418290`)

- Newest archive selected: `wiastro-production-20261231T043508Z`.
- Decrypted export size: 20,620 bytes, imported into a temporary local SQLite database in the runner.
- `PRAGMA integrity_check`: `ok`.
- Applied migrations: 5 (expected 5).
- Required tables present: 20.
- Foreign key check: `ok`.
- Row counts: `ops_events` 59, `d1_migrations` 5; all other 18 tables 0 (`users`, `sessions`, `email_tokens`, `user_data`, `rate_limits`, `stripe_events`, `billing_events`, `profiles`, `posts`, `comments`, `reactions`, `follows`, `blocks`, `reports`, `moderation_actions`, `ranked_sessions`, `leaderboard_snapshots`, `leaderboard_badges`).
- Cleanup step removed the temporary plaintext database and SSH key. The restore test does not contact Cloudflare or production.

## 5. Retention and schedule

- Retention: Option A, maximum 90 days. Workflows never prune or delete. Monthly prune/compact stays manual (RUNBOOK section 7).
- `BACKUP_ENABLED=true` after the rerun: daily backup at 08:00 UTC and monthly restore test on day 1 at 09:00 UTC are active.
- Both archives are dated 31 December 2026 and are within the 90-day limit.

## 6. Scope and limits

- No production application code, Worker, Pages, payments or user data were changed. No production setting was changed; `BACKUP_ENABLED` is in the private backup repo only.
- The Cloudflare token Edit scope is confirmed by the successful D1 export.
- Production export time was measured twice at about 17 s; other runs may differ.
- This is an internal operational record, not legal or professional clearance.
