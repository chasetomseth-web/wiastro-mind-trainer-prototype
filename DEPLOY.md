# WIASTRO Mind Trainer backend — deploy and operate

The API is a Cloudflare Worker with a D1 database. The app is the existing React/Vite
frontend on Cloudflare Pages. Progress and accounts are stored in D1.

Cloudflare is driven with Wrangler from this workspace. No Cloudflare MCP connector is
linked to this chat. Wrangler uses the project secret `CLOUDFLARE_API_TOKEN`.

## Current production state (2 January 2027)

- **Frontend:** deployed from commit `4608573` to Cloudflare Pages `wiastro-mind-trainer`, live at
  `https://app.wiastro.com`; current entry asset `assets/index-CiCt9yVm.js`.
- **API Worker:** `wiastro-api-prod`, live at `https://wiastro-api-prod.chasetomseth.workers.dev`;
  `/api/health` returns `ok:true`, `env:"production"`, `emailConfigured:true`,
  `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"live-blocked"`.
- **Payments:** live Stripe secrets are configured, but `PAYMENTS_ENABLED` and
  `ALLOW_LIVE_PAYMENTS` are unset. Checkout stays closed. Do not change live Stripe settings
  without written owner approval.
- **Reminder cron:** hourly `0 * * * *`; each account is evaluated at 18:00 in its saved time
  zone on preferred days. Migration `0007_reminder_schedule.sql` adds
  `users.reminder_last_sent_date`. Production D1 migration/deploy status must be confirmed before
  relying on the new reminder behavior; the current code and docs are the source of truth.
- **CI:** run `53310154057` for commit `4608573` passed unit/API/web tests and exposed two
  Chromium onboarding failures caused by a second primary Home button. That button was changed to
  a secondary action in the next commit; re-run CI after pushing.

## Environments

| Environment | Worker | Database | Frontend |
|---|---|---|---|
| dev (local) | `wrangler dev -c worker/wrangler.toml` on port 8787 | local D1 (`.wrangler/state`) | `npm run dev` on port 3000; Vite proxies `/api` to port 8787 |
| dev (remote) | `https://wiastro-api.chasetomseth.workers.dev` | `wiastro-dev` (`b5c0d8f8-1aed-47f6-8adb-082d53996761`) | `https://preview.wiastro-mind-trainer.pages.dev` (Pages branch `preview`, built with `VITE_API_URL` = dev Worker) |
| production | `https://wiastro-api-prod.chasetomseth.workers.dev` | `wiastro-production` (`241bd772-62fc-4dff-9887-e315274d639b`) | `https://app.wiastro.com` (Pages branch `main`, built with `VITE_API_URL` = prod Worker) |

The GitHub Pages copy (`https://chasetomseth-web.github.io/wiastro-mind-trainer-prototype/`)
is a mirror built by `.github/workflows/deploy.yml` against the dev Worker.

## Local development

```sh
# Terminal 1: API on http://127.0.0.1:8787 with a local D1 database
npm run db:migrate:dev        # apply schema locally (once)
npm run api:dev

# Terminal 2: frontend on http://localhost:3000 (proxies /api to 8787)
npm run dev
```

Local sign-in, email verification and password reset work without an email provider:
the API logs the message and returns a `devVerifyLink` / `devResetLink`. The app shows
that link in the UI in development mode only (`ENVIRONMENT=dev`).

## Tests

```sh
npm test          # API + web unit and integration suites
npm run test:api  # 107 tests: real Worker + D1 in workerd, including saves, Resend calls, mocked Stripe lifecycle, ops and reminder scheduling
npm run test:web  # 203 tests: API client, save flush, email, migration, merge, game audit, content quality, legal pages, science, workouts, personalization, programs, entitlements, error reporting
npm run test:e2e  # Playwright cases (desktop + mobile Chromium) against the local Worker, D1 and Vite; CI runs Chromium plus selected Firefox checks
npm run test:e2e -- e2e/accessibility.spec.js  # accessibility (axe) checks only
FULL_PROGRAM=1 npm run test:e2e -- e2e/program-full.spec.js --project=desktop-chromium  # opt-in full program completion (about 7.5 minutes)
npm run test:all  # npm test + npm run test:e2e
npm run build     # production frontend build
```

Playwright setup: `npx playwright install --with-deps chromium firefox` once per machine. The E2E suite
starts its own local API and Vite servers, covers accounts, progress saving, all 16 game engines,
workouts (start, auto-advance, exit, resume, partial summary, history), programs (enroll, initial
assessment, first session), pause and resume, free/Premium gates, legal links, reminder consent,
accessibility (axe) and layout on 1440×900 and 390×844. The full program completion test is
opt-in with `FULL_PROGRAM=1` because it takes about 7.5 minutes. See `e2e/README.md`.

Billing setup and go-live steps are in `docs/STRIPE_SETUP.md`; free/Premium rules are in
`docs/PREMIUM_MATRIX.md`; operations, backup and recovery steps are in `docs/RUNBOOK.md`.

GitHub Actions (`.github/workflows/deploy.yml` and `ci.yml`) runs the unit, API and E2E tests
before the GitHub Pages mirror deploys. Cloudflare Pages and Workers are deployed from this
workspace by Wrangler, so the release rule below is mandatory there.

## Push and release routine (keep GitHub and Cloudflare in step)

After a change is implemented and tested:

```sh
# 0. All checks must pass before anything goes live. Do not deploy on a failure.
npm run test:all && npm run build

# 1. Push to GitHub. This runs the test gate, then the GitHub Pages mirror workflow.
git push origin HEAD:main

# 2. Dev API and preview site (remote dev environment)
npx wrangler deploy -c worker/wrangler.toml \
  --var ENVIRONMENT:dev \
  --var APP_URL:https://preview.wiastro-mind-trainer.pages.dev
VITE_API_URL=https://wiastro-api.chasetomseth.workers.dev npm run build
npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch preview --commit-dirty=true

# 3. Production (only after the checks pass; owner approved this routine)
npm run db:migrate:prod                                   # safe when no migrations are pending
npm run api:deploy:prod
VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build
npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch main --commit-dirty=true
```

Then check the live site (see "Verify a deployment").

## Current live releases (1 January 2027)

| Piece | Live value |
|---|---|
| Production Worker | `wiastro-api-prod`: version `7baecc2c-313a-4658-82ac-b4ceb029f28b` (source `502931b`: guided onboarding and Gate 4–6 corrections, policy version `2026-12-31`). Health: `emailConfigured: true`, `paymentsConfigured: false`, `paymentsEnabled: false`, `paymentsMode: off`. Cron `0 19 * * *` (reminders plus daily ops cleanup). **Rollback target:** `e974e8e8-d2a0-400c-9976-bab191efc3ba` (declined-checkout fix `ef4fa3e`). |
| Production Pages | `app.wiastro.com`, deployment `f01cd537-f49a-41cb-8791-67c05e8126e1` (branch `main`, source `502931b`: guided onboarding, five-link mobile nav, admin-only moderation, production build with the landing-hero preload removed). **Rollback target:** `968544fa-6835-4842-ac9b-35714b086f4d` (previous production, source `30c84fe`). |

**CI status (1 January 2027):** the workflow failed for `502931b` (run `53073133452`) and `08ccde3` (run `53073406489`) at the end-to-end step on 6 stale test expectations. Test-only fix `56d1e49` was pushed to `main` with owner approval. **Workflow run `53079804829` for `56d1e49` completed success:** `Unit, API and end-to-end tests` (API 92, web 199, e2e 95 passed, 13 skipped, 0 failed), `Build GitHub Pages site`, and `Deploy GitHub Pages mirror` all passed. The GitHub Pages mirror root returns 200 and serves the new build (`assets/index-BFadwjIl.js`). Cloudflare production was not changed by this push.
| Dev Worker | `wiastro-api` version `599e5b10-d944-4424-b2fb-287b9a52b770` (Phase 3, commit `a203c78`). **Rollback target:** `f5425c20-0ea3-4d56-a73a-207eeeeee3e0`. |
| Preview Pages | `preview.wiastro-mind-trainer.pages.dev`, deployment `de6eacd9-0ecc-4bb0-9074-e491de0185a4` (branch `preview`, source `a203c78`). **Rollback target:** `44f603ea-2a39-44d4-a475-c9b8597404cf`. |
| Production D1 | `0001_init.sql` through `0005_phase9.sql` applied; 0 users after Phase 9 acceptance cleanup (deleted). Pre-Phase 9 Time Travel bookmark recorded in the Phase 9 deployment record below. No production data was changed by the homepage rollout. |
| Dev D1 | `0001_init.sql` through `0005_phase9.sql` applied; local E2E accounts only live in this workspace's `.wrangler/state` |
| Payments | Closed: no Stripe secrets set, `PAYMENTS_ENABLED` not set; `/api/health` reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. |
| Reminders | Prod secret `REMINDER_SIGNING_KEY` set (value not stored in git). Cron runs daily at 19:00 UTC; sends only to production, verified, opted-in users who have no session that UTC day. |

