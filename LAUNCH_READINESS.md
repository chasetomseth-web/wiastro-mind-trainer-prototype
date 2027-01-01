# WiAstro Mind Trainer — launch readiness report (Phase 10, updated for Phase 11)

Date: 26 December 2026 (updated 1 January 2027)
Phase: 10 — Final production readiness; Phase 11 — Owner-assisted launch readiness (Gate 8 review done 1 January 2027)
Source commit: `e95104f1c94b670347985400315445568049b2f2` (code) plus this docs/evidence follow-up
Production frontend: `https://app.wiastro.com`
Production API: `https://wiastro-api-prod.chasetomseth.workers.dev`

## Recommendation: NO-GO for a public launch today

The application code, automated tests, content audit and production controls are in good shape for a controlled beta. Several launch gates are still open and need the owner, a credential, a mailbox, a physical device or a professional reviewer. Live payments stay **off**.

| Gate | Status |
|---|---|
| Application audit and code fixes | Done in Phase 10 |
| Unit, API, content, browser and device-emulation tests | Passed (see section 5) |
| Production deployment of safe changes | Deployed 1 Jan 2027 (source `502931b`): Worker `7baecc2c-313a-4658-82ac-b4ceb029f28b`; Pages `f01cd537-f49a-41cb-8791-67c05e8126e1`. This release includes the guided onboarding, simpler mobile dashboard, admin-only moderation and the Gate 4–6 internal corrections (policy version `2026-12-31`). CI is green for `56d1e49` (run `53079804829`, all jobs passed, GitHub Pages mirror deployed). Live health shows payments off. |
| Stripe test-mode matrix | **Passed in test mode (26 Dec 2026); regression rerun passed 27 Dec 2026**; declined-checkout defect fixed (`ef4fa3e`); payments off again |
| Real-mailbox email acceptance | **Passed 27 Dec 2026 (Gate 2)** — 9 real messages delivered; links, expiry, recovery, unsubscribe, moderation and rate limiting checked; no defect. Evidence: `docs/phase11-evidence/email-matrix.md` |
| Legal review and owner approval of policy wording | **Closed by owner risk acceptance 31 Dec 2026 (Gate 6) — not lawyer-reviewed or legally cleared.** Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md` |
| Professional educational/psychology review | **Closed by owner risk acceptance 31 Dec 2026 (Gate 6) — not professionally reviewed or cleared.** |
| External uptime monitor and alert destination | **Done 27 Dec 2026 (Gate 3)** — UptimeRobot monitors and Cloudflare Worker error alerts to `hello@wiastro.com`; owner confirmed delivery. Evidence: `docs/phase11-evidence/monitoring.md` |
| Scheduled encrypted off-site backups with a restore test | **Done 31 Dec 2026 (Gate 4)** — daily BorgBase backup and restore test passed; 90-day limit. Evidence: `docs/phase11-evidence/backup-restore-drill.md` |
| Age assurance decision | **Done 31 Dec 2026 (Gate 5):** 18+ self-attestation with clear disclosure. Lawyer review of this posture was not done; owner accepted the risk 31 Dec 2026. |
| Named admin/moderator and appeals process | **Done (31 Dec 2026):** owner account is `admin`, owner is initial moderator; contact `support@wiastro.com`; no additional moderator hiring authorized; reports acknowledged within 2 business days; underage-account process documented; live moderation test 28/28 checks passed; throwaway accounts deleted. |
| Manual screen-reader, Safari/Edge and physical-device tests | **Partly closed by owner decision 1 Jan 2027.** Gate 7 automated emulation passed for the new mobile dashboard, navigation and guided tour (Chromium, Edge 143 and Firefox 162; Playwright e2e; axe; slow-network check). The remaining manual TalkBack and physical-device tests are **deferred by owner decision, not passed**; the owner accepted the residual risk. Safari (macOS/iOS) and Edge on Windows/macOS remain untested. Evidence: `docs/phase11-evidence/gate7-emulation-mobile-a11y.md`, `gate7-cross-browser.json`, `gate7-prod-performance.json`. |
| Explicit owner approval for public launch | **Required** |
| Explicit owner approval for live payments / `ALLOW_LIVE_PAYMENTS` | **Not granted; do not enable** |

Do not announce a public launch, send marketing email, activate paid subscriptions or set live Stripe keys until the critical gates above are closed.

## Phase 11 — Owner-assisted launch readiness (26 December 2026)

Phase 11 turns every open blocker above into one ordered owner checklist: `docs/PHASE11_OWNER_CHECKLIST.md`. No new features and no homepage changes are in scope. The NO-GO recommendation still stands; Gates 1–6 are complete (Gate 1 test mode only; Gate 2 real-mailbox email acceptance; Gate 3 monitoring and alerts; Gate 4 backups; Gate 5 moderation and age assurance; Gate 6 internal corrections and owner risk acceptance without professional clearance), and Gates 7–8 remain open.

| Gate | Status | Next action |
|---|---|---|
| 1. Stripe test-mode matrix | **Done in test mode (27 Dec 2026 rerun)** | 20-row matrix passed twice; declined-checkout defect fixed in `ef4fa3e` and verified in the rerun; test secrets removed and payments off. Live payments still need Gate 8 approval. Evidence: `docs/phase11-evidence/stripe-test-matrix.md`. |
| 2. Real-mailbox email acceptance | **Done (27 Dec 2026)** | All 9 messages delivered to Inbox; links, expiry, recovery, unsubscribe, moderation and rate limiting passed; no defect. Evidence: `docs/phase11-evidence/email-matrix.md`. |
| 3. Monitoring and alerts | **Done (27 Dec 2026)** | UptimeRobot monitors for API health, app and www (5-min, down/recovery) and Cloudflare Worker error alert for `wiastro-api-prod`, all to `hello@wiastro.com`; `OPS_ALERT_EMAIL` set; owner confirmed delivery; no paid plan; payments off. Evidence: `docs/phase11-evidence/monitoring.md`. |
| 4. Off-site encrypted backups | **Done (31 Dec 2026)** | First production backup (`wiastro-production-20261231T043508Z`) and restore test passed; Borg 1.4.4 client, integrity check, 5 migrations, 20 tables and foreign keys ok. Daily backup 08:00 UTC and monthly restore test active (`BACKUP_ENABLED=true`); Option A 90-day limit. Evidence: `docs/phase11-evidence/backup-restore-drill.md`. |
| 5. Age assurance and moderation | **Done (31 Dec 2026)** | 18+ self-attestation accepted; owner account is `admin` and owner is initial moderator; `support@wiastro.com` is the moderation contact; reports acknowledged within 2 business days; underage-account process documented; no additional moderator hiring is authorized; live moderation test 28/28 checks passed and throwaway accounts deleted; payments off. Evidence: `docs/phase11-evidence/gate5-moderation.md`. |
| 6. Legal and professional review | **Closed by owner risk acceptance (31 Dec 2026) — not professionally cleared** | Gate 6 internal Batches 1–6 were deployed on 1 Jan 2027 (source `502931b`); policy version is `2026-12-31`. Owner accepted the documented legal and content risks in writing. No lawyer or content reviewer approved the policies or content. Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`. |
| 7. Safari/Edge/physical-device/screen-reader testing | Emulation passed; manual TalkBack and physical-device tests **deferred by owner decision (1 Jan 2027), not passed** | Emulation for the new dashboard, navigation and tour passed on 1 Jan 2027 (Chromium, Edge 143, Firefox 162; axe, keyboard, reduced motion, landscape, slow network fixed). Owner reported a clear TalkBack read of the production dashboard on a Samsung Galaxy. Remaining manual TalkBack and physical-device testing is deferred by owner decision and is not claimed as passed. Safari (macOS/iOS) and Edge on Windows/macOS remain untested. |
| 8. Beta, launch approval and live-payment approval | CI green and beta plan ready; owner approval required | Run `53079804829` for `56d1e49` passed all jobs and the GitHub Pages mirror deployed. Controlled beta plan ready at `docs/BETA_PLAN.md`; owner must approve the beta start and tester list. Explicit written owner approval for public launch is still required after the beta. Live payments need separate written approval plus accountant/tax advice; payments stay off. Safari/Edge risk review: `docs/phase11-evidence/safari-edge-risk-review.md`. Report: `docs/phase11-evidence/gate8-launch-readiness.md`. |

