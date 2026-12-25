# Phase 6 — Production readiness and pre-launch validation

Date: 25 December 2026. Scope: launch-readiness validation only. No major features were added. The Batch 3 design and functionality were preserved. No readiness percentage is assigned.

Companion reviews:
- [PHASE6_CONTENT_REVIEW.md](PHASE6_CONTENT_REVIEW.md) — exercise and question-bank content review.
- [PHASE6_OPERATIONS_REVIEW.md](PHASE6_OPERATIONS_REVIEW.md) — monitoring, backups, email, privacy, rate limits, production config and support.
- [STRIPE_TEST_PLAN.md](STRIPE_TEST_PLAN.md) — Stripe test-mode matrix and credentials still needed.

## 1. Production acceptance testing

A throwaway production account (`acceptance.full.1798216047083@example.com`) was registered, onboarded, tested and deleted through the Account page on 25 December 2026. The live checks ran with Playwright against `https://app.wiastro.com` and `https://wiastro-api-prod.chasetomseth.workers.dev`.

### Verified live

| Area | Result |
|---|---|
| Registration and onboarding | Registered through `/login?mode=register`, completed all four onboarding steps and reached `/app`. |
| Complete baseline fit test | Completed all 3 games: Flow Shift, Number Quest and Pattern Recall. Scores shown: 17% flexibility, 8% number skills, 89% working memory. Saved baseline has all 3 scores, top skill `memory-matrix`, guess `Flow Shift`, 3 fit-test sessions and focus `mental-flexibility` + `working-memory`. |
| Full 12-skill assessment | Completed all 12 short-check drills. Result page showed 12 skill rows, overall accuracy 39% (62 of 158 correct), median response time 182 ms, next suggested check 2027-01-22. Cloud saved 1 assessment, 12 skill rows and 12 `skill-assessment` sessions. |
| Personalized recommendations and focus | After baseline, `/app/for-you` loaded ("Your reading feed"). Focus from the baseline and then from the assessment's "Use weakest two as my focus" was saved in cloud data. |
| Multiple training sessions | Baseline (3), assessment (12) and standalone Visual Search drills were played and saved. Progress and Analytics screens loaded, and the plan page showed the saved 6-item plan for 2026-12-25. |
| Adaptive difficulty | The recorded sessions show level changes: the Visual Search assessment drill started at level 3 and ended at level 9; the next Visual Search session started at level 9. |
| Progress persistence across devices | A second browser context (fresh storage, mobile viewport, different time zone) logged in through the UI and restored all cloud data: matching session count, 1 assessment and the saved fit test. This simulates a second device; it is not a physical-device test. |
| Streak | Dashboard showed a 1 day streak after training. |
| Account deletion and cleanup | Deleted through Account → Delete account with password confirmation. Login then returned HTTP 401, the old session returned HTTP 401, and no test account remains. Earlier acceptance accounts were also deleted. |

### Not fully verified live

- **Spaced repetition (closed in Phase 7):** the Phase 6 attempt did not reach the review card. On 25 December 2026 Phase 7 verified the full deck review UI on production with a throwaway account (custom deck, Again requeue, Hard/Good/Easy intervals, library due counts, cloud save, reload persistence) and deleted the account. Result: `docs/phase7-evidence/spaced-repetition-live-result.json`; details in `docs/PHASE7_FINAL_LAUNCH_HARDENING.md` section 0. The earlier gap is kept here for audit history.
- **Daily plan regeneration:** the plan was saved with `date: 2026-12-25` and 6 items. Regeneration on the next calendar day was not triggered live because it depends on the clock and saved time zone. Build logic and unit tests cover the plan builder; a two-day live check remains open.
- **Account recovery:** `POST /api/auth/forgot-password` returned HTTP 502 for the `example.com` test address. Resend rejects `example.com`, so this does not prove a real-user failure, but it means delivery to a real mailbox was not verified. The reset link could not be followed without mailbox access.
- The live test found no console errors or failed API requests during the checked journeys other than the forgot-password 502.

## 2. Cross-browser and accessibility validation