New commits after these builds can be docs-only; if a commit changes frontend or Worker code,
rebuild and redeploy so the live site matches the commit.

## Rollback

Keep these commands ready. Use them if a deploy causes a problem.

| What | How |
|---|---|
| Frontend (Pages) | Cloudflare dashboard → Workers & Pages → `wiastro-mind-trainer` → Deployments → find the last good deployment → **Rollback to this deployment**. The deployment before the first cloud release is `40e595f8-925f-42ea-8463-2fecf45853af` (browser-only build, no accounts). |
| Worker (API) | `npx wrangler deployments list -c worker/wrangler.toml --env production`, then `npx wrangler rollback <VERSION_ID> -c worker/wrangler.toml --env production`. The same works for dev without `--env production`. |
| Database (D1) | Time Travel is on by default. `npx wrangler d1 time-travel info wiastro-production -c worker/wrangler.toml --env production --remote` shows bookmarks; `npx wrangler d1 time-travel restore wiastro-production -c worker/wrangler.toml --env production --remote --bookmark <BOOKMARK>` restores. Restoring loses data written after the bookmark, so use it only for a real data fault. |
| Frontend + API together | Roll back Pages first (users get the old app at once), then the Worker. |

Never roll the frontend back to the browser-only build while the Worker is still the
only place that holds new progress: users who made an account after the launch would see
an empty local app until the frontend is restored.

## Email setup with Resend (production)

The API sends verification and password reset emails through Resend
(`https://api.resend.com/emails`).

**Status 24 December 2026: configured and verified.** `RESEND_API_KEY` is set on the
production Worker (`wiastro-api-prod`), `/api/health` returns `"emailConfigured": true`, and a
real test mailbox received both emails from `WIASTRO <support@wiastro.com>`. The verification
link set `email_verified = 1`; the reset link changed the password (old password 401, new
password 200). The test account was deleted.

If `RESEND_API_KEY` is removed or missing on the production Worker, the app degrades safely:

- The app does **not** show the "Verify your email" banner or the reset form.
- `POST /api/auth/forgot-password` and `POST /api/auth/resend-verification` reply `503`
  ("Email sending is not switched on yet").
- Login, registration, progress sync, account settings, export and delete work normally.

Steps for the owner:

1. Create or sign in at <https://resend.com>.
2. Open **Domains** → **Add Domain** → enter `wiastro.com`. Resend shows DNS records
   (DKIM TXT and the sending MX/SPF records). Check the `wiastro.com` DNS zone in the
   Cloudflare account that owns the domain. Add any record that is missing. Wait until
   Resend shows the domain as **Verified**. Do not change other DNS records.
3. Open **API Keys** → **Create API Key**. Name it `wiastro-production`. Pick permission
   **Sending access** and limit it to the `wiastro.com` domain. Copy the key (`re_…`);
   Resend shows it once.
4. Save the key in **Freebuff → Settings → Project settings → Secrets** as
   `RESEND_API_KEY`. Do not paste it into chat or into a file in the repo.
5. The sender address is already set in `worker/wrangler.toml`:
   `EMAIL_FROM = "WIASTRO <support@wiastro.com>"`. It must be on the verified domain.
   Change it there if you want a different sender name or mailbox.
6. Apply the key to the production Worker from this workspace (the value is read from the
   secret and never printed):

   ```sh
   printf '%s' "$RESEND_API_KEY" | npx wrangler secret put RESEND_API_KEY -c worker/wrangler.toml --env production
   # Optional: also on the dev Worker (wrangler secret put RESEND_API_KEY -c worker/wrangler.toml)
   ```

   A new secret takes effect on the next request. Check
   `curl -s https://wiastro-api-prod.chasetomseth.workers.dev/api/health` shows
   `"emailConfigured": true`.
7. Test with a real mailbox you control:
   - Register a new account. The "Verify your email" banner appears and an email arrives
     from `support@wiastro.com`. Open the link: the page says your email is verified and
     `users.email_verified` becomes `1`.
   - Use "Forgotten your password?" with that address. The reset email arrives, the link
     opens `/reset-password`, and the new password works. The old password stops working.
   - Resend dashboard → **Emails** shows both messages as delivered. Non-delivery is
     reported in Worker logs as `email: "resend-failed"`.

If Resend rejects a message, the API returns an error (never a false "sent" message).
Registration still succeeds; use "Send link" in Account to try again.

## Verify a deployment

```sh
curl -s https://wiastro-api-prod.chasetomseth.workers.dev/api/health
curl -sI https://app.wiastro.com | head -5
```

- `/api/health` must return `{"ok":true,"env":"production",...}`.
- The app page must return `200` and load `index.html` with the current script hash.
- Sign in on <https://app.wiastro.com>, complete one drill, reload, and confirm the same
  progress is still shown. Then delete the test account from Account → Delete account.

## Making an administrator

There are no built-in accounts. The first user registers normally, then the owner
promotes that account with SQL:

```sh
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "UPDATE users SET role = 'admin' WHERE email = 'you@example.com'"
```

Use `wiastro-dev` (no `--env`) for the dev database. Admins can list users and set
`role` / `plan` through `GET /api/admin/users` and `PATCH /api/admin/users/:id`.

## API routes

All under `/api`. JSON in and out. A session is an HttpOnly cookie, or
`Authorization: Bearer <token>` for a frontend on another site.

| Method | Path | Use |
|---|---|---|
| GET | `/health` | database check and `emailConfigured` |
| POST | `/auth/register` | create an account, start a session, send a verification email |
| POST | `/auth/login` | start a session |
| POST | `/auth/logout` | end the session |
| GET | `/auth/me` | current account or `{ user: null }`, plus `emailConfigured` |
| POST | `/auth/verify-email` | confirm an address with the emailed token |
| POST | `/auth/resend-verification` | send a new verification link (signed in) |
| POST | `/auth/forgot-password` | send a reset link; same reply for unknown emails |
| POST | `/auth/reset-password` | set a new password; signs out all sessions |
| PATCH | `/account` | change the display name |
| POST | `/account/password` | change the password; signs out other sessions |
| DELETE | `/account` | delete the account and all its data (password required) |
| GET | `/account/export` | download a JSON file of the account and progress |
| GET | `/data` | read progress with its version |
| PUT | `/data` | save progress; `409` with the server copy if the version is old |
| POST | `/data/import-local` | move old browser progress in, once, when the account is empty |
| GET | `/admin/users` | list accounts (admin) |
| PATCH | `/admin/users/:id` | set role or plan (admin) |

## Database structure

Migration: `worker/migrations/0001_init.sql`.

| Table | Columns | Notes |
|---|---|---|
| `users` | id, email (unique), name, password_hash, role (`user`/`admin`), plan (`free`/`premium`), email_verified, created_at, updated_at | Password is PBKDF2-SHA256, 100,000 iterations, 16-byte salt (the Workers maximum) |
| `sessions` | token_hash (PK), user_id, created_at, expires_at, user_agent | Token is random, only its SHA-256 hash is stored; 30-day expiry |
| `email_tokens` | token_hash (PK), user_id, kind (`verify`/`reset`), created_at, expires_at, used_at | Verify link 24 h, reset link 30 min, single use |
| `user_data` | user_id (PK), data (JSON text), version, updated_at | One progress document per user; 1.5 MB limit |
| `rate_limits` | key (PK), count, reset_at | Per-address limits on register, login, reset and verify |

## How progress sync avoids data loss

Every save carries the version this browser last saw. The API accepts the save only if
that version is still current (compare-and-set in SQL). The other request gets `409`
with the server copy. The app then merges the two copies and saves the merge on the new
version:

- Sessions, assessment runs, flashcard reviews, trophies, lessons, articles, custom decks
  and coach messages are joined. Nothing from either copy is dropped.
- Game best score and level take the higher value; counts add the changes from both
  sides.
- Settings and profile fields use a three-way pick: a field this browser changed wins over
  the remote copy, otherwise the remote copy is kept.

If the network fails, the tab keeps the changes and shows an error; it retries on the
next save or when the tab is hidden.

## Moving progress from the old browser-only copy

