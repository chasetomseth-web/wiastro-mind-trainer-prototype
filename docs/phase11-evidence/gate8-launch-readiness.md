# Gate 8 — final launch-readiness review

Date: 1 January 2027
Reviewer: Freebuff
Production source: `502931b` (Worker `7baecc2c-313a-4658-82ac-b4ceb029f28b`, Pages `f01cd537-f49a-41cb-8791-67c05e8126e1`)
Payments: **off** (`paymentsMode:"off"`)

**Recommendation: NO-GO for public launch today. CI is green and the app is ready for a controlled invited beta once the owner approves the beta start.** Live payments stay off.

## 1. Scope and limits

- This review used read-only checks on production. No production data, code, settings or payment configuration was changed.
- Live account-creating flows (register, setup, training, progress save, account delete) were not run on production in this review because they write production data and need owner approval. They were run on the local stack against the current code and covered by the automated tests. The last live throwaway journey was on 26 December 2026 (before release `502931b`).
- Manual TalkBack and physical-device tests were skipped by owner decision on 1 January 2027. They are recorded as deferred, not passed.

## 2. Automated tests and deployment workflows

| Check | Result |
|---|---|
| GitHub Actions `Test and deploy to GitHub Pages`, run `53073406489` (`08ccde3`) | **Failure** (fixed by `56d1e49`) at the end-to-end step. API tests 92 passed, web tests 199 passed, frontend build passed, e2e 89 passed, 13 skipped by design, **6 failed**. `Build GitHub Pages site` and `Deploy GitHub Pages mirror` were skipped. |
| GitHub Actions `Test and deploy to GitHub Pages`, run `53073133452` (`502931b`) | **Failure**, same 6 end-to-end failures; mirror jobs skipped. |
| GitHub Actions run `53079804829` for `56d1e49` (pushed 1 January 2027) | **Success.** All three jobs passed: `Unit, API and end-to-end tests` (API 92, web 199, e2e **95 passed, 13 skipped, 0 failed**, 11.7 min), `Build GitHub Pages site`, and `Deploy GitHub Pages mirror`. |
| GitHub Pages mirror | Updated by run `53079804829`; root returns 200 and serves the new build (`assets/index-BFadwjIl.js`). |
| Cloudflare production deploy (manual, 1 January 2027) | Succeeded: Worker `7baecc2c`, Pages `f01cd537` from `502931b`; no database migrations pending. |
| Local tests on the current code | API 92 passed; web 199 passed; production build passed; Gate 7 release tests 24 passed; onboarding 8 passed; accessibility 12 passed. |

### The 6 failed end-to-end tests

All 6 failed because the tests still expected old wording or the old menu. They are test defects, not app defects.

| Test | Old expectation | Current app |
|---|---|---|
| `e2e/assessment.spec.js` desktop | Heading `12-skill check` | `12-skill practice check` (renamed in Gate 6) |
| `e2e/assessment.spec.js` desktop | Result heading `Your 12-skill check`; text `Your starting training profile` | `Your 12-skill practice result`; `Your starting in-app practice profile` |
| `e2e/assessment.spec.js` phone | Heading `12-skill check` | `12-skill practice check` |
| `e2e/landing.spec.js` desktop and phone | One element with `126 exercises across 16 game types` | The phrase now appears twice on the landing page (strict-mode duplicate) |
| `e2e/phase9.spec.js` desktop and phone | A main nav link named `Community` | Main nav has 5 links (Home, Train, Discover, Coach, Progress); Community is in the Account menu |

### Test-only fix and local rerun

- `e2e/assessment.spec.js`: headings and profile text updated to the current app wording.
- `e2e/landing.spec.js`: `.first()` added for the repeated count phrase.
- `e2e/phase9.spec.js`: checks the 5 main nav links and opens the Account menu to confirm the Community link.
- Local rerun after the fix:
  - `e2e/landing.spec.js` + `e2e/phase9.spec.js`: **26 passed, 8 skipped, 0 failed**.
  - `e2e/assessment.spec.js`: **2 passed, 2 skipped, 0 failed** (6.9 min).
  - Core flows (`accounts`, `progress`, `training`, `onboarding`, `layout`, `accessibility`, `phase3`): **50 passed, 0 failed** (3.3 min).
- The fix was pushed to `main` as `56d1e49` with owner approval on 1 January 2027. Workflow run `53079804829` passed completely and the GitHub Pages mirror deployed. Cloudflare production was not changed.

## 3. Production verification (read-only, 1 January 2027)

| Check | Result |
|---|---|
| `GET /api/health` | `ok:true`, `env:"production"`, `emailConfigured:true`, `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"` |
| `GET /api/billing/config` | `configured:false`, `paymentsEnabled:false`, `mode:"off"` |
| Pages routes incl. `/`, `/login`, `/login?mode=register`, `/privacy`, `/terms`, `/subscription-policy`, `/disclaimer`, `/contact`, `/data-requests`, `/cookies`, `/accessibility`, `/community-guidelines`, `/app` | All return 200 |
| Signed-out `/app` | Redirects to `/login` |
| Landing page at 390 px | Heading renders, CTA points to `/login?mode=register`, no sideways scroll, 0 console errors |
| Register form at 390 px | Name, email, password and 2 checkboxes (18+ and policy) render; Terms and Privacy links present; no sideways scroll, 0 console errors |
| Privacy Policy at 390 px | Shows `Fitness Boise LLC d/b/a Wiastro` and `December 31, 2026`; no sideways scroll |
| Live app bundle | Contains the guided tour and admin guard code (source `502931b`) |
| Headers | `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin` on Pages |