Production snapshot checked on 27 December 2026 after Gate 3: production `/api/health` returns `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`; Worker secrets are `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY` and `RESEND_API_KEY` only; production D1 has 0 users, 0 sessions, 0 billing events, 0 Stripe events, 0 reports, 50 sanitized ops events (5 `client_error`, no `alert` rows). Pages deployment is `968544fa`; Worker code is unchanged. Gates 1–3 are complete. Gate 4 was completed on 31 December 2026: the first production backup (archive `wiastro-production-20261231T043508Z`) and the restore test passed, and daily backups are active. Evidence: `docs/phase11-evidence/backup-restore-drill.md`. BorgBase support contact is deferred.

## 1. Completed functionality and audit results

The whole app was reviewed against the Phase 10 checklist. The 126 exercises, 16 game engines, 12 skills, 10 levels, six-item daily plan, 10/45-minute workout caps, two starter programs (12 total), spaced-repetition decks, 12-skill assessments, progress sync, community, leaderboards, moderation, rule-based Coach and Premium gates are present and tested. Public pages and legal routes load without page errors.

| Area | Result | Evidence |
|---|---|---|
| Registration, login, password reset, change password | Working; rate limited; reset signs out all sessions | `worker/test/api.test.js`; `e2e/accounts.spec.js` |
| Email verification, reset, reminders, unsubscribe and moderation notices | Working with Resend in production; real-mailbox Gate 2 acceptance passed 27 Dec 2026 | `worker/test/api.test.js`; local E2E; `docs/phase11-evidence/email-matrix.md` |
| Account deletion and data export | Deletion removes account, progress, sessions, profile, posts, comments, reactions, follows, blocks, reports, rankings and badges; export includes consent records, profile, own posts/comments/reports/reactions/following, blocks and ranked summary, with no password hash or other members' emails | `worker/test/api.test.js`, `worker/test/phase9.test.js` |
| Age confirmation and policy acceptance | Registration requires 18+ confirmation and Terms/Privacy acceptance; stored as self-attestation with version and timestamp; existing accounts without current acceptance are gated at `/age-confirmation`; community APIs block them | `worker/test/phase9.test.js`; `e2e/phase9.spec.js` |
| 126 exercises / 16 engines / 502 content items | Content audit 0 errors, 0 warnings; all 16 engines play to completion | `scripts/phase9-content-audit.mjs`; `e2e/games.spec.js` |
| Adaptive difficulty and personalization | Working; personalization, workouts, programs and anti-repetition unit tests pass | `src/personalization.test.js`, `src/workouts.test.js`, `src/programs.test.js`, `src/antiRepetition.test.js` |
| Daily workouts and training programs | Working; plan workout start/auto-advance/exit/resume/partial summary and program initial assessment pass | `e2e/training.spec.js` |
| Assessments and progress tracking | 12-skill short check twice, reload, history comparison, analytics and focus areas pass; session save/reload pass | `e2e/assessment.spec.js`, `e2e/progress.spec.js` |
| Community, leaderboards and moderation | Posts, share cards, followers visibility, reactions, comments, follows, blocks, reporting, auto-hide, admin removal/restrict/suspend, action history, leaderboard opt-in/anonymous filtering and rank pass | `worker/test/phase9.test.js`, `e2e/phase9.spec.js`, Firefox run |
| Premium entitlements and Training Coach | Free/Premium gates and server-side program/insights enforcement pass; Coach is rule-based and gated; payments stay closed and show "Payments not open yet" | `worker/test/stripe.test.js`, `src/entitlements.test.js`, `e2e/phase3.spec.js` |
| Legal pages and consent flows | Nine legal pages render with operator/contact facts and no unsupported medical claims; all routes return 200 live | `src/legal.test.js`; live checks |
| Homepage claims and guest game | Homepage claims match the app; guest preview scores stay on device; no fake activity or scores | `e2e/landing.spec.js`; prior homepage review |

### Fixes made in Phase 10

1. **Refund webhook handling.** Added `charge.refunded`: partial refunds are logged only; a full refund sets the account to Free, cancels any live subscription immediately and records `refund.completed`. If Stripe cannot cancel, the webhook returns 500 so Stripe retries while the account stays Free.
2. **Account export completeness.** The export now includes the member's own reactions and follow list (it already included posts, comments, reports, blocks and ranked sessions).
3. **Legal wording corrected to match behavior.** Terms 1.9 and Privacy 2.5 now describe leaderboards as opt-in for all members (Premium keeps viewing access when opted out) instead of saying free members remain automatically eligible. Privacy 2.5 now says posts/leaderboards are visible to registered members. Account Deletion Policy 7.5 now states that deleting an account cancels an active subscription bought directly through WiAstro. Effective date and stored acceptance versions moved from `2026-12-25` to `2026-12-26`; production had 0 accounts, so no user was forced to re-accept. Lawyer review is still required.
4. **Optional production error digest.** The daily 19:00 UTC cron can email `OPS_ALERT_EMAIL` once for new `level='error'` ops events since the last digest (counts and sanitized routes only, no user data). It is off unless `OPS_ALERT_EMAIL` and `RESEND_API_KEY` are set on production. Covered by `worker/test/ops.test.js`.
5. **Reusable cross-device script.** `scripts/phase10-cross-device.mjs` checks homepage, login, privacy and the signed-out `/app` redirect at seven phone/tablet/laptop/desktop widths in Chromium and Firefox, with no data changes.

## 2. Payment integration status