On sign-in, if the cloud account has no progress and the browser holds old progress for
that email (`localStorage` key `wiastro_data_v1:<email>`), the app uploads it once
(`POST /api/data/import-local`). Existing old *passwords* cannot move because the old
copy did not store them securely; those players register again with the same email and
their progress follows.

## Phase 4 deployment record (24 December 2026)

- **Source commit:** `b046193` (Phase 4 code, tests and docs). GitHub Actions run `51675703331` completed **success** (unit, API and E2E test gate, Pages build, mirror deploy) before production deploy.
- **Production Worker `wiastro-api-prod`:** new version `1a6cb61d-f439-4f11-9a19-d5f7a9714162` (commit `b046193`). Includes account-deletion Stripe cancellation and all Phase 3 billing/ops/insight routes. No new D1 migration was needed in Phase 4; `0002_billing.sql` and `0003_ops_reminders.sql` remain applied. **Rollback target:** `7b471746-f8f2-46f6-b7c5-487cef42181c` (Phase 3 code plus `REMINDER_SIGNING_KEY`; the Phase 4 Worker change is additive API behaviour and needs no schema rollback).
- **Dev Worker `wiastro-api`:** new version `4bae31e8-0f45-4350-ab58-6b8f2fb91ba2` (commit `b046193`). **Rollback target:** `599e5b10-d944-4424-b2fb-287b9a52b770` (Phase 3).
- **Production Pages:** deployment `2d065e42-d3d1-45e9-810c-0cfb7d30aba4`, source `b046193`, live at `https://app.wiastro.com` (bundle `assets/index-kOugXDH8.js`, CSS `assets/index-JL2HigR1.css`). **Rollback target:** `cb0b78db-20c1-4598-a671-6169a5e8cd21` (Phase 3, commit `a203c78`).
- **Preview Pages:** not redeployed in Phase 4; the Phase 3 preview `de6eacd9-0ecc-4bb0-9074-e491de0185a4` remains. Add a preview deploy before sharing with testers outside production.
- **Live checks after deploy:**
  - `GET https://wiastro-api-prod.chasetomseth.workers.dev/api/health` → `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
  - `GET /api/billing/config` → `configured:false`, `paymentsEnabled:false`, `mode:"off"`, display prices `$7.99/month` and `$59/year`.
  - `DELETE /api/account` without a token → 401; `GET https://app.wiastro.com/privacy` and `/subscription-policy` → 200.
  - Live bundle contains the Phase 4 strings: "Training calendar", "Why this set", "Skip remaining questions", "Recommended next sessions", "still mode", "cancels it at Stripe" and the personalization fields. No live browser session was run against the production account for the new UI in Phase 4; browser coverage was local Playwright (56 passed, 2 skipped).
- **Live payments remain disabled.** No `PAYMENTS_ENABLED` or Stripe keys were added.

## Phase 5 deployment record (24 December 2026)

- **Source commit:** `1b8efca` (bug fixes, out-of-order billing guard, reading content, beta and Stripe plans, checklist). GitHub Actions run `51680544376` completed **success** (unit, API and E2E gate, Pages build, mirror deploy) before production deploy.
- **D1 migration:** `0004_billing_event_order.sql` applied to `wiastro-production` and `wiastro-dev` (adds `event_created`, `subject_id` and an index to `stripe_events`).
- **Production Worker `wiastro-api-prod`:** version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`. Includes stale webhook ordering guard. **Rollback target:** `1a6cb61d-f439-4f11-9a19-d5f7a9714162`. The migration is additive; rolling back leaves two unused columns.
- **Dev Worker `wiastro-api`:** version `c628f89f-8f7b-44f9-9169-6cd20f5875ba`. **Rollback target:** `4bae31e8-0f45-4350-ab58-6b8f2fb91ba2`.
- **Production Pages:** deployment `edcc6861-63a4-40e0-8978-a47a8beccbdd`, source `1b8efca`, bundle `assets/index-DgHZu9nJ.js`. **Rollback target:** `2d065e42-d3d1-45e9-810c-0cfb7d30aba4` (Phase 4).
- **Live checks:** `/api/health` → `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`; `/privacy` 200; unauthenticated `DELETE /api/account` 401; live bundle contains "Send beta feedback", the original passage text, Reading Comprehension copy and the top-level hold reason. No live browser session was run against production in Phase 5; browser E2E ran locally in the GitHub Actions gate before deploy.
- **Live payments remain disabled.** No Stripe keys or `PAYMENTS_ENABLED` were added.

## Phase 5 Batch 1 deployment record (24 December 2026)

- **Source commit:** `469c9d3` (12-skill assessment battery, tests, docs). GitHub Actions run `51687269103` completed **success** (unit, API and full E2E gate including the two-check assessment test, Pages build, mirror deploy) before production deploy.
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93` (no API or Worker change in this batch). Rollback target unchanged: `1a6cb61d-f439-4f11-9a19-d5f7a9714162`.
- **Production Pages:** deployment `40ea8146-62e5-4b84-bb0f-1a82869d57a6`, source `469c9d3`, bundle `assets/index-Cp3oQQmY.js`. **Rollback target:** `edcc6861-63a4-40e0-8978-a47a8beccbdd` (previous Phase 5 deploy).
- **D1:** no new migration. `skillAssessments` is stored in the existing progress JSON document and merged by id.
- **Live checks:** `/api/health` still shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`; `/app/assessment` returns 200; live bundle contains "12-skill check", the non-clinical disclaimer, "Use weakest two as my focus" and `skill-assessment`. Read-only live browser smoke: landing redirects to login with a password field; `/app/assessment` redirects to login when signed out; no page errors.
- **Not run live:** a signed-in full check against production. The full two-check journey ran in the local browser test against the local Worker, and in the GitHub Actions E2E gate before deploy.

## Phase 5 Batch 2 deployment record (25 December 2026)

- **Source commit:** `71fa377` (content banks, pattern families, math explanations, anti-repetition, tests, docs). GitHub Actions run `51693000503` completed **success** (unit, API and full E2E gate, Pages build, mirror deploy) before production deploy.
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93` (frontend and progress JSON only; no API change). Rollback target unchanged: `1a6cb61d-f439-4f11-9a19-d5f7a9714162`.
- **Production Pages:** deployment `618b7eb7-2f13-4276-929e-37c03b4985ab`, source `71fa377`, bundle `assets/index-ClRfwO8d.js` (759,305 bytes). **Rollback target:** `40ea8146-62e5-4b84-bb0f-1a82869d57a6` (Batch 1).
- **D1:** no new migration. Anti-repetition history is stored in the existing progress JSON document under `antiRepetition` and merged per bank on sync.
- **Live checks:** after about one minute of Pages custom-domain propagation, `https://app.wiastro.com/` served `assets/index-ClRfwO8d.js`. The live bundle contains `antiRepetition`, the new passage "The bakery queue", the math explanation path and `enginenote`. `/api/health` still shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. Read-only live browser smoke: landing redirects to login with a password field; `/app/assessment` redirects to login when signed out; no page errors.
- **Not run live:** a signed-in session against production. Anti-repetition persistence, reload and second session ran in `e2e/antiRepeat.spec.js` against the local Worker and in the GitHub Actions E2E gate; changed-engine browser tests passed locally.
- **Status:** Batch 2 is a tested checkpoint, not complete against the 100–300-items-per-applicable-exercise target. Details in `docs/CONTENT_AND_ANTI_REPETITION.md`.

## Phase 5 Batch 2 completion deployment record (25 December 2026)

- **Source commit:** `47eed42` (reconciled inventory; logic audit and fixes; 502 original bank items; procedural anti-repetition in 9 engines; batched recent-item cloud saves; quality tests and docs). GitHub Actions run `51699021336` completed **success** (unit, API, full Playwright gate, Pages build and mirror).
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93` (frontend and progress JSON only; no API change). Rollback target unchanged: `1a6cb61d-f439-4f11-9a19-d5f7a9714162`.
- **Production Pages:** deployment `87f89196-bc59-4757-8074-7f2146fbd117`, source `47eed42`, bundle `assets/index-CCVCwITe.js` (864,956 bytes). **Rollback target:** `618b7eb7-2f13-4276-929e-37c03b4985ab` (earlier Batch 2 checkpoint).
- **D1:** no new migration. Anti-repetition history and procedural round keys use the existing progress JSON document under `antiRepetition`.
- **Live checks:** `https://app.wiastro.com/` served `assets/index-CCVCwITe.js`. The live bundle contains the new logic item text (logic-100), the new reading passage "The two queues at the clinic", `antiRepetition` and the `proc:` procedural bank prefix. `/api/health` shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. Read-only live browser smoke: `/` and `/app/assessment` redirect to login when signed out; password field present; no page errors.
- **Not run live:** signed-in production session. Batched saves, reload persistence and changed procedural engines ran in local and GitHub Actions browser tests against the local Worker.
- **Status:** Batch 2 content, logic audit, anti-repetition and validation complete. Attached landing-page HTML and Batch 3 visual redesign are not started. Readiness 92%.