## 4. Functional review

| Area | Status | Evidence and notes |
|---|---|---|
| Registration | Working | Form collects name, email, password, 18+ confirmation and Terms/Privacy acceptance. Server records version and timestamps; registration is rate limited. Existing accounts must accept policy version `2026-12-31` at next sign-in. Evidence: `e2e/accounts.spec.js`, `e2e/phase9.spec.js` registration tests, `worker/test/phase9.test.js`, Gate 2 real-mailbox test. Live write flow not run in this review. |
| Onboarding | Working | New users complete setup and get a 14-step guided tour on `/app`. Skip, Finish, Escape, reload persistence and replay of 6 feature tours from Account settings are covered. Admin-only moderation is hidden and denied for regular users. Evidence: `e2e/onboarding.spec.js`, `e2e/accessibility.spec.js` tour test, Edge/Firefox cross-browser run. |
| Training | Working | Daily plan, workouts, 12 programs, pause/resume, 16 game engines and 126 exercises are covered. Evidence: `e2e/training.spec.js`, `e2e/games.spec.js` (passed in CI), `e2e/phase3.spec.js`, content audit 0 errors. |
| Progress tracking | Working | Session save and cloud reload, 12-skill practice check (two runs, reload, history comparison, analytics, focus areas) and progress sync pass. Evidence: `e2e/progress.spec.js`, `e2e/assessment.spec.js` (local rerun 2 passed). |
| Account | Working | Account settings (name, password), reminders, data export, account deletion with cascade cleanup, session invalidation and protected routes are covered. Evidence: `e2e/accounts.spec.js`, `worker/test/api.test.js`, `e2e/phase9.spec.js` account deletion test. Live write flow not run in this review. |

## 5. Findings

1. **CI is green.** The 6 stale end-to-end tests were fixed in `56d1e49`; workflow run `53079804829` passed all jobs and deployed the GitHub Pages mirror. No app code changed in that fix.
2. **Minor copy inconsistency (not a blocker):** dashboard buttons still say "Take the 12-skill check" while the page heading says "12-skill practice check". Align the wording in a later change if wanted.
3. **Existing accounts need policy re-acceptance:** policy version is `2026-12-31`; the owner account will be asked to accept the updated Terms and Privacy Policy at next sign-in.
4. **Safari and Edge on Windows/macOS are untested.** Free options were tried on 1 January 2027: local WebKit cannot launch without missing graphics/GStreamer libraries and root access, no macOS/Windows devices exist in this VM, and free remote-device tiers need an account or paid plan, so none was used. Risks and controls are documented in `docs/phase11-evidence/safari-edge-risk-review.md`.
5. **Manual TalkBack and physical-device testing are deferred by owner decision (1 January 2027), not passed.** The owner accepts the residual risk.
6. **Beta plan is ready:** `docs/BETA_PLAN.md` covers invites, feedback, usability and engagement measures, exit criteria, privacy and a US$0 tool rule. No testers have been invited.
7. No functional defect was found in registration, onboarding, training, progress tracking or account flows.

## 6. Remaining launch blockers

| Blocker / decision | Owner action needed |
|---|---|
| Controlled beta start | Approve the beta start and the tester list, and send the invites per `docs/BETA_PLAN.md`. No beta has run. |
| Safari and Edge on Windows/macOS | Decide to accept the documented risks and start the beta with tester device reports, or supply free access to a Mac/iPhone/Windows PC for a manual check. No paid service was bought. |
| Public launch approval (Gate 8) | Explicit written approval after the beta; no approval exists yet. |
| Live payments (separate) | Separate explicit written approval plus accountant/tax advice and the refund workflow; payments stay off. |
| CI and mirror | **Closed 1 January 2027:** run `53079804829` for `56d1e49` passed all jobs and the GitHub Pages mirror deployed. |

Not a blocker while payments stay off: live Stripe keys, tax/accountant advice and the live refund process. These are required before any live payment approval, which stays separate and not granted.

Closed or accepted by owner decision: Stripe test-mode matrix, real-mailbox email acceptance, monitoring and alerts, off-site encrypted backups and restore test, age assurance and moderation staffing, legal/psychology risk acceptance without professional clearance, manual TalkBack and physical-device testing deferral.

## 7. Recommendation

1. CI and the mirror are green. Start the controlled invited beta from `docs/BETA_PLAN.md` after the owner approves the tester list and the Safari/Edge risk decision.
2. Run the two-week beta with payments off and no paid tools.
3. Ask the owner for a written public-launch decision after the beta report.
4. Keep payments disabled until separate written approval and the tax, accountant and refund checks are complete.

## 8. Production state and no-change statement

- Cloudflare production is unchanged by this review: Worker `7baecc2c-313a-4658-82ac-b4ceb029f28b`, Pages `f01cd537-f49a-41cb-8791-67c05e8126e1`, payments off.
- Rollback targets stay as recorded in `DEPLOY.md`: Worker `e974e8e8-d2a0-400c-9976-bab191efc3ba`; Pages `968544fa-6835-4842-ac9b-35714b086f4d`.
- No Stripe secret, live key or `ALLOW_LIVE_PAYMENTS` flag was added.