Payments remain **closed**: `/api/health` reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`. No Stripe secret exists on the production Worker (`OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY` and `RESEND_API_KEY` only).

**Stripe test-mode integration (Gate 1) passed on 26 December 2026.** Real test-mode Checkout, portal, webhooks, test-clock renewal failure/recovery, refunds, deletion and duplicate/out-of-order/signature checks were run against production with test keys only; then all test accounts/customers were deleted and the Worker test secrets removed. Full results: `docs/phase11-evidence/stripe-test-matrix.md`. Test-mode objects kept in Stripe (all `livemode:false`): product `WIASTRO Premium` (`prod_VsprvpCP4HffnF`), monthly `price_1Ur4BaCn5wbftOmI46TW11EC` ($7.99/month), yearly `price_1Ur4BaCn5wbftOmIk08GX8JY` ($5900 USD/year), webhook endpoint `we_1Ur4rYCn5wbftOmIE0IN17Nv` (7 events; replaced `we_1Ur4BaCn5wbftOmIfgCvpd0X` on 27 Dec 2026 for the regression rerun), and the existing default portal configuration `bpc_1Upeq0Cn5wbftOmIdn6T9pMk` (cancel at period end, update card, invoices). The key used was a test secret key (`sk_test_...`), not a restricted `rk_test_...`; no live key was used. **Declined-checkout defect fixed in commit `ef4fa3e` (deployed 27 Dec 2026, Worker `e974e8e8-d2a0-400c-9976-bab191efc3ba`) and verified by the test-mode regression rerun:** a declined first payment is now stored as `subscription_status:incomplete` (not `past_due`); a free user can retry checkout or delete the account, with open Checkout Sessions expired and incomplete subscriptions ended first; active/grace Premium accounts stay protected; late events for older subscriptions are ignored.

Verified by mocked API tests (`worker/test/stripe.test.js`, 32 tests; full API suite 92 tests):
- Monthly ($7.99) and annual ($59) Checkout Sessions and price IDs.
- Checkout customer creation/reuse; second checkout blocked for active subscribers; safe 502 on Stripe failure.
- Billing portal creation and access control.
- Webhook signature verification (tamper, wrong secret, old timestamp, key rotation).
- Activation after `checkout.session.completed`; duplicate event protection; out-of-order/stale event rejection.
- Failed renewal (`invoice.payment_failed`) keeps Premium in past-due grace; `invoice.paid` recovers; final deletion/cancellation returns to Free.
- Cancellation at period end keeps access until the period ends.
- Full and partial refunds (Phase 10); refund cancellation failure keeps the event retryable.
- Account deletion cancels an active subscription first; Stripe failure blocks deletion and leaves a sanitized audit row; already-canceled/missing subscription deletes safely.
- Server-side Premium program gate (402) and advanced insights gate (403).
- Live-key guard (`live-blocked`) unless `ALLOW_LIVE_PAYMENTS=true`; webhook signature rejection.

Now verified against real Stripe **test mode** (26 December 2026): hosted Checkout UI (monthly and annual), hosted portal, real webhook delivery/signature for all 7 event types, test clock for failed renewal and recovery, cancellation/end and reactivation, full and partial refunds, account deletion with active subscription, blocked deletion when Stripe cancel fails, Premium/free entitlement gates (API), duplicate/out-of-order/invalid-signature handling. Not verified or still manual: portal cancel confirmation was applied through the Stripe API after verifying the portal's Cancel plan page; period-end expiry was tested by immediate cancellation rather than waiting for the clock; entitlement UI locks were API-checked this window (existing E2E covers UI); tax/receipt behavior; the 30-day money-back support process. `docs/STRIPE_TEST_PLAN.md` has 20 rows; results in `docs/phase11-evidence/stripe-test-matrix.md`.

## 3. Production reliability

Implemented and verified in code/tests:
- Rate limits on register (20/h per address), login (30/15 min), verify, resend, forgot/reset, checkout, client errors, reports and per-account post/comment/reaction/follow limits. Daily cron deletes expired rows.
- Auth protections: PBKDF2-SHA256 passwords, hashed session and email tokens, HttpOnly/Secure/SameSite cookies, 30-day session expiry, session revocation on password reset/suspension/delete, generic forgot-password reply, no email enumeration on login, admin-role checks, suspended-account blocking.
- Data integrity: compare-and-set progress versions with 409 merge conflict handling, payload size cap, server-side premium program gate, ranked-session validation and deduplication, account export/deletion cascades.
- Error reporting and logging: sanitized `ops_events` (no emails/tokens/IPs/user ids), Worker JSON logs, `GET /api/admin/ops` for admins, browser `POST /api/client-errors`, email failure tracking, billing audit rows. Optional daily error digest added in Phase 10.
- Cloudflare recovery and rollback: documented Worker versions/rollback, Pages deployments/rollback, D1 Time Travel and SQL export/restore procedure in `DEPLOY.md` and `docs/RUNBOOK.md`. A Phase 7 restore drill is recorded in `docs/phase7-evidence/restore-drill.md`.
- Real mailbox (Resend) acceptance for the full Phase 10 email set was completed on 27 December 2026 (Gate 2): verification, resend, reset, reminders, unsubscribe, moderation notice, rate limiting and deleted-account login. All 9 test messages arrived in the owner's Inbox and showed delivered in Resend; evidence is in `docs/phase11-evidence/email-matrix.md`.

Monitoring and alerts are in place (Gate 3, 27 December 2026): UptimeRobot monitors for `/api/health`, `https://app.wiastro.com` and `https://www.wiastro.com`; Cloudflare Worker error notifications for `wiastro-api-prod`; `OPS_ALERT_EMAIL` set to `hello@wiastro.com`. Evidence: `docs/phase11-evidence/monitoring.md`.

Still missing or paused:
- Scheduled encrypted off-site D1 exports and restore test: **Gate 4 complete (31 December 2026)**. First production backup and restore test passed; daily backups at 08:00 UTC and the monthly restore test are active. Evidence: `docs/phase11-evidence/backup-restore-drill.md`.
- Workers plan: confirmed Free. D1 Time Travel window is 7 days.

## 4. Cross-browser, device and accessibility results

Automated emulation only — **not** physical-device testing:

| Check | Result |
|---|---|
| Chromium desktop 1440×900 and mobile Pixel 7 (390×844) | Default Playwright suite: 84 passed, 12 skipped by design, 0 failed |
| Firefox desktop 1440×900 (subset: landing, accounts, layout, accessibility, phase3, phase9) | 29 passed, 2 skipped, 1 transient font-download console error in the leaderboard test; the same test passed on isolated rerun (30 passed, 2 skipped) |
| Firefox live viewport matrix | 7/7 viewports passed on the repeat pass; the first pass hit one transient Fraunces italic font-download console error on `/privacy` at 320 px. The font file returned HTTP 200 (81,544 bytes) and the repeat pass was clean |
| WebKit (Safari engine) | **Not run:** browser installed but could not create an EGL display in this sandbox; Safari remains untested |
| Edge | **Not run:** no Edge binary in this sandbox (Chromium coverage is not an Edge sign-off) |
| Viewport emulation (small phone 320×568, iPhone 13 390×844, Android 412×915, tablet portrait 768×1024, tablet landscape 1024×768, laptop 1366×768, desktop 1440×900) | Local Chromium 7/7 passed (0 issues). Live production: **Chromium 7/7 and Firefox 7/7 passed, 14/14 checks, 0 issues** after the clean repeat run; result saved in `docs/phase10-evidence/cross-device.json` |
| Keyboard navigation, axe WCAG A/AA scans, skip link, focus ring, reduced motion, 320 px overflow | Passed in `e2e/accessibility.spec.js` on desktop and mobile Chromium |
| Touch controls | Touch-enabled mobile Chromium project covers guest preview taps, wrong-tap prevention and game flows |
| Gate 7 emulation for the new mobile dashboard, navigation and guided tour (1 Jan 2027, preview) | Passed on Chromium emulation: 11 viewports from 320 px to 1920 px, portrait and landscape, no sideways scroll, tour Next/Back/Skip/Finish, reduced motion, keyboard, axe (0 serious/critical), admin guard, slow-network run; 2 defects fixed (landscape tour card overlap, sub-44 px tour/footer targets). Evidence: `docs/phase11-evidence/gate7-emulation-mobile-a11y.md` |
| Edge 143.0.3650.80 and Firefox 162.0.1 on the new dashboard, navigation and tour (1 Jan 2027) | **Passed** in both browsers: tour auto-start and replay, keyboard, landscape card, axe (0 serious/critical), admin guard, no sideways scroll, 0 console errors. Evidence: `docs/phase11-evidence/gate7-cross-browser.json` |
| WebKit (Safari engine) | **Not run:** headless WebKit stops with `Could not create EGL display: no supported platform available` in this VM; WebKit on Linux is also not Safari |
| Production build under slow mobile network (1 Jan 2027) | Fast 3G: first heading 4.1 s, tour 4.7 s. Slow 3G: first heading 12.0 s, tour 12.6 s (dev server was 13.6 s). Removed unused landing-hero preload. Evidence: `docs/phase11-evidence/gate7-prod-performance.json` |
| Manual screen-reader testing (VoiceOver/NVDA/TalkBack) | **Deferred by owner decision (1 Jan 2027), not passed** — owner reported TalkBack reads the production dashboard clearly on a physical Samsung Galaxy; the remaining manual pass was not run. Not claimed as a pass. |

## 5. Final test results

| Check | Command | Result |
|---|---|---|
| API/Worker tests | `npm run test:api` | **92 passed** (4 files), 0 failed |
| Frontend/unit tests | `npm run test:web` | **199 passed** (20 files), 0 failed |
| Gate 7 release tests (1 Jan 2027) | `e2e/onboarding.spec.js`, `e2e/accessibility.spec.js`, `e2e/layout.spec.js`; `scripts/gate7-cross-browser.mjs` | **24 passed** on desktop and mobile Chromium against the production build; Edge 143 and Firefox 162 checks passed |
| Content audit | `node scripts/phase9-content-audit.mjs` | **0 errors, 0 warnings**; 126 exercises, 16 engines, 12 skills; 9,160 generated questions checked, 0 failures |
| Production build | `VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build` | Passed |
| Playwright Chromium default suite | `node e2e/run.mjs ... --workers=4` (run in spec groups) | **84 passed, 12 skipped by design, 0 failed** |
| — accounts, progress, layout, landing, accessibility, phase3 | group | 50 passed, 2 skipped |
| — 16 game engines | `e2e/games.spec.js` | 16 passed |
| — workouts/programs | `e2e/training.spec.js` | 6 passed |
| — community/leaderboards/moderation/age | `e2e/phase9.spec.js` | 9 passed, 5 skipped |
| — anti-repetition | `e2e/antiRepeat.spec.js` | 1 passed, 1 skipped |
| — 12-skill assessment | `e2e/assessment.spec.js` | 2 passed, 2 skipped (7.3 min) |
| — full program completion (opt-in) | `e2e/program-full.spec.js` | 2 skipped (`FULL_PROGRAM` not set) |
| Firefox subset | `node e2e/run-firefox.mjs ...` | 30 passed, 2 skipped (after rerun of one transient font console error) |
| WebKit | — | Not run (EGL/display unavailable in sandbox) |
| Live cross-device matrix, production (`BASE_URL=https://app.wiastro.com`) | `BROWSERS=chromium,firefox node scripts/phase10-cross-device.mjs` | **14/14 passed** (Chromium 7/7, Firefox 7/7); 0 console/page errors on the clean run; saved to `docs/phase10-evidence/cross-device.json` |
| Live production homepage verification | `e2e-artifacts/live-homepage-verify.mjs` | **43 desktop checks + 43 mobile checks passed**, 0 console/page errors (hero game round, CTA links, register/login forms, signed-out redirect, legal routes) |
| Live production acceptance | `scripts/phase9-production-acceptance.mjs` | **62 checks passed**; 3 isolated test accounts created and deleted; login 401 and sessions invalid after deletion |
| Live production customer journey (throwaway account) | `/tmp/live-journey.mjs` (ad hoc Playwright run against production) | **Passed:** homepage CTA → registration (age/policy checkboxes) → 4-step setup → Visual Search drill (score 252) → session saved to cloud → export consents `termsVersion`/`privacyVersion` `2026-12-26` with reactions/following arrays → progress page → account delete 200 → `/app` redirect to `/login`; 0 console/page errors |

Test-run notes:
- The first 12-skill assessment run reached the final Analytics screen (24 sessions) but Playwright failed on context close with `ENOENT` for its own trace file. A clean rerun with `--trace=off` passed in 7.3 min. This was a test-runner trace artifact, not an app assertion failure.
- One Firefox leaderboard test failed once on a Fraunces font download console error while another suite was running; it passed alone in 11.9 s.
- Every default skip is deliberate and documented in `e2e/README.md`: desktop-only sweeps (16 engines, anti-repetition, full 12-skill check, viewport sweep), mobile-only phone-layout test, desktop-only Phase 9 flows (mobile layout covered separately), and the opt-in `FULL_PROGRAM=1` test.

### Skipped tests — why

| Test | Skip reason |
|---|---|
| `antiRepeat.spec.js` mobile | Runs once on desktop; mobile covers other flows |
| `games.spec.js` mobile | 16-engine sweep runs on desktop to keep CI time reasonable |
| `program-full.spec.js` both projects | Opt-in `FULL_PROGRAM=1`; takes about 7.5 minutes |
| `phase9.spec.js` 5 tests mobile | Desktop community/leaderboard/moderation flows; mobile layout test covers mobile |
| `landing.spec.js` 2 tests mobile | 320–1920 px viewport sweep and header CTA run once on desktop |
| `assessment.spec.js` full check mobile / phone-layout desktop | Full 12-skill check runs on desktop; phone-layout check runs on mobile |

## 6. Customer journey verification

- Live production journey verified with a throwaway account: homepage "Try WiAstro for Free" → `/login?mode=register` → registration with 18+ and Terms/Privacy checkboxes → 4-step setup → Visual Search drill completed (score 252) and saved to the cloud → account export showed accepted versions `2026-12-26` plus the new reactions and following arrays → progress page rendered → account deleted through the real API (200) → `/app` redirected to `/login`. Zero console/page errors. The throwaway account was verified gone.
- Live production acceptance also verified age/policy gates, community, leaderboards, report/moderation, anonymous privacy, existing-account age gate, export and deletion (62 checks). Local Chromium E2E covers the same journey across all 16 engines, workouts/programs, the 12-skill assessment, progress sync, community and moderation; Firefox covers a subset.
- Subscription management in **test mode** is the one part of the journey that could not run because Stripe test credentials are missing. It must be run with the owner's test keys before live payments are considered.
- Production D1 counts before and after all Phase 10 checks were 0 for all customer tables checked (`users`, `user_data`, `sessions`, `email_tokens`, `profiles`, `posts`, `comments`, `reactions`, `follows`, `blocks`, `reports`, ranked/leaderboard tables, `stripe_events`, `billing_events`). No production customer data was changed and no test account remains.