## Phase 5 Batch 3 landing-page deployment record (25 December 2026)

- **Source commit:** `4efecca` (public landing page at `/`; register query support; landing tests, docs and before/after screenshots). GitHub Actions run `51703656421` completed **success** (web, API, full Playwright gate, Pages build and mirror).
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`. Rollback target unchanged: `1a6cb61d-f439-4f11-9a19-d5f7a9714162`.
- **Production Pages:** deployment `cdc80df0-13a9-4e60-b506-04565f188d2e`, source `4efecca`, bundle `assets/index-DrrFwAYH.js` (892,581 bytes). **Rollback target:** `87f89196-bc59-4757-8074-7f2146fbd117`.
- **D1:** no new migration.
- **Live checks (signed out):** `https://app.wiastro.com/` stays on `/` (no redirect to login) and renders the public homepage. H1: "Build a daily brain habit in 10 minutes, without paying a dime." Header has "Log in" and register CTA points to `/login?mode=register`. `/privacy` loads the Privacy Policy. `/login?mode=register` shows "Create your account". No page errors. `/api/health` still shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- **Bundle checks:** live bundle contains the headline, "Start Free Game", "How WiAstro works", the brain-training disclaimer and the register mode link.
- **Not run live:** signed-in production flow. Signed-in landing link and interactive preview ran in local and CI browser tests.
- **Status:** landing page implemented and live. Authenticated-app visual redesign and gameplay polish are still open; Batch 3 is not complete.


## Phase 5 Batch 3 app redesign deployment record (25 December 2026)

- **Source commit:** `228f238` (premium app theme, icon set, auth redesign, dashboard hero, game countdown/results polish, docs and screenshot set; first commit `9a33ae0`). The follow-up fix `228f238` restarts the 5-second recent-item save debounce per item so each drill's keys batch into one cloud save; it was needed because the full E2E gate failed the `dataSaves <= 4` anti-repetition assertion with 5 saves when a drill crossed the timer boundary. Local anti-repeat test passed after the fix.
- **CI:** run `51712200879` completed **success** for `228f238` (unit 185, API 71, full desktop + mobile Playwright suite, Pages build and mirror). Earlier attempts on `9a33ae0` failed only that anti-repetition save-count assertion (68 passed, 1 failed).
- **Production Pages:** deployment `ae8f30de-8145-4711-8f22-ec70451ecd39`, source `228f238`, bundle `assets/index-DISXHuuY.js`, CSS `assets/index-CzG7jKAD.css`. **Rollback target:** `cdc80df0-13a9-4e60-b506-04565f188d2e` (landing page deploy).
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`; rollback unchanged `1a6cb61d-f439-4f11-9a19-d5f7a9714162`. No API or schema changes. **D1:** no new migration.
- **Live checks (signed out, Playwright + curl):** `https://app.wiastro.com/` stays on `/` and shows the landing H1 "Build a daily brain habit in 10 minutes, without paying a dime."; `/login` shows the new H1 "Train sharper. Every day." with email field and Log in button; `/login?mode=register` shows "Create your account"; `/app` redirects to `/login`; no page errors. Screenshot `screenshots/after/live-login.png`. Live bundle `assets/index-DISXHuuY.js` contains "Train sharper", "Start training", "GET READY", `dash-hero` and `premium-auth`. `/api/health` shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- **Not run live:** signed-in production flow. Login/register, onboarding, game and profile journeys ran in local browser checks and the full GitHub Actions E2E gate against the local Worker with production-equivalent code.
- **Status:** Batch 3 visual redesign implemented and deployed as a checkpoint. Not declared complete: secondary screens and all 16 engine boards still need a screen-by-screen visual pass, and manual device/accessibility testing remains. Readiness estimate 95% (development estimate, not verified launch readiness).


## Phase 5 Batch 3 final visual audit and signed-in acceptance (25 December 2026)

- **Source commit:** `7eb995d` (per-engine board styles, 4-step onboarding, trophy SVG icons, centred loading state, full-width 404 action, mobile play focus, audit screenshots and contact sheets; docs/evidence follow-up commit).
- **CI:** run `51719567167` completed **success** for `7eb995d` (unit 185, API 71, full desktop + mobile Playwright suite, build, Pages mirror).
- **Production Pages:** deployment `79a49055-523f-4b28-8349-2dedfc8b186b`, source `7eb995d`, live bundle `assets/index-SCDr4PmQ.js`, CSS `assets/index-CPYcUMWy.css`. **Rollback target:** `ae8f30de-8145-4711-8f22-ec70451ecd39` (previous Batch 3 checkpoint).
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`; rollback unchanged `1a6cb61d-f439-4f11-9a19-d5f7a9714162`. No API or schema changes. **D1:** no new migration.
- **Live signed-in acceptance (throwaway production account `acceptance.1798171214207@example.com`, now deleted):** Playwright on `https://app.wiastro.com` verified:
  - registration through `/login?mode=register` to `/welcome`;
  - all four onboarding steps with goal "Improve memory", five self-assessment answers and starting level, ending on `/app`;
  - dashboard hero and today's plan (Start training, streak card);
  - fit-test intro and entry into the first game ("Flow Shift", Step 2 of 6);
  - 12-skill assessment intro, start at question 1 of 12, and exit;
  - a full Visual Search drill (12/12 correct, score 300) to the session result;
  - cloud save confirmed by `/api/account/export`: `setup.done` true, focus `working-memory`, one saved session `visual-search`;
  - Progress and Analytics screenshots, page reload, logout through Account, login again, and dashboard restore;
  - production cleanup with `DELETE /api/account`: HTTP 200, and the used session then returned HTTP 401.
  - Screenshots: `screenshots/after/live-*.png` (register/onboarding, onboarding goals and start level, dashboard, baseline entry, game result, progress, analytics, login, returning dashboard, login-again dashboard).
- **Not run live:** the full ~10-minute baseline fit-test battery and the full 12-skill assessment were not completed on production; production checks covered their intro, first active step and exit paths. Their gameplay/saving paths are covered by local and CI browser tests. No production data remains from the acceptance account.
- **Payments:** `/api/health` still reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. Payments stayed disabled.
- **Remaining limits:** visual review used Chromium screenshots at desktop and mobile widths, not physical devices, Safari or Firefox. Manual screen-reader/keyboard device testing, legal review, real Stripe test-mode validation and human editorial review remain open.
- **Status:** Batch 3 final visual and functional acceptance review is complete for the scope above. No readiness percentage is assigned.


## Phase 6 production readiness validation and bundle split (25 December 2026)

- **Production acceptance:** a throwaway account (`acceptance.full.1798216047083@example.com`) completed the full baseline fit test (3 games, saved scores 17% flexibility, 8% number skills, 89% working memory), the full 12-skill short assessment (12 drills, overall 39%, 62/158 correct, 182 ms median; saved 1 assessment and 12 skill sessions), focus/recommendation updates, Visual Search training sessions, a second-context restore check and UI account deletion. Cleanup returned login 401 and old-session 401. Full details and limits are in `docs/PHASE6_LAUNCH_READINESS.md`. No test account remains.
- **Content fix:** `signals-clock` reading item was rewritten; content tests pass.
- **Performance changes:** `src/App.jsx` lazy-loads `src/AppShell.jsx`; public reset/verify routes are lazy; `src/Loading.jsx` is shared; `src/games.jsx` engines and shared helpers are manual chunks. `src/store.jsx` imports game limits from `src/gameConstants.js` so the public entry does not import or preload the engine chunk.
- **CI:** run `51816144828` succeeded for `6c2ef26` (first Phase 6 commit); final run `51818118339` succeeded for `0cfce96` (unit 185, API 71, full desktop + mobile Playwright suite, build, Pages mirror).
- **Production Pages (final):** deployment `8e02d2f9-d749-4309-9a27-7e1af6ca3dd9`, source `0cfce96`. Live assets: entry `assets/index-BTZtpdm1.js` (222.24 kB), `vendor-CREt2ROA.js`, `shared-core-D5oybzN6.js`; lazy assets `AppShell-DHAaCsRa.js`, `game-engines-h_lWoPe4.js`, `extraPages-Rso7Z3TG.js`; CSS `assets/index-CPYcUMWy.css`. **Rollback target:** `79a49055-523f-4b28-8349-2dedfc8b186b`.
- **Production Worker:** unchanged at version `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`; rollback unchanged `1a6cb61d-f439-4f11-9a19-d5f7a9714162`. No API or schema changes.
- **Live check:** `https://app.wiastro.com` HTML preloads only entry, vendor, shared-core and CSS; it does not preload `game-engines`. A final signed-in smoke account loaded the dashboard, assets `AppShell` + `game-engines` + `extraPages` on demand, started Visual Search and loaded a 404 page with no page errors; the account was deleted (HTTP 200). `/api/health` still reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- **Not run live:** full Stripe test-mode validation (no test credentials), real-mailbox password reset (example.com returned 502), spaced-repetition card review, next-day plan regeneration, physical cross-browser/device and manual screen-reader passes. See `docs/PHASE6_LAUNCH_READINESS.md` and `docs/PHASE6_OPERATIONS_REVIEW.md`.
- **Status:** Phase 6 validation and deployment complete for the scope recorded, with the open items listed above. Payments remain disabled. No readiness percentage is assigned.