### Automated checks available
- CI runs Playwright desktop Chromium and mobile Chromium (Pixel 7 profile) suites. They cover accounts, onboarding, 16-engine play, assessment, progress, training, layouts and automated axe accessibility checks.
- The Phase 6 production pass ran against Chromium. No layout failure or page error occurred in the tested journeys.
- Final browser checks for this pass: `npm run test:web` (185 tests) and `npm run test:api` (71 tests) passed. The production build passed.
- The full Playwright gate runs in GitHub Actions for the Phase 6 commit.

### Not verified
- **Firefox:** browser install failed on this host because required system libraries are missing; not tested.
- **WebKit / Safari:** WebKit is not installed and the host lacks required libraries; not tested. iOS Safari was not tested on a real device.
- **Microsoft Edge:** not installed on this Linux host; not tested.
- **Android Chrome:** only the Chromium mobile viewport/device profile was used; no physical Android device was tested.
- **Manual keyboard-only and screen-reader testing:** not performed. Automated axe checks and focus/accessibility tests exist, but they do not replace a manual keyboard-only pass or a real screen-reader pass (VoiceOver, NVDA or TalkBack).

## 3. Performance optimization

### Change made
- Split the authenticated app out of the public entry bundle with `React.lazy` and `Suspense` in `src/App.jsx`, moving protected routes to `src/AppShell.jsx` and the shared loader to `src/Loading.jsx`.
- Public reset-password and verify-email pages are lazy loaded too, so the public entry does not pull in game code.
- Added Rollup manual chunks in `vite.config.js` so `src/games.jsx` (all 16 engines) is a separate `game-engines` chunk loaded only when the authenticated app or a page that uses the engines loads. Shared small modules (game limits, anti-repetition helpers, clock) live in a small `shared-core` chunk; `store.jsx` imports limits from `src/gameConstants.js` instead of `games.jsx` so the public entry does not pull engine code.
- Preserved the existing branded loading screen as the lazy-load fallback. No functionality or visual styling changed.

### Build sizes (local production build)

| Asset | Before | After |
|---|---|---|
| Entry JS | `index` 894.28 kB (gzip 274.58 kB), single chunk, Vite warning | `index` 222.19 kB (gzip 71.24 kB) + `vendor` 165.39 kB (gzip 53.83 kB) + `shared-core` 3.53 kB (gzip 1.40 kB) |
| Authenticated app shell | in entry | `AppShell` 153.54 kB (gzip 38.89 kB), lazy |
| Game engines | in entry | `game-engines` 295.04 kB (gzip 95.32 kB), lazy |
| Extra / reset / verify pages | in entry | `extraPages` 57.84 kB (gzip 17.79 kB), lazy |
| CSS | `index` 116.27 kB (gzip 23.28 kB) | unchanged |

The Vite chunk-size warning is gone. Initial public JS download is lower because the 16 engines and the authenticated shell are not in the entry chunk. No load-time speed improvement is claimed here without a field or lab measurement.

### Remaining performance work
- No image conversion or WebP/AVIF pass; `public/logo.png` (127 kB) and `apple-touch-icon.png` (76 kB) are unchanged.
- No Lighthouse field/lab audit on mobile hardware.
- Further splitting of the 153 kB app shell and 298 kB game-engines chunk is possible after launch.

## 4. Billing validation

- **Not run against Stripe.** No Stripe test secret key, webhook secret or test price ids are present in this environment. Live payments remain disabled and `/api/health` still reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- Existing mocked API tests cover monthly/yearly checkout creation, successful webhook activation, failed renewal and grace, cancellation, reactivation, duplicate events, out-of-order events and deletion cancel behavior.
- The test matrix and the exact credentials/owner actions needed are in [STRIPE_TEST_PLAN.md](STRIPE_TEST_PLAN.md). Do not enable `PAYMENTS_ENABLED` or live keys without owner approval.

## 5. Launch operations