## 7. Outstanding defects and improvements

### Launch-blocking (must close before public launch)

1. Stripe test-mode matrix: **passed 26 December 2026; regression rerun passed 27 December 2026 after the declined-checkout fix `ef4fa3e`** (`docs/phase11-evidence/stripe-test-matrix.md`). Remaining payment items before live payments: owner confirms the 30-day money-back support process; replace/remove the saved test secret and roll the accidentally saved live keys.
2. Real-mailbox acceptance with the owner's inbox for verification, resend, reset, reminders, unsubscribe, moderation notice and deleted-account login — **passed 27 December 2026 (Gate 2)**; no defect found. Evidence: `docs/phase11-evidence/email-matrix.md`.
3. Legal review of all nine policies, including the Phase 10 wording changes, the Gate 6 corrections and effective date `2026-12-31`: **not professionally reviewed.** Internal corrections applied 31 Dec 2026; not deployed. The owner accepted the documented legal risks in writing on 31 Dec 2026 (Gate 6 closed by acceptance, not legal clearance). Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`.
4. Independent educational/psychology review of the 126 exercises and 502 content items: **not professionally reviewed.** The owner accepted the documented content risks in writing on 31 Dec 2026 (not psychology or education clearance).
5. Age assurance decision: **18+ self-attestation accepted by the owner on 31 December 2026** with clear disclosure in the UI. Lawyer review was not done; the owner accepted this residual risk on 31 Dec 2026.
6. Moderation staffing: **done 31 December 2026** — owner account is `admin`, owner is initial moderator, `support@wiastro.com` is the contact, reports are acknowledged within 2 business days, underage-account process written down, no additional moderator hiring authorized. Live admin-flow test passed (28/28 checks); throwaway accounts deleted.
7. Safari/WebKit (macOS/iOS) and Edge on Windows/macOS testing: **untested**. Manual TalkBack and physical-device testing: **deferred by owner decision 1 Jan 2027, not passed** (residual risk accepted by the owner).
8. Explicit owner GO for public launch; separate explicit approval before any live Stripe key or `ALLOW_LIVE_PAYMENTS=true`.
9. CI workflow: **closed 1 January 2027.** Runs for `502931b` and `08ccde3` failed on 6 stale end-to-end test expectations. Test-only fix `56d1e49` was pushed with owner approval; workflow run `53079804829` passed all jobs (API 92, web 199, e2e 95 passed, 13 skipped, 0 failed) and the GitHub Pages mirror deployed. Cloudflare production was not changed.

Closed: scheduled encrypted off-site backups with a restore test — **Gate 4 complete 31 December 2026** (first production backup and restore test passed; daily backups active). Evidence: `docs/phase11-evidence/backup-restore-drill.md`.

### Can wait until after launch (not launch-blocking for a controlled free beta)

1. Add external error tracking if desired (the daily error digest is on: `OPS_ALERT_EMAIL` is set to `hello@wiastro.com`).
2. Run the opt-in `FULL_PROGRAM=1` end-to-end test in CI or locally.
3. Smaller hardening: `POST /api/community/reports` accepts a target id without checking that the reporter can view it (no data is returned; admin review still gates action).
4. Remove/replace the test-runner trace artifact edge case (use `--trace=off` if it recurs).
5. Mobile Lighthouse variance on the shared runner (Phase 9 homepage live numbers were performance 86–92 mobile, 99 desktop; accessibility/best-practices/SEO 100; no CLS; ~298 KiB). No new performance regression was introduced in Phase 10.

## 8. Consolidated list: what the owner must supply or configure

### Credentials and provider setup (never paste secrets into chat or files)

1. **Stripe test mode** — recommended on the dev Worker (`wiastro-api`) and preview site, or a short production test window with test keys only:
   - `STRIPE_SECRET_KEY` = `sk_test_...`
   - `STRIPE_WEBHOOK_SECRET` = `whsec_...` for a test webhook endpoint subscribed to: `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed`, `charge.refunded`
   - `STRIPE_PRICE_MONTHLY` = test price id for US$7.99/month
   - `STRIPE_PRICE_YEARLY` = test price id for US$59.00/year
   - `PAYMENTS_ENABLED=true` only during the test window, then set `false`/remove it
   - Customer portal enabled (cancel, update card, invoices; return URL handled by API)
   - Do **not** set `ALLOW_LIVE_PAYMENTS` or a live key without separate written approval.
2. **Owner mailbox for email acceptance:** completed on 27 December 2026 (Gate 2) using the owner's inbox; no further action is needed for this item.
3. **Monitoring and alerts:** completed 27 December 2026 (Gate 3) — `OPS_ALERT_EMAIL` is set to `hello@wiastro.com`; UptimeRobot monitors (5-minute interval, down/recovery) and the Cloudflare Worker error notification for `wiastro-api-prod` alert the same mailbox. No paid plan was added. Evidence: `docs/phase11-evidence/monitoring.md`.
4. **Off-site backup destination:** complete 31 December 2026 (Gate 4). BorgBase `wiastro-backups` (`fa1lgzic`, free, append-only key, Option A maximum 90 days), format `borg1`, Borg 1.4.4 client. First production backup and restore test passed; `BACKUP_ENABLED=true` with daily backup 08:00 UTC and monthly restore test. Evidence: `docs/phase11-evidence/backup-restore-drill.md`. Retention for ops/billing/moderation tables is documented only; automatic deletion stays off; monthly prune/compact stays manual.

### Decisions and people

7. **Legal review (not done):** the owner accepted the documented legal risks on 31 December 2026 and closed Gate 6 without lawyer review. No legal clearance is claimed.
8. **Professional review (not done):** the owner accepted the documented content risks on 31 December 2026. No psychology or education clearance is claimed.
9. **Age assurance:** owner accepted self-attested 18+ confirmation on 31 December 2026 with clear disclosure. No provider is planned. Lawyer review was not done and is covered by the Gate 6 owner risk acceptance.
10. **Moderation staffing:** owner account is `admin` and owner is initial moderator; `support@wiastro.com` is the moderation contact; reports acknowledged within 2 business days; underage-account process documented; no additional moderator hiring is authorized. Production setup and live test completed 31 December 2026; throwaway accounts deleted.
11. **Physical/Safari/Edge/screen-reader testers:** access to at least one physical iPhone, one Android device, a Mac for Safari, an Edge desktop and a VoiceOver/NVDA tester.
12. **Explicit approvals:** public launch approval, and separate approval for live Stripe keys / `ALLOW_LIVE_PAYMENTS=true`.

## 9. Production deployment instructions

Routine (from repository root; all checks must pass before deploy):

```sh
npm run test:all && npm run build
git push origin HEAD:main                     # CI must pass
npm run db:migrate:prod                       # safe when no migrations are pending
npm run api:deploy:prod                       # Worker
VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build
npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch main --commit-dirty=true
curl -s https://wiastro-api-prod.chasetomseth.workers.dev/api/health
```

Phase 10 deployment record:

- **CI:** run `51958368465` for `e95104f` — completed **success** (unit and API tests, frontend build, full Playwright E2E, GitHub Pages build).
- **Production Worker:** deployed version `7bc09efc-8527-4467-95fa-f0950433285f` (uploaded 26 Dec 2026 14:15 UTC) from `e95104f`. Rollback target `81f4725a-27fb-4e74-812e-2c59c9f54350` (Phase 9) confirmed in the deployment list.
- **Production Pages:** deployment `e4480d98-c4de-4f19-a809-b7cd133cb920`, project `wiastro-mind-trainer`, branch `main`, source `e95104f`. Live assets: entry `assets/index-BLDGx8JQ.js`, `assets/index-34cPb6gA.css`, `assets/AppRoutes-CYV54Twx.js` (all 200). Previous deployment `b8e5c83b-97b5-4905-a2f8-b554304f3754` is the rollback target.
- **D1:** `No migrations to apply`; no customer data changed. Production counts after all checks: 0 users, 0 sessions, 0 profiles, 0 posts/comments/reactions/follows/blocks/reports, 0 ranked/leaderboard rows, 0 stripe/billing events. Temporary Phase 10 accounts were deleted and verified gone.
- **Live checks:** `/api/health` returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Live homepage verification passed 43 desktop + 43 mobile checks with 0 console/page errors. Live cross-device matrix passed 14/14 checks (Chromium 7/7, Firefox 7/7). Live production acceptance passed 62 checks. Live customer journey passed (homepage CTA, registration, setup, Visual Search drill saved, export with `2026-12-26` consent versions and reactions/following arrays, progress page, account deletion and redirect). Live legal bundle `assets/AppRoutes-CYV54Twx.js` contains `December 26, 2026`, `Leaderboards are opt-in` and `registered WiAstro members`. One first-pass Firefox font download console error on `/privacy` at 320 px was transient: the font file returned HTTP 200 (81,544 bytes, `font/woff2`) and the repeat pass was clean.

## 10. Rollback procedures

| What | How |
|---|---|
| Frontend (Pages) | Cloudflare dashboard → Workers & Pages → `wiastro-mind-trainer` → Deployments → **Rollback** to the last good deployment (`b8e5c83b-97b5-4905-a2f8-b554304f3754`, homepage redesign; earlier `69a1a170-283d-4660-a078-4c29fd3ebd94` Phase 9). Both are production deployments in the project list. |
| Worker (API) | `npx wrangler deployments list -c worker/wrangler.toml --env production`, then `npx wrangler rollback <VERSION_ID> -c worker/wrangler.toml --env production`. Rollback target: `81f4725a-27fb-4e74-812e-2c59c9f54350` (Phase 9) or `807b017a-6031-4659-87de-1e18912c0291` (Phase 7/8). |
| Database (D1) | Time Travel: `npx wrangler d1 time-travel info wiastro-production -c worker/wrangler.toml --env production --remote` then restore with `--bookmark` / `--timestamp`. Restore loses later writes; use only for a real data fault. Off-site SQL restore steps are in `docs/RUNBOOK.md` section 7. |
| Frontend + API together | Roll back Pages first (users get the old app at once), then the Worker. Do not roll the frontend back to the browser-only build. |

Migrations are forward-only and additive; keep new columns if rolling back a Worker.

## 11. Evidence and references

- `docs/phase10-evidence/cross-device.json` — live cross-browser viewport results.
- `docs/PHASE11_OWNER_CHECKLIST.md` — Phase 11 prioritized owner checklist (one gate at a time, fields per gate).
- `docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md` — remaining external acceptance items.
- `docs/PHASE9_POLICY_COMPLIANCE.md` — policy-to-product matrix (with Phase 10 update note).
- `docs/STRIPE_SETUP.md`, `docs/STRIPE_TEST_PLAN.md` — Stripe setup and 20-row test matrix.
- `docs/RUNBOOK.md`, `DEPLOY.md` — operations, backups, rollback and deployment records.
- `e2e/README.md` — browser suite coverage and skipped-test reasons.
- `scripts/phase10-cross-device.mjs` — reusable live/local cross-device check.

## Addendum — 26 December 2026 (homepage figures row, report visibility hardening, full program test)

This addendum records later work on the same day. The NO-GO recommendation above still stands: every owner-blocked gate in section 7 is still open, live payments stay **off**, and no public launch was performed.

| Work | Result | Evidence |
|---|---|---|
| Homepage figures row and 10 free guest rounds | Commit `92e5906`; CI run `51976986209` success; Pages deployment `de07cb2d-8960-4dc8-a7bd-a01255ab6256`; Worker/D1 unchanged. New 1200×428 four-figure row on desktop; each figure above its own step on tablet/mobile (below 900 px). Guests play 10 free rounds before a one-time dismissible sign-up prompt. | `DEPLOY.md` homepage record; `docs/phase10-evidence/how-it-works-viewports.json`; `docs/phase10-evidence/homepage-verify-after-figures.json`; `screenshots/homepage/production-homepage-how-*.png` |
| Live homepage verification after deploy | Homepage checks 60 desktop + 69 mobile passed, 0 console/page errors. How-it-works viewport checks on production: 320 px 24/24, 390 px 24/24, 768 px 24/24, 1440 px 11/11 — figures loaded, no stretch or crop, each figure centred over its step heading on small screens, no horizontal overflow. | `docs/phase10-evidence/` |
| Can-wait item 3: report target visibility | Commit `332d74f`; CI run `51979004841` success (API 83 passed); Worker `4c471c1f-51b4-4a29-b4a9-a7b6fda39410`. `POST /api/community/reports` rejects targets the reporter cannot view (404). Live throwaway check: 404 before follow, 201 after follow, 400 for own content; accounts deleted; production counts back to 0. | `DEPLOY.md` record; `worker/test/phase9.test.js` |
| Can-wait item 2: opt-in `FULL_PROGRAM=1` test | Fixed to use the free Memory Foundations program instead of the Premium-gated Word Power program (test-only change). Local run: 1 passed (15.3 min). | `e2e/program-full.spec.js`; `DEPLOY.md` record |
| Homepage guest game: no cap, no guest note, simplified 10-play prompt | Commit `30c84fe`; CI run `51997325881` success; Pages deployment `968544fa-6835-4842-ac9b-35714b086f4d`; Worker/D1 unchanged. Guests keep playing through levels inside one play and can replay without limit. The note under the game is removed for guests. After 10 completed plays a one-time prompt asks "Want to try more games?" with a free sign-up link (`/login?mode=register`) and Keep playing, which continues play. Live verification: 62 desktop + 71 mobile checks passed, 0 console/page errors. | `DEPLOY.md` record; `e2e/landing.spec.js` |

Still open (owner action): Gate 7 Safari/Edge/physical-device/screen-reader testing, explicit owner approval for public launch, and separate approval for live payments. Gates 1–6 are complete (Gate 6 closed by owner risk acceptance on 31 Dec 2026 without professional clearance). Gate 7 is next.

### Phase 11 start — 26 December 2026

- Added `docs/PHASE11_OWNER_CHECKLIST.md`: every remaining blocker in priority order, each with what is required, why it is required, whether Freebuff can complete it independently, exact owner steps, Freebuff follow-up and verification. Current step: Gate 1, Stripe test mode only.
- Updated `docs/STRIPE_TEST_PLAN.md` to make the production test-window target explicit (test keys only; dev Worker is older Phase 3 code with a localhost `APP_URL`).
- Read-only production check: health shows payments off, Worker secrets are Resend and reminder signing only, D1 has 0 users/admins/billing events/Stripe events. No production data changed. No gate is closed; live payments remain off.

### Gate 1 completed — Stripe test-mode integration (26 December 2026)

- **Key safety:** the saved key was a test secret key (`sk_test_...`), not the requested restricted `rk_test_...`. Its prefix was checked before any setup call; every created object reports `livemode:false`. Two earlier live keys saved by mistake (`sk_live_...`, `rk_live_...`) were refused before any write call; the owner still needs to roll those live keys in the Stripe dashboard.
- **Created in Stripe test mode:** product `WIASTRO Premium` (`prod_VsprvpCP4HffnF`); monthly price `price_1Ur4BaCn5wbftOmI46TW11EC` (799 USD, month); yearly price `price_1Ur4BaCn5wbftOmIk08GX8JY` (5900 USD, year); webhook endpoint `we_1Ur4BaCn5wbftOmIfgCvpd0X` at `https://wiastro-api-prod.chasetomseth.workers.dev/api/billing/webhook` with all 7 events (deleted and replaced by `we_1Ur4rYCn5wbftOmIE0IN17Nv` on 27 Dec 2026 for the regression rerun). Signing secret was passed straight into the Worker secret and never printed. The existing default test-mode customer portal configuration `bpc_1Upeq0Cn5wbftOmIdn6T9pMk` was verified active (cancel at period end, update payment method, invoice history); no change was needed.
- **Production test window:** applied `STRIPE_SECRET_KEY` (test), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` and `PAYMENTS_ENABLED=true` to Worker `wiastro-api-prod`. `/api/health` showed `paymentsConfigured:true`, `paymentsEnabled:true`, `paymentsMode:"test"`; `/api/billing/config` showed `mode:"test"` with $7.99/month and $59/year. `ALLOW_LIVE_PAYMENTS` stayed unset. No code or deployment change was made in this window.
- **Matrix:** all 20 rows of `docs/STRIPE_TEST_PLAN.md` ran against production with isolated test accounts and test cards `4242 4242 4242 4242` (success), `4000 0000 0000 0002` (decline) and `pm_card_chargeCustomerFail` / `4000 0000 0000 0341` (attaches, fails charges on renewal). Results and ids: `docs/phase11-evidence/stripe-test-matrix.md`. All 7 event types were delivered by real Stripe test webhooks and updated the app; `worker/test/stripe.test.js` passed 24/24 for the live-key guard and mocked paths.
- **Defect found in this first window (fixed 27 December 2026, see follow-up below):** after a declined Checkout, an `incomplete` Stripe subscription was stored as `past_due` while the account stayed free, and the Checkout Session remained open. A new checkout returned 409 and account deletion returned 502 until the Checkout Session expired. Fixed in `ef4fa3e`; see the follow-up section below.
- **Cleanup:** all 5 test accounts deleted; Stripe test clock and all test customers deleted; D1 test rows removed (final counts: 0 users, 0 user_data, 0 sessions, 0 email_tokens, 0 billing_events, 0 stripe_events, 0 rate_limits; only older pre-window `ops_events` remain). Worker secrets `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` deleted; remaining Worker secrets are `RESEND_API_KEY` and `REMINDER_SIGNING_KEY`.
- **Final live state:** `/api/health` = `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`; `/api/billing/config` = `configured:false`, `paymentsEnabled:false`, `mode:"off"`. Stripe test product, prices, webhook endpoint and portal configuration stay in **test mode only**; webhook endpoint is documented as test-only. No live Stripe resource was changed and no live payment was enabled.
- **Still owner action:** roll the accidentally saved live keys; remove/replace the saved Freebuff test secret with a restricted `rk_test_...` key for future test windows; confirm the written 30-day money-back support process. Gate 1 is complete for test mode only. Gate 2 was completed on 27 December 2026; the next open gate is Gate 3 (monitoring and alerts).

### Gate 1 follow-up — declined-checkout defect fixed and regression rerun (27 December 2026)

- **Fix commit:** `ef4fa3e` (`Fix declined-checkout retry and account deletion`), pushed to `origin/main`; includes 8 new regression tests in `worker/test/stripe.test.js`.
- **What changed:** a free user with an incomplete subscription from a declined or abandoned Checkout can now retry checkout or delete the account. Before a retry or deletion, the Worker expires open Checkout Sessions; a retry cancels the stale incomplete subscription before creating one new Checkout Session (no duplicate subscriptions or charges). Active and past-due grace Premium accounts are still blocked from a second checkout (409). A declined first payment is now stored as `subscription_status:incomplete` (not `past_due`); late events for an older subscription are ignored.
- **Local tests:** `worker/test/stripe.test.js` 32/32 passed; full `npm run test:api` 92/92 passed.
- **Production Worker:** deployed version `e974e8e8-d2a0-400c-9976-bab191efc3ba`. **Rollback target:** `5ee6f411-aaae-464d-a4cf-4b34db9412a4`. No D1 migration was needed.
- **CI:** run `52028277442` for `ef4fa3e` completed **success** on attempt 2 (unit, API 92, web 193, full Playwright, Pages build and mirror deploy). Attempt 1 failed only in the unrelated `e2e/antiRepeat.spec.js` timing check (second vocabulary session saved 19 of 24 history entries); the rerun passed.
- **Test-mode rerun:** the full 20-row matrix passed again on production with test keys only, including the fixed declined-retry, declined-deletion and abandoned double-checkout cases, plus forced cancel-failure deletion block. Evidence: `docs/phase11-evidence/stripe-test-matrix.md`.
- **Test webhook replacement:** old test endpoint `we_1Ur4BaCn5wbftOmIfgCvpd0X` was deleted and replaced by `we_1Ur4rYCn5wbftOmIE0IN17Nv` at the same URL with the same 7 events (`livemode:false`) because the old signing secret was not stored; the new secret was written straight to the Worker. No live resource was touched.
- **Cleanup and final state:** all 6 test accounts deleted; test clock and 5 test customers deleted; D1 final counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `billing_events` 0, `stripe_events` 0, `rate_limits` 0 (only 46 older pre-window `ops_events` remain). Worker secrets `PAYMENTS_ENABLED`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` deleted; remaining secrets are `RESEND_API_KEY` and `REMINDER_SIGNING_KEY`. Final `/api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`; `/api/billing/config`: `configured:false`, `paymentsEnabled:false`, `mode:"off"`.
- **Not yet done:** live payments are not enabled and no live key was used. Owner actions still open: roll the accidentally saved live keys, replace/remove the saved test key, confirm the written 30-day money-back process.