## Phase 7 launch hardening deployment record (25 December 2026)

- **Commits and CI:** `09e13b3` (spaced-repetition live check, forgot-password privacy fix, ops cleanup, Phase 7 docs, robots.txt, meta, Firefox runner) passed GitHub Actions run `51831855419` (unit/API/E2E, build, Pages mirror). Follow-up `cb68d388` (landing contrast tokens, single preconnected Google Fonts link in `index.html`) failed CI on a flaky keyboard test: `e2e/accessibility.spec.js` focused the Log in button before the auth check enabled it. The test now waits for the button to be enabled. Final commit `c98b744` passed CI run `51835396456` (unit 185, API 72, full desktop + mobile Playwright, build, Pages mirror).
- **Production Worker:** `wiastro-api-prod` deployed at version `807b017a-6031-4659-87de-1e18912c0291` (source `09e13b3`). Changes: `POST /api/auth/forgot-password` returns the generic 200 reply when Resend delivery fails (failure still logged in `ops_events`); daily scheduled `cleanupOperationalData` deletes expired `rate_limits` and `ops_events` older than 90 days. `npm run db:migrate:prod` → "No migrations to apply". Cron `0 19 * * *`. **Rollback target:** `a3c0b01e-a393-4e5d-b933-8da7f7d57f93` (Phase 6); earlier `1a6cb61d-f439-4f11-9a19-d5f7a9714162`.
- **Production Pages:** final deployment `8bac643b-b3b4-471e-bb76-b22356d1c169` (branch `main`, source `c98b744`). Live assets: entry `assets/index-DpfnDC2O.js`, `vendor-CREt2ROA.js`, `shared-core-D5oybzN6.js`; lazy `AppShell-BVNr_E9P.js`, `game-engines-h_lWoPe4.js`, `extraPages-CACyuwKt.js`; CSS `assets/index-CSGGzcxa.css`. First Phase 7 deploy was `3510c5a1-cb15-4fce-be58-b19ce76b5090` (source `09e13b3`, meta description + robots.txt). **Rollback target:** `3510c5a1-cb15-4fce-be58-b19ce76b5090` (works with the Phase 7 Worker); Phase 6 target `8e02d2f9-d749-4309-9a27-7e1af6ca3dd9`.
- **Frontend changes:** meta description; `robots.txt`; landing muted/cyan/emerald text tokens darkened to pass WCAG AA contrast; Google Fonts loaded once via a combined stylesheet link with preconnect instead of three CSS `@import` chains. No layout, copy, gameplay, or design component was redesigned.
- **Live checks (after final deploy):**
  - Worker health: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
  - `POST /api/auth/forgot-password` for `acceptance.sr-check@example.com` returned HTTP 200 with the generic message (Resend failure logged in ops, no account created).
  - `https://app.wiastro.com/` serves the meta description, preconnect/combined font link, entry `index-DpfnDC2O.js` and CSS `index-CSGGzcxa.css`; `/robots.txt` returns 200.
  - Signed-out `https://app.wiastro.com/app` redirected to `https://app.wiastro.com/login` (heading "Train sharper. Every day.") with no page errors.
  - Homepage loaded in desktop 1440 px and mobile 390 px with no page errors; fresh full-page screenshots at `screenshots/phase7/fresh-homepage-desktop.png` and `fresh-homepage-mobile.png`.
- **Lighthouse (production homepage, Lighthouse 12.6.1, headless Chromium):** mobile performance 90, accessibility 100, best practices 100, SEO 100 (FCP 2.5 s, LCP 3.1 s, TBT 50 ms, CLS 0); desktop performance 99, accessibility 100, best practices 100, SEO 100 (FCP 0.6 s, LCP 0.8 s, TBT 0 ms, CLS 0.041). Details and limits in `docs/PHASE7_FINAL_LAUNCH_HARDENING.md` section 9.
- **Spaced-repetition live acceptance:** throwaway account `acceptance.sr.1798223612499@example.com` completed custom and built-in deck reviews, Again requeue, Hard/Good/Easy intervals, reload persistence and cloud export; deleted through the UI. Production tables then held 0 users, 0 user_data, 0 sessions, 0 email_tokens. Evidence: `docs/phase7-evidence/spaced-repetition-live-result.json`.
- **Status:** Phase 7 fixes are deployed and the live application was verified for the checks above. Payments remain disabled. Remaining blockers (real-mailbox email test, Stripe test-mode validation, external uptime/alerting, off-site backup schedule, physical-device and screen-reader testing, legal and content sign-off) are open and listed in `docs/PHASE7_RELEASE_CANDIDATE.md`. No readiness percentage is assigned.

## Phase 8 final polish and launch-readiness deployment record (25 December 2026)