See [PHASE6_OPERATIONS_REVIEW.md](PHASE6_OPERATIONS_REVIEW.md) for evidence and detail. Main points:
- Error reporting and sanitized ops logging exist (Worker logs, `/api/admin/ops`, `/api/client-errors`), but there is no external error tracker, uptime monitor, pager or alert email.
- D1 Time Travel and manual export/restore steps are documented in `RUNBOOK.md`, but no scheduled export or restore drill was run.
- Email through Resend is configured (`emailConfigured:true`), but real-mailbox delivery and reset-link receipt were not verified in this pass; the example.com reset request returned 502.
- Account export and deletion exist in the UI and API and were verified live. Rate limits exist for auth and client errors, but several authenticated write routes and cleanup of `rate_limits` / ops tables need review.
- Rollback ids and procedures are documented in `DEPLOY.md` and `RUNBOOK.md`.
- Support is email (`support@wiastro.com`) and contact/data-request pages; no live chat or in-app ticket system.

## 6. Content quality

See [PHASE6_CONTENT_REVIEW.md](PHASE6_CONTENT_REVIEW.md) for the full review.
- Automated content tests passed (40 tests across content quality, reading and game audit).
- Fixed during Phase 6: reading item `signals-clock` had a contradictory passage and visible draft text in its explanation. The passage, option B and explanation were rewritten; content tests pass.
- Still needs human editorial/professional review: difficulty calibration, weak vocabulary explanations, single-cue emotion inference, names that overstate variety, mismatched exercise descriptions, and unsourced cognitive claims. These are listed in the content review.

## 7. Prioritized launch-readiness report

### Critical launch blockers (for a paid public launch)
1. **Legal review and business identity:** legal pages are still drafts needing owner/legal approval; business name, address and refund details need confirmation. See `PHASE6_OPERATIONS_REVIEW.md` and `LEGAL_REVIEW.md`.
2. **Stripe test-mode validation:** not run because test credentials are unavailable. Payments must stay off until the test matrix passes and the owner approves.
3. **Real email delivery:** verify verification, password-reset and reminder emails to a real mailbox and check Resend delivery/failures. The live forgot-password call to `example.com` returned 502.
4. **Uptime/error alerting and backup drill:** choose and configure an external monitor/alert path; schedule a D1 export and test a restore into a recovery database.
5. **Manual cross-browser/device and accessibility validation:** Firefox, Safari/iOS, Edge, physical Android, keyboard-only and screen-reader passes are still open.

### Important pre-launch improvements
1. Spaced-repetition live UI check and a two-day daily-plan regeneration check on production/preview.
2. Cleanup jobs and rate limits for `rate_limits`, `ops_events` and other growing tables; review authenticated write route limits.
3. Human editorial pass on flagged content items: difficulty tiers, weak vocabulary explanations, emotion/social-cue hedging, misleading exercise names and cognitive claims.
4. Security headers/CSP and a post-deploy smoke-check step in the deploy routine.
5. Real-mailbox forgot-password test and confirm reminder signing key configuration.

### Post-launch enhancements
- Further code splitting, image optimization and mobile performance measurement.
- External error tracking and richer ops dashboards.
- More varied exercise templates where names imply content that is not yet present.
- In-app feedback/support workflow beyond email.

### Items requiring owner approval
- Choice of uptime/error alerting service or process.
- Stripe test credentials, test prices, webhook endpoint and the validation window; later, approval to enable live payments.
- Confirmation of reminder signing key and real test mailbox.
- Legal review/business identity sign-off.
- Restore-drill window and public launch timing.

## 8. Final deployment and live check

The final bundle-split build is deployed as Pages `8e02d2f9-d749-4309-9a27-7e1af6ca3dd9` from commit `0cfce96` (CI run `51818118339`, success). Live HTML preloads only the entry, vendor, shared-core and CSS assets; `game-engines` is not preloaded on the landing page. A final signed-in smoke account (deleted afterward) loaded the dashboard, started Visual Search and loaded a 404 page with no page errors. Rollback target is `79a49055-523f-4b28-8349-2dedfc8b186b`. See `DEPLOY.md` for ids and details.

## 9. Contact sheet

The 16-engine contact sheet is at `screenshots/after/engines-contact-sheet-desktop.png` and `screenshots/after/engines-contact-sheet-mobile.png`. It is the same Batch 3 sheet; Phase 6 did not change engine visuals.