### Gate 2 completed — real-mailbox email acceptance (27 December 2026)

- **Owner inbox:** `wiastromindtrainer@gmail.com` (Gmail); throwaway test account `wiastromindtrainer+wiastro-test@gmail.com`; temporary admin `wiastromindtrainer+wiastro-admin@gmail.com` (promoted for the notice test only). Both accounts were deleted after the run.
- **Delivery:** all 9 test messages arrived in the owner's Inbox from `WIASTRO <support@wiastro.com>` and showed **delivered** in the owner's Resend dashboard: 2 verification emails, 4 reset emails, 1 reminder, 1 moderation decision and 1 verification email for the temporary admin. The production Resend key is send-only, so delivery status was confirmed by the owner in the dashboard rather than through the API.
- **Matrix:** `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` rows 1–13 plus the moderation notice and rate limiting passed. Verification, resend, expiry (simulated with an expired token in D1), used and superseded links, password reset and old-password rejection (401), reminder opt-in, one-off production reminder send (`candidates 1, sent 1, skipped 0, failed 0`), unsubscribe (`Reminders stopped`), moderation notice (reason and 30-day `support@wiastro.com` appeal address), account recovery/change password, deleted-account login (401) and old-session invalidation all behaved as specified.
- **Method notes:** the owner reported the inbox placement and message contents and clicked the verification links. The owner did not complete the reset form, reminder checkbox or unsubscribe link in the UI; the assistant used the actual emailed reset link token and the actual emailed unsubscribe link against production, and enabled reminders through `PATCH /api/account`. The owner checked the Resend dashboard for delivery status.
- **Defects:** none. No code, configuration or deployment change was made for Gate 2.
- **Cleanup and final state:** both accounts deleted through `DELETE /api/account`; D1 final counts: `users` 0, `user_data` 0, `sessions` 0, `email_tokens` 0, `profiles` 0, `posts` 0, `comments` 0, `reports` 0, `moderation_actions` 0, `rate_limits` 0, `ops_events` 46 (pre-window baseline), `billing_events` 0, `stripe_events` 0. Final `/api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Live payments stayed off.
- **Evidence:** `docs/phase11-evidence/email-matrix.md`.

### Gate 3 completed — monitoring and alerts (27 December 2026)

- **Alert mailbox:** `hello@wiastro.com` (final address for all monitoring alerts and for `OPS_ALERT_EMAIL`). Owner confirmed on 27 December 2026 that the Cloudflare monitoring alerts and the UptimeRobot downtime and recovery emails arrived at this mailbox.
- **UptimeRobot (free plan):** 3 monitors, all UP with 300 s (5-minute) intervals — `https://www.wiastro.com` (`805174600`), API health `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` (`805174609`, `GET`), and `https://app.wiastro.com` (`805174615`). Alert contact `9204254` sends Up and Down email to `hello@wiastro.com`. The API monitor was fixed by API from `HEAD` to `GET` (the Worker health route only answers `GET`). Real incident `395409960202168874` started 02:58 UTC and resolved 03:15 UTC; UptimeRobot recorded both emails as `SUCCESS` (02:58:02 and 03:15:12). No paid upgrade.
- **Daily digest:** `OPS_ALERT_EMAIL=hello@wiastro.com` is set as a Worker secret on `wiastro-api-prod`. Production secrets are now `OPS_ALERT_EMAIL`, `REMINDER_SIGNING_KEY` and `RESEND_API_KEY`. No `alert` row yet; the next 19:00 UTC cron sends the first live digest. Digest logic passed `worker/test/ops.test.js` (14/14).
- **Cloudflare Worker error notification:** policy `3c0234d0203145f49d1fab10b8965345` (`workers_observability_real_time_issue`, enabled) plus automation `8ae53b11-a14d-4566-876a-efa9f744746b` (enabled, scope service `wiastro-api-prod`, first-occurrence threshold) send alerts to `hello@wiastro.com`. Workers Observability Issues is enabled on the Worker through the API; `[observability.issues] enabled = true` was added to `worker/wrangler.toml` and `wrangler deploy --dry-run` passed. API test notifications returned `success:true`. No code deploy and no paid service.
- **Worker log events check:** the Cloudflare automation fired at 03:42:32 UTC for issue group `2c6bdca8-26e7-4f5d-8184-88903f87d277` — 4 browser `client_error` reports (`Unable to preload CSS for /assets/AppRoutes-Dsso_Hx9.css`) on `/terms`, `/contact`, `/privacy` and `/cookies` between 03:42:14 and 03:43:45 UTC. They were not generated test events. They were client-side CSS preload reports, not server or API errors: `/api/health` stayed OK, all five pages returned 200, the CSS file returned 200 `text/css`, there was no recurrence, and the issue was marked `resolved` in Cloudflare (it reopens automatically if it returns).
- **Final state:** `/api/health` = `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. D1: 0 users, 0 sessions, 0 billing events, 0 Stripe events, 0 reports, 50 sanitized ops events (5 `client_error`), 0 `alert` rows. Pages `968544fa`, Worker code unchanged. Live payments stayed off; no Stripe settings were touched.
- **Evidence:** `docs/phase11-evidence/monitoring.md`; `docs/RUNBOOK.md` monitoring section and Phase 11 additions; `docs/PHASE11_OWNER_CHECKLIST.md` Gate 3. Next open gate: Gate 4 (off-site encrypted backups and restore test), blocked on owner action.

### Gate 8 final launch-readiness review — 1 January 2027

- Full report: `docs/phase11-evidence/gate8-launch-readiness.md`.
- **Recommendation: NO-GO for public launch today.** The app is ready for a controlled invited beta once CI is green and the owner gives written approval. Live payments stay off.
- **Production (read-only checks):** Worker `7baecc2c-313a-4658-82ac-b4ceb029f28b`, Pages `f01cd537-f49a-41cb-8791-67c05e8126e1`, source `502931b`. `/api/health` and `/api/billing/config` show payments off. All public and legal routes return 200; signed-out `/app` redirects to `/login`; landing, register and Privacy Policy render at 390 px with no sideways scroll and no console errors; policy version is `2026-12-31`. No production change was made during this review.
- **Automated tests and mirror:** test-only fix `56d1e49` was pushed with owner approval. Workflow run `53079804829` passed completely: API 92, web 199, e2e 95 passed (13 skipped, 0 failed), GitHub Pages build and mirror deploy succeeded. Mirror root returns 200 with the new build. Cloudflare production was not changed.
- **Feature review:** registration, onboarding, training, progress tracking and account flows show no functional defect. One minor copy mismatch remains: dashboard buttons say "Take the 12-skill check" while the page heading says "12-skill practice check".
- **Owner decision:** the remaining manual TalkBack and physical-device tests are **deferred by owner decision (1 January 2027), not passed**. Safari and Edge on Windows/macOS are not covered by this decision and remain untested. Free options were tried (Edge 143 and Firefox 162 passed on Linux; local WebKit cannot launch without missing graphics/GStreamer libraries and root). No paid service was bought. Risks and controls: `docs/phase11-evidence/safari-edge-risk-review.md`.
- **Beta plan:** `docs/BETA_PLAN.md` is ready with invitations, feedback, usability and engagement measures, exit criteria and privacy rules at US$0. No testers have been invited.
- **Open decisions for the owner:** approve the beta start and tester list; decide to accept the Safari/Edge risks or supply free access to a Mac/iPhone/Windows PC; give explicit written public-launch approval after the beta. Live payments remain off and need separate written approval plus tax/accountant advice.