- **Source commit:** `a2d5a08` (plus a docs-only follow-up commit with final Lighthouse numbers and this record).
- **Frontend changes:** pending progress saves flush with `keepalive` on `pagehide` and on `visibilitychange` when the tab is hidden; one save runs at a time, and logout, delete and export wait for a full flush. 31 thin explanations were expanded and 9 exercise names now match their engines without changing slugs. The owner's legal policies are published on nine public routes (`/terms`, `/privacy`, `/disclaimer`, `/subscription-policy`, `/cookies`, `/childrens-privacy`, `/data-requests`, `/accessibility`, `/contact`). The landing page no longer loads the app store or app CSS; fonts are self-hosted; the logo is WebP with a 64 px favicon. Mobile stat cards, the verification banner and result copy were polished. No gameplay rules changed.
- **Production Pages:** deployment `1ff63a18-5b36-49c8-b888-86cd29deb347`, branch `main`, source `a2d5a08`. Live assets: entry `assets/index-BoysnSUD.js`, CSS `assets/index-BqSR9Xje.css`, lazy `AppRoutes-2JwJhCoh.js`, `game-engines-zoXM2Fb0.js`, `AppShell-COxGtFDm.js`. **Rollback target:** `65bafb5c-6de3-4148-be15-4ba1b1732edd` (Phase 8 checkpoint) or Phase 7 `8bac643b-b3b4-471e-bb76-b22356d1c169`.
- **Production Worker:** unchanged at version `807b017a-6031-4659-87de-1e18912c0291`; rollback unchanged `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`. No Worker code change. **D1:** no new migration; production user count 0 after all throwaway test accounts were deleted.
- **Local checks:** web unit tests 193 passed; API tests 72 passed; build passed; content audit 502 items / 126 exercises / 16 engines / 0 weak explanations / 0 name flags. Full Playwright run: 68 passed, 7 skipped, 1 failed due to a test timing race in `e2e/antiRepeat.spec.js` (engine auto-advance after 760 ms under 6-worker load). The test now reads the explanation in one atomic page call; isolated rerun passed. Desktop Firefox subset: 20 passed, 2 skipped. See `docs/PHASE8_FINAL_RELEASE_REPORT.md`.
- **Production visual audit:** 16 engines × desktop 1440 px and mobile 390 px × intro/play = 64 screenshots, 0 page errors; contact sheets `screenshots/phase8/contact-sheet-16-engines-desktop.png` and `contact-sheet-16-engines-mobile.png`; evidence `docs/phase8-evidence/engine-screens-{desktop,mobile}.json`.
- **Lighthouse (production homepage on this deployment, Lighthouse 12.6.1, headless Chromium):** mobile performance 93, accessibility 100, best practices 100, SEO 100 (FCP 2.2 s, LCP 2.6 s, TBT 130 ms, CLS 0, Speed Index 2.2 s, 252 KiB); an earlier run on the same build family scored performance 94 with LCP 2.9 s and TBT 10 ms. Desktop performance 100, accessibility 100, best practices 100, SEO 100 (FCP 0.5 s, LCP 0.8 s, TBT 0 ms, CLS 0.006). Reports `e2e-artifacts/lighthouse-{mobile,desktop}-phase8-final.json`; details in `docs/PHASE8_PERFORMANCE.md`.
- **Live checks after deploy:** `/api/health` returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Signed-out `/app` redirected to `/login`. Homepage loaded at 390 px with no page errors; Inter and Fraunces loaded; images came from `logo.webp` and `favicon.png` was used. All nine legal routes returned HTTP 200; `/terms` rendered the Terms heading with Fitness Boise, the Garden City address and the 18+ wording.
- **Not verified in Phase 8:** Stripe test-mode validation (no `STRIPE_*` secrets, prices or webhook secret); real-mailbox email acceptance (no authorized mailbox; Resend test key only sent to Resend's test address); external uptime/error alerting and scheduled off-site D1 export (owner accounts missing); WebKit/Safari, Edge, physical iOS/Android devices and manual screen-reader testing; legal review and professional content review. Payments stayed disabled and no public launch-readiness claim is made.


## Phase 9 social features, age confirmation and launch acceptance deployment record (26 December 2026)

- **Source commit:** `8a052fd` (Phase 9 feature, tests, content fixes, docs and screenshots). Documentation/report follow-up is the next commit on `main`.
- **D1 migration:** `0005_phase9.sql` applied to `wiastro-dev` (local) and `wiastro-production` (remote) on 26 December 2026. Additive only: 11 `users` columns and 11 new tables for profiles, posts, comments, reactions, follows, blocks, reports, moderation actions, ranked sessions, leaderboard snapshots and badges. Pre-migration production counts: 0 users, 0 user_data. **Pre-migration Time Travel bookmark:** `0000002a-00000000-0000514d-2773a2cd86ff950240582fc16053d6d5`.
- **Production Worker:** deployed version `81f4725a-27fb-4e74-812e-2c59c9f54350`. **Rollback target:** `807b017a-6031-4659-87de-1e18912c0291` (Phase 7/8 Worker). `/api/health` live: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- **Production Pages:** deployment `69a1a170-283d-4660-a078-4c29fd3ebd94`, branch `main`, source `8a052fd`. Live assets: entry `assets/index-dv3p_ZjM.js`, `assets/AppShell-CB6Bb14H.js`, `assets/AppRoutes-Dq2QcfIN.js`, `assets/AppShell-Cal4vo2x.css` (all returned 200). **Rollback target:** `1ff63a18-5b36-49c8-b888-86cd29deb347` (Phase 8 final).
- **Live checks (production acceptance, `scripts/phase9-production-acceptance.mjs`):** 62 checks passed. Three isolated test accounts were created and deleted via `DELETE /api/account`; login returned 401 and sessions were invalid after deletion. Verified: health/payments off; homepage and all nine policy routes plus `/data-requests` return 200; registration rejects missing acceptance (400) and under-18 confirmation (403); acceptance stored as self-attestation with versions/timestamps; cloud sync and ranked sessions; share options and server-built training card; text/followers-only posts; reactions/comments/follows/following feed/report; block and unblock; public profile/feed/leaderboard email privacy and anonymous display; personal rank/percentile; export includes consent records and no password hash; signed-out `/app` redirect to `/login`; live registration checkboxes; signed-in desktop community/leaderboards and mobile community rendered with no console errors and no horizontal overflow; existing-account age gate redirect, API block and confirmation flow passed. Live screenshots: `screenshots/phase9/production-community-desktop.png`, `production-community-mobile.png`, `production-age-confirmation-desktop.png`.
- **Production cleanup verification:** production D1 counts after acceptance were 0 for users, user_data, profiles, posts, comments, reactions, follows, blocks, reports, moderation_actions, ranked_sessions, leaderboard_snapshots and leaderboard_badges. No fake community activity or leaderboard data remains. Payments stayed disabled and no public launch was performed.
- **Automated checks:** `npm run test:api` 80 passed (4 files); `npm run test:web -- --run` 193 passed (18 files); full Playwright `node e2e/run.mjs --workers=4` 78 passed, 12 skipped, 0 failed (90 tests, 8.2 min, desktop + mobile Chromium); Firefox subset (`landing`, `accounts`, `layout`, `accessibility`, `phase3`, `phase9`) 27 passed, 2 skipped, 0 failed; content audit 502 items/126 exercises/16 engines/12 skills with 0 failures and 9,160 generated questions checked; production build succeeded and live assets match.
- **Screenshots:** local acceptance captures in `screenshots/phase9/` cover community, compose/share card, leaderboards, public profile, community settings, guidelines, account, moderation, registration checkboxes and age confirmation at desktop and mobile widths. Full list and report: `docs/PHASE9_FINAL_LAUNCH_REPORT.md`.
- **Not verified in Phase 9:** Stripe test-mode validation (no `STRIPE_*` test credentials/prices/webhook secret); real-mailbox email delivery (no authorized mailbox); external uptime monitor/error alerts/scheduled off-site backup (owner accounts missing); independent age verification provider (not chosen; self-attestation only); legal review and policy wording approvals; professional content review; production admin/moderation staffing; Safari/WebKit, Edge, physical iOS/Android devices and manual screen-reader testing. See `docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md` and `LEGAL_REVIEW.md`.
- **Status:** Phase 9 implemented, deployed and verified for the scope above. No readiness percentage is assigned; WIASTRO is not declared ready for public launch and live payments remain off.


## Homepage redesign deployment record (26 December 2026)

- **Source commit:** `26c9bc7cfb34cffb0c13118d517cbb85e2927000` (`Redesign public homepage and verify its claims and flows`). Docs-only follow-up adds this record, `docs/HOMEPAGE_REVIEW_2026-12-26.md` and the two live hero screenshots. GitHub Actions CI run `51894056412` succeeded on `26c9bc7` (unit/API/E2E, build, GitHub Pages mirror).
- **Frontend changes:** React homepage (`src/LandingPage.jsx` + `src/landing.css`) with real auth links, consistent primary CTA **Try WiAstro for Free**, labelled example/preview data, honest free/Premium and Coach copy, guest Pattern Recall preview, and four generated WebP images (49/27/47/54 KB). Removed the multi-megabyte JPG originals, fixed the forced image height bug, removed remaining cognitive claims (including the footer tagline), added `scripts/homepage-screenshots.mjs` and expanded `e2e/landing.spec.js` (wrong tap, axe/keyboard/reduced motion, 320–1920 px overflow).
- **Production Pages:** deployment `b8e5c83b-97b5-4905-a2f8-b554304f3754`, branch `main`, source `26c9bc7`, live at `https://app.wiastro.com` (preview `https://b8e5c83b.wiastro-mind-trainer.pages.dev`). Live entry `assets/index-C-oj4vHC.js`, CSS `assets/index-34cPb6gA.css`, lazy `AppRoutes-UlEJb9xl.js`, `AppShell-B-aAOvAa.js`, `extraPages-_Ti__AGn.js`, shared `vendor-D8LhE3bR.js`, preload `/assets/hero-woman.webp`. **Rollback target:** `69a1a170-283d-4660-a078-4c29fd3ebd94` (Phase 9) or `1ff63a18-5b36-49c8-b888-86cd29deb347` (Phase 8). Roll back in the Cloudflare dashboard (Workers & Pages → `wiastro-mind-trainer` → Deployments → Rollback) or via Wrangler deployment listing and dashboard rollback.
- **Production Worker / D1:** unchanged. Worker `81f4725a-27fb-4e74-812e-2c59c9f54350`; rollback target `807b017a-6031-4659-87de-1e18912c0291`. No migration and no production data change; live checks created no account.
- **Local checks:** `npm test` API 80 + web 193 passed; content audit 0 errors/warnings (126 exercises, 16 engines, 12 skills); build passed; full Playwright `node e2e/run.mjs --workers=4` 84 passed, 12 skipped, 0 failed (7.7 min); landing spec rerun 16 passed, 2 skipped after the final footer/320 px edit.
- **Lighthouse local build:** mobile performance 96, accessibility 100, best practices 100, SEO 100 (FCP 1.5 s, LCP 2.6 s, TBT 0 ms, CLS 0, 284 KiB); desktop performance 100, all other categories 100 (FCP 0.4 s, LCP 0.6 s, TBT 0 ms, CLS 0, 284 KiB).
- **Lighthouse live (production):** mobile run 1 performance 86, accessibility 100, best practices 100, SEO 100 (FCP 1.8 s, LCP 2.4 s, TBT 450 ms, CLS 0, 298 KiB); mobile run 2 performance 92, others 100 (FCP 1.9 s, LCP 3.1 s, TBT 100 ms, CLS 0, 298 KiB); desktop performance 99, others 100 (FCP 0.5 s, LCP 0.8 s, TBT 0 ms, CLS 0, 298 KiB). Raw reports are ignored under `e2e-artifacts/`; numbers and method are in `docs/HOMEPAGE_REVIEW_2026-12-26.md`.
- **Live verification:** live Playwright against `https://app.wiastro.com` at 1440×900 and 390×844, 43 checks per viewport, 0 console errors and 0 page errors: title/H1, all visible primary links say **Try WiAstro for Free** and point to `/login?mode=register`, section headings, four WebP images decoded, no horizontal overflow, sticky mobile CTA shown/hidden correctly, hero game link + free round + preview score + prompt links/close/Escape + post-gate sign-in button, `/login?mode=register` and `/login` forms, signed-out `/app` redirect to `/login`, and all nine legal routes plus coach contact route return 200 with a heading. `/api/health` returned `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- **Evidence:** `screenshots/homepage/` (desktop/mobile hero, full page, how it works, guest game, registration prompt, dashboard preview, adaptive explorer, pricing, final CTA, desktop/mobile contact sheets, plus `production-homepage-desktop-hero.png` and `production-homepage-mobile-hero.png`).
- **Remaining:** Phase 9 external acceptance items stay open (Stripe test-mode validation, real-mailbox email test, external uptime/alerting/off-site backup, independent age verification, legal/professional review, physical-device/Safari/Edge/manual screen-reader testing). Paid Premium checkout and Coach sales remain closed. WIASTRO is not declared launch-ready; live payments stay off. Full detail: `docs/HOMEPAGE_REVIEW_2026-12-26.md`.


## Phase 10 production-readiness deployment record (26 December 2026)

- **Source commit:** `e95104f1c94b670347985400315445568049b2f2` (refund webhook handling, export reactions/following, legal wording and `2026-12-26` versions, optional daily ops error digest, docs, tests, cross-device script). Documentation, evidence and refreshed production screenshots are the next commit on `main`.
- **CI:** run `51958368465` for `e95104f` completed **success** (unit and API tests, build, full Playwright E2E, GitHub Pages build).
- **D1:** `No migrations to apply`. No production customer data was changed.
- **Production Worker:** deployed version `7bc09efc-8527-4467-95fa-f0950433285f`. **Rollback target:** `81f4725a-27fb-4e74-812e-2c59c9f54350` (Phase 9) or `807b017a-6031-4659-87de-1e18912c0291` (Phase 7/8). `/api/health` live: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- **Production Pages:** deployment `e4480d98-c4de-4f19-a809-b7cd133cb920`, branch `main`, source `e95104f`. Live assets: entry `assets/index-BLDGx8JQ.js`, `assets/index-34cPb6gA.css`, `assets/AppRoutes-CYV54Twx.js` (all 200). **Rollback target:** `b8e5c83b-97b5-4905-a2f8-b554304f3754` (homepage redesign) or `69a1a170-283d-4660-a078-4c29fd3ebd94` (Phase 9).
- **Live checks:** homepage verification 43 desktop + 43 mobile checks passed with 0 console/page errors; cross-device matrix Chromium 7/7 + Firefox 7/7 (14/14); production acceptance 62 checks passed; live customer journey passed (homepage CTA → registration → setup → Visual Search drill saved → export with `2026-12-26` consent versions and reactions/following arrays → progress page → account delete 200 → `/login` redirect). Live legal bundle contains `December 26, 2026`, `Leaderboards are opt-in` and `registered WiAstro members`. One first-pass Firefox font-download console error on `/privacy` at 320 px was transient; the font file returned HTTP 200 and the repeat pass was clean.
- **Production cleanup verification:** counts after all checks were 0 for users, user_data, sessions, email_tokens, profiles, posts, comments, reactions, follows, blocks, reports, ranked_sessions, stripe_events and billing_events. Refreshed live screenshots: `screenshots/homepage/production-homepage-{desktop,mobile}-hero.png`, `screenshots/phase9/production-{age-confirmation-desktop,community-desktop,community-mobile}.png`. Payments stayed disabled and no public launch was performed. Full report: `LAUNCH_READINESS.md`.

## How-it-works figures and 10 free rounds homepage deployment record (26 December 2026)

- **Source commit:** `92e5906` (`Use the four-figure steps row and let guests play 10 free rounds`). Documentation, screenshots and evidence follow in the next commit on `main`.
- **Frontend changes (homepage only):** new four-figure figures-row image `public/assets/how-it-works-comic.webp` (1200×428, purple arrows between the figures); the existing four step headings and descriptions are unchanged. Below 900 px, where the step grid becomes two columns, the row is hidden and each step shows its own cropped figure (`how-step-1..4.webp`) above its heading, so every figure stays paired with its step. Guests now get 10 free rounds before a one-time, dismissible sign-up prompt and can keep playing after they close it. No other homepage sections, app screens and no API/Worker behaviour changed.
- **CI:** run `51976986209` for `92e5906` completed **success** (unit and API tests, build, full Playwright E2E, GitHub Pages build and mirror).
- **D1 / Production Worker:** unchanged. Worker `7bc09efc-8527-4467-95fa-f0950433285f`; rollback target `81f4725a-27fb-4e74-812e-2c59c9f54350`. No migration and no production data change.
- **Production Pages:** deployment `de07cb2d-8960-4dc8-a7bd-a01255ab6256`, branch `main`, source `92e5906`, live at `https://app.wiastro.com` (preview `https://de07cb2d.wiastro-mind-trainer.pages.dev`). Live assets: entry `assets/index-CDYKfT-N.js`, CSS `assets/index-B6hTQ-rn.css`, images `assets/how-it-works-comic.webp` and `assets/how-step-{1,2,3,4}.webp`. **Rollback target:** `e4480d98-c4de-4f19-a809-b7cd133cb920` (Phase 10).
- **Local checks:** `npm run test:web` 193 passed (18 files); production build passed; landing spec desktop 10 passed; landing spec mobile 7 passed, 3 skipped by design.
- **Live checks (`https://app.wiastro.com`):** homepage verification passed 60 desktop + 69 mobile checks with 0 console/page errors (10-round guest loop with no prompt before round 10, prompt at round 10, Escape dismiss, Play Again after dismiss, CTA/register/login/legal routes, image checks). How-it-works viewport checks on production: 320 px 24/24, 390 px 24/24, 768 px 24/24, 1440 px 11/11 — figures row loaded at 1200×428 with no stretch or crop at 1440, each of the four figures loaded above and centred over its own step heading at 320/390/768, no horizontal overflow. Screenshots: `screenshots/homepage/production-homepage-how-{320,390,768,1440}.png`, `production-homepage-{desktop,mobile}-how.png`, refreshed hero screenshots; raw result `docs/phase10-evidence/how-it-works-viewports.json`.
- **Health:** `/api/health` returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Live payments stayed disabled and no public launch was performed.

## Report visibility hardening and Phase 10 follow-up deployment record (26 December 2026)

- **Source commit:** `332d74f` (`Check visibility before accepting a community report`). Documentation and opt-in test fix follow in the next commit on `main`.
- **Worker change:** `POST /api/community/reports` now checks that the reporter can view the target post (and, for a comment, that the comment and its post are visible to the reporter). Hidden, removed or followers-only content from a member the reporter does not follow returns 404 instead of accepting a report. Own content still returns 400 and duplicate open reports still return 409. No other API behaviour changed.
- **CI:** run `51979004841` for `332d74f` completed **success** (unit and API tests 83, build, full Playwright E2E, GitHub Pages build and mirror).
- **D1:** `No migrations to apply`. No production data change.
- **Production Worker:** deployed version `4c471c1f-51b4-4a29-b4a9-a7b6fda39410`. **Rollback target:** `7bc09efc-8527-4467-95fa-f0950433285f` (Phase 10). `/api/health` live: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- **Live check (throwaway production accounts, deleted):** account A posted a followers-only post and comment. Account B (not following A) got 404 for both report calls; after B followed A, both reports returned 201; A reporting own post returned 400. Both accounts were deleted through `DELETE /api/account` (200 each). Production D1 counts after cleanup: 0 users, profiles, posts, comments, reports, follows, sessions and email tokens.
- **Opt-in full program test fix (test-only, no app change):** `e2e/program-full.spec.js` now uses the free **Memory Foundations** program (as `e2e/README.md` already described) instead of the Premium-gated Word Power program, which made the opt-in test fail at the enroll step for a free test account. Local run: `FULL_PROGRAM=1 node e2e/run.mjs e2e/program-full.spec.js --project=desktop-chromium --workers=1 --trace=off` → **1 passed (15.3 min)**.
- **Payments stayed disabled.** Public launch remains NO-GO until the owner-blocked gates in `LAUNCH_READINESS.md` close.

## Guest game update deployment record (26 December 2026)

- **Source commit:** `30c84fe` (`Let guests keep playing the homepage game and simplify the 10-play prompt`). Follow-up docs commit adds this record and the `LAUNCH_READINESS.md` note.
- **Frontend change only:** removed the guest note under the homepage game ("Play free rounds with no login. We suggest signing up after 10 rounds. Preview scores stay on this device."). Guests now keep playing through levels within one play, like the signed-in preview, instead of ending after level 1; a wrong tap ends a play and Play Again starts a new one with no limit. After 10 completed plays a one-time prompt says "Want to try more games?" with "Sign up here — it's free." A "Sign up — it's free" link opens `/login?mode=register`; "Keep playing" closes the prompt and play continues with no repeat prompt. No API, Worker or D1 change. Payments stayed off.
- **Local checks:** `node e2e/run.mjs e2e/landing.spec.js --project=desktop-chromium --project=mobile-chromium --workers=4 --trace=off` → 15 passed, 3 skipped, 2 failed only on a strict-mode locator in the new test (fixed); focused rerun of the new guest test on both projects → 2 passed (52.5 s). `VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build` passed.
- **CI:** run `51997325881` for `30c84fe` completed **success** (unit and API tests, build, full Playwright E2E, GitHub Pages build and mirror).
- **Production Pages:** deployment `968544fa-6835-4842-ac9b-35714b086f4d`, branch `main`, source `30c84fe`. **Rollback target:** `de07cb2d-8960-4dc8-a7bd-a01255ab6256` (figures row and 10 free rounds).
- **Live verification (`e2e-artifacts/live-homepage-verify.mjs` against `https://app.wiastro.com`):** 62 desktop checks + 71 mobile checks passed, 0 console/page errors. Verified: guest note absent; guest clears level 1, advances to level 2 inside one play, and keeps tapping; Play Again starts play 2-10 with no prompt before play 10; one prompt after play 10 with heading "Want to try more games?", "Sign up here — it's free." text, `/login?mode=register` link and Keep playing button; Keep playing continues to the next play with no repeat prompt; preview best updates; legal routes and signed-out redirect unchanged. `/api/health` still returns `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.

## Phase 11 declined-checkout fix deployment record (27 December 2026)

- **Source commit:** `ef4fa3e` (`Fix declined-checkout retry and account deletion`). Documentation and evidence follow in this commit on `main`.
- **Fix:** free accounts with failed or abandoned Checkout sessions can retry payment or delete the account. Before a retry or deletion, the Worker expires open Checkout Sessions; a retry cancels the stale incomplete subscription before creating one new Checkout Session, so no duplicate subscription or charge is created. Active and past-due grace Premium accounts stay blocked from a second checkout (409). A declined first payment is stored as `subscription_status:incomplete` (not `past_due`); late events for an older subscription are ignored. Account deletion still returns 502 and keeps the account if Stripe cancellation fails for an active or incomplete subscription.
- **Local checks:** `worker/test/stripe.test.js` 32/32 passed; full `npm run test:api` 92/92 passed.
- **CI:** run `52028277442` for `ef4fa3e` completed **success** on attempt 2 (unit, API 92, web 193, Playwright E2E, Pages build and mirror deploy). Attempt 1 failed only in the unrelated `e2e/antiRepeat.spec.js` timing check (second vocabulary session saved 19 of 24 history entries); the rerun passed.
- **D1:** no migration and no schema change; no production customer data was changed.
- **Production Worker:** deployed version `e974e8e8-d2a0-400c-9976-bab191efc3ba`. **Rollback target:** `5ee6f411-aaae-464d-a4cf-4b34db9412a4`.
- **Test-mode rerun:** full 20-row Stripe test matrix passed again on production with test keys only, including declined retry, declined account deletion, abandoned double-checkout cleanup and forced cancel-failure deletion block. New test webhook `we_1Ur4rYCn5wbftOmIE0IN17Nv` replaced `we_1Ur4BaCn5wbftOmIfgCvpd0X` in test mode only (same URL, 7 events, `livemode:false`). Full results: `docs/phase11-evidence/stripe-test-matrix.md`.
- **Cleanup and final health:** all 6 test accounts, test clock, 5 test customers and D1 test rows deleted; Worker test secrets and `PAYMENTS_ENABLED` removed (remaining: `RESEND_API_KEY`, `REMINDER_SIGNING_KEY`); `/api/health` = `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`; `/api/billing/config` = `configured:false`, `paymentsEnabled:false`, `mode:"off"`. Live payments stayed disabled and no live key was used. Gate 1 is complete in test mode only; next step is Gate 2 (real-mailbox email acceptance).

## Phase 11 Gate 5 moderation production record (31 December 2026)

- **Approval:** owner approved the production admin change and live moderation test. No deploy was made. Payments stayed off.
- **Admin designation:** production D1 had 0 accounts. The owner account `wiastromindtrainer@gmail.com` was registered through the production API, then set to `role = 'admin'` with `UPDATE users SET role = 'admin' WHERE email = 'wiastromindtrainer@gmail.com';`. The account uses `age_method = self_attestation` and current production policy version `2026-12-26`. The password is a random value that was not recorded or shared; the owner must verify the email and use Forgot password to set their own password.
- **Admin endpoints:** `GET /api/admin/ops` 200; `GET /api/admin/users` 200 and showed the owner with role `admin`.
- **Live moderation test (4 throwaway plus-address accounts):** 28/28 checks passed. Author post created; 2 reports stayed visible; third report auto-hid the post; admin queue showed 3 open reports; `remove_content` resolved the report; duplicates dismissed; reporter saw `resolved`; post gone from feed and public profile; `restrict_user` set `communitySuspended: true`; restricted post got 403 `community_suspended` with `support@wiastro.com` appeal address; `unrestrict_user` returned 200; action history present. `ops_events` recorded 2 `email` / `moderation` / `sent` notices.
- **Cleanup:** all 4 throwaway accounts deleted through `DELETE /api/account` (200 each). Final D1: 1 user (owner, `admin`, active, age confirmed), 0 profiles, 0 posts, 0 comments, 0 reports, 1 session, 5 retained `moderation_actions` rows with opaque ids only.
- **Final health:** `/api/health` = `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Evidence: `docs/phase11-evidence/gate5-moderation.md`.

## Policy date correction deployment record (1 January 2027)

- **Approval:** the owner approved deploying the policy date correction to production and accepted the deployment. The web front end only was deployed. The production Worker, database, payments and other functionality were not changed.
- **Source commit:** `db97920` (`Correct the policy date on the existing-account confirmation screen`). The commit contains only `src/AuthPages.jsx`; screenshot edits and other local changes stayed out.
- **Change:** the existing-account age confirmation screen now says `(version dated 31 December 2026)` instead of `(version dated 25 December 2026)`. This matches the published policies dated 31 December 2026.
- **Production Pages:** deployment `6ee5a9a5-da92-4cae-a693-594d013d0830`, branch `main`, source `db97920`, live at `https://app.wiastro.com`. Live assets: entry `assets/index-DOpkZQMN.js`, lazy `assets/AppRoutes-BEalB5wa.js`. **Rollback target:** `f01cd537-f49a-41cb-8791-67c05e8126e1` (previous production Pages, source `502931b`). Roll back in the Cloudflare dashboard (Workers & Pages → `wiastro-mind-trainer` → Deployments → Rollback) or via Wrangler deployment listing and dashboard rollback.
- **Live checks (1 January 2027):** `https://app.wiastro.com/assets/AppRoutes-BEalB5wa.js` returned 200 and contains `31 December 2026` once and `25 December 2026` zero times. The existing-account screen was not opened with a real signed-in existing account, because that would write production data. The homepage loaded with heading "Train your brain. Play every day." and the sign-in page loaded with heading "Train sharper. Every day." and email, password and Log in controls; both had 0 console errors. `/api/health` returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}` and `/api/billing/config` returned `mode:"off"`.
- **CI:** push to `main` triggered workflow run `53175220541`; it was still in progress when this record was added.
- **Unchanged:** production Worker version stays `7baecc2c-313a-4658-82ac-b4ceb029f28b`; D1 was not migrated or changed; payments stayed disabled. Gate 8 stays open and invitations remain on hold.
