# WIASTRO Mind Trainer — launch checklist

> **Phase 11 owner-assisted launch readiness (26 December 2026):** current blocker status is in [LAUNCH_READINESS.md](LAUNCH_READINESS.md) and the ordered owner checklist is [docs/PHASE11_OWNER_CHECKLIST.md](docs/PHASE11_OWNER_CHECKLIST.md). Stripe test mode is the active gate. Live payments remain disabled and WIASTRO is NO-GO for public launch.

> Phase 6 launch-readiness validation: see [docs/PHASE6_LAUNCH_READINESS.md](docs/PHASE6_LAUNCH_READINESS.md), [docs/PHASE6_CONTENT_REVIEW.md](docs/PHASE6_CONTENT_REVIEW.md) and [docs/PHASE6_OPERATIONS_REVIEW.md](docs/PHASE6_OPERATIONS_REVIEW.md). Payments remain disabled.
>
> **Phase 9 social features, age confirmation and final launch acceptance (26 December 2026):** see [docs/PHASE9_FINAL_LAUNCH_REPORT.md](docs/PHASE9_FINAL_LAUNCH_REPORT.md), [docs/PHASE9_POLICY_COMPLIANCE.md](docs/PHASE9_POLICY_COMPLIANCE.md), [docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md](docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md) and [docs/PHASE9_CONTENT_REVIEW.md](docs/PHASE9_CONTENT_REVIEW.md). Leaderboards, community, moderation and 18+ self-attested age confirmation are implemented and deployed. Earlier rows that say leaderboards are "not built" are superseded by Phase 9. Payments remain disabled. WIASTRO is not declared ready for a public launch.
>
> **Phase 8 final product polish and launch readiness (25 December 2026):** see [docs/PHASE8_FINAL_RELEASE_REPORT.md](docs/PHASE8_FINAL_RELEASE_REPORT.md), [docs/PHASE8_CONTENT_REVIEW.md](docs/PHASE8_CONTENT_REVIEW.md), [docs/PHASE8_VISUAL_AUDIT.md](docs/PHASE8_VISUAL_AUDIT.md), [docs/PHASE8_PERFORMANCE.md](docs/PHASE8_PERFORMANCE.md) and [docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md](docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md). Payments remain disabled. WIASTRO is not declared ready for a paid public launch.
>
> **Phase 7 final launch hardening and release candidate (25 December 2026):** see [docs/PHASE7_FINAL_LAUNCH_HARDENING.md](docs/PHASE7_FINAL_LAUNCH_HARDENING.md), [docs/PHASE7_RELEASE_CANDIDATE.md](docs/PHASE7_RELEASE_CANDIDATE.md), [docs/PHASE7_CONTENT_REVIEW.md](docs/PHASE7_CONTENT_REVIEW.md), [docs/PHASE7_OPERATIONS_REVIEW.md](docs/PHASE7_OPERATIONS_REVIEW.md) and [docs/PHASE7_PRODUCT_REVIEW.md](docs/PHASE7_PRODUCT_REVIEW.md). Spaced repetition is verified live. Payments remain disabled. WIASTRO is not declared ready for a paid public launch.


Status of every item between the current code and a launch-ready product.
Last updated: 24 December 2026 (after Phase 5). The Phase 5 section near the end is the newest status.

Legend: `[x]` done and checked · `[~]` partly done · `[ ]` not done.
Priority: **P0** = launch blocker · **P1** = needed before public launch · **P2** = after launch.

Every `[x]` item has real data, real persistence where needed, automated tests for its logic,
and a checked run where it is a user flow.

## Phase 1 — Backend and cloud accounts

Production is live at `https://app.wiastro.com` with the API at
`https://wiastro-api-prod.chasetomseth.workers.dev` (`/api/health` returns `"emailConfigured": true`).
The dev API is `https://wiastro-api.chasetomseth.workers.dev`; preview site is
`https://preview.wiastro-mind-trainer.pages.dev`.

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Cloudflare Worker API | P0 | `[x]` | Live in dev and production. `/api/health` returns `ok`, `env`, `emailConfigured`. |
| D1 database and migrations | P0 | `[x]` | `0001_init.sql` applied to `wiastro-dev` and `wiastro-production`. |
| Separate dev and production environments | P0 | `[x]` | `worker/wrangler.toml`: top level = dev, `[env.production]` = production. |
| Registration and login | P0 | `[x]` | PBKDF2-SHA256 (100,000 iterations). API tests and browser E2E on desktop and mobile. |
| Session management | P0 | `[x]` | Hashed random token, 30-day expiry, revoked on logout, reset and delete. Cookie or bearer header. |
| Email verification | P0 | `[x]` | Real email received at a test mailbox from `support@wiastro.com`; link set `email_verified = 1`. Mocked Resend tests, dev-link E2E. |
| Password reset | P0 | `[x]` | Real reset email received; reset changed the password (old 401, new 200); one-use, 30-minute expiry and session sign-out tests pass. |
| Account settings and name editing | P1 | `[x]` | Browser E2E (desktop + mobile) and production check; survives reload. |
| Password change | P1 | `[x]` | Signs out other sessions; browser E2E. |
| Account deletion | P0 | `[x]` | Browser E2E: password confirm → signed out → login rejected; D1 rows removed. |
| Data export | P1 | `[x]` | JSON export checked: account and progress, no password hash. |
| Remove demo accounts and admin credentials | P0 | `[x]` | No seeded users or admin credentials in the code. |
| Roles | P1 | `[x]` | `user` / `admin`; admin routes tested; promote by SQL (DEPLOY.md). |
| Per-user cloud storage | P0 | `[x]` | Versioned JSON progress document per user in `user_data`, 1.5 MB limit. |
| Cross-device sync | P0 | `[x]` | Second browser context sees the same progress; API tests. |
| Conflict handling (no lost history) | P0 | `[x]` | Compare-and-set save in SQL; 409 returns the server copy; three-way merge for sessions, assessments, fit tests, reviews, trophies, lessons, articles, decks, coach, workouts, programs and active workout. Unit tests, concurrent API tests, and a live two-device concurrent Mental Math test passed. |
| Local progress migration | P0 | `[x]` | Full legacy record imported once on production with all fields intact; loading state blocks saves until import ends. |
| Rate limiting on auth routes | P1 | `[x]` | Per-address limits in `rate_limits`. |
| Automated backend tests | P0 | `[x]` | 37 tests in `worker/test/api.test.js` (real workerd + D1). |
| Automated frontend logic tests | P1 | `[x]` | 80 tests: API client, email, migration, merge, game audit, science claims, workouts, programs. |
| Automated browser tests | P0 | `[x]` | 36 Playwright tests (desktop and mobile). See `e2e/README.md` and `E2E_TEST_REPORT.md`. |
| Admin dashboard | P2 | `[ ]` | Admin API routes exist; no admin screens. |

## Phase 2 — Complete the existing app

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Audit all 126 exercises and 16 engines | P0 | `[x]` | `GAME_AUDIT.md` lists every engine and all 126 exercises with behaviour families and fixes. `src/gameAudit.js` + 15 tests keep the registry honest. |
| Fix game bugs found in the audit | P0 | `[x]` | Scorer level clamp, timer leaks (shared `useTimers`), Reverse Sequence and Reverse Rules now reverse, logic-named sequence exercises use the logic bank, vocabulary/analogy/speed/memory/emotion variants, math generator fixes, keyboard support for Go/No-Go. |
| Instructions, scoring and session length match each exercise | P0 | `[x]` | `GamePage` shows per-exercise instructions, how-to-play, per-engine scoring rules and real session length (`instructionFor`, `howFor`, `scoringFor`, `sessionFormatFor`). |
| No duplicate exercises with different names | P1 | `[~]` | Duplicate mechanics reduced: 40 distinct behaviour families across 16 engines. Still shared today: 13 path-planner exercises use the same grid-route template, 8 spatial-rotation exercises use the same 2D rotation template, 5 target-tracker, 5 go/no-go, 3 n-back, 2 Stroop. All are listed in `GAME_AUDIT.md`; no claim of 126 unique mechanics. |
| Difficulty adapts during play; levels kept | P0 | `[x]` | Each engine adapts level, shows it and saves the level for the next session; audit fixes and 16-engine E2E cover completion and saved sessions. |
| Results, bests and statistics update from real play | P0 | `[x]` | Every engine run saves a session through `recordSession`; personal bests, game stats, skill stats and trophies come from those records. E2E checks cloud export and reload. |
| Restart, exit and replay | P1 | `[x]` | GamePage has Restart drill and Exit drill during play, Play again after a session, and discards nothing unrecorded. Workouts have exit/resume and repeat. |
| Pause during a game | P2 | `[x]` | Done in Phase 3: Pause/Resume freezes engine timers, frame callbacks and reaction timing through `src/clock.js`, on the game page and inside workouts. E2E covers both. |
| Visual feedback and touch targets | P1 | `[~]` | Correct/wrong/selected feedback exists across engines; layout and overflow checks pass on mobile and desktop. Full touch-device and accessibility pass is still open. |
| Mobile, tablet and desktop layouts | P0 | `[x]` | Playwright runs desktop 1440×900 and mobile 390×844; layout spec checks no horizontal overflow; screenshots reviewed. |
| Dynamic daily workouts | P0 | `[x]` | `src/workouts.js` builds the daily set from real results: focus areas, lowest accuracy, neglected skills, balanced across domains, length from settings. Unit tests. |
| Multi-exercise workout runner | P0 | `[x]` | `/app/workout` runs real engines one after another, auto-advances, shows step progress, has a summary and saves each exercise with `recordSession`. |
| Begin Workout launches the whole workout | P0 | `[x]` | Home “Begin workout” starts `/app/workout?source=plan` with today's remaining drills; Workouts page starts the dynamic daily set. E2E covers start → finish exercise 1 → auto-advance. |
| Resume from interrupted workout | P0 | `[x]` | `activeWorkout` is saved in cloud progress after every step; E2E exits, reloads, resumes and finishes. |
| Workout progress indicators and summary | P1 | `[x]` | Step counter/progress bar in runner; final summary with per-exercise scores, total and duration; partial workouts are labelled partial. |
| Personalised difficulty in workouts | P1 | `[x]` | Step level uses each game's own best level / setup starting level; engines adapt during each exercise. |
| Adjustable workout duration | P1 | `[x]` | Workout length slider (3–45 min) updates `settings.sessionLength` and rebuilds the daily set immediately. |
| Workout recommendations and balanced domains | P1 | `[x]` | Each step shows a written reason; picks cover different skills and avoid games already played today. |
| Spaced repetition in workouts | P1 | `[x]` | Weak, neglected and due skills come first; recall-heavy skills rotate. Memory decks keep their own SM-2-style schedule. |
| Persistent workout history | P1 | `[x]` | `workouts` array in cloud progress, shown in Workouts → History with real totals; Repeat starts the same set again. |
| 12 specialised programs | P0 | `[~]` | 12 programs in `src/programs.js` (memory, working memory, focus, speed, flexibility, logic, problem-solving, spatial, words, numbers, self-control, social). Each has objective, difficulty levels, initial and final assessment, 12-session schedule, progression, completion criteria, progress tracking and recommendations. Unit tests cover the rules. E2E covers enroll → initial assessment → first session unlocked. **Still to check in a browser:** the final assessment and before/after comparison after all sessions. |
| Fake functionality removed | P0 | `[x]` | Fabricated podium and “#1” position removed; challenge page shows only personal results; leaderboards clearly marked not built; Premium checkout buttons disabled and labelled; “AI coach open” copy removed; prototype notes removed; fake podium trophy replaced with real Challenge Met trophy; rule-based coach labelled honestly. |
| Premium visual quality and consistent UX | P1 | `[x]` | Final Batch 3 visual audit inspected all secondary screens, all 4 onboarding steps, assessment intro/question/results, loading, empty and error states, and all 16 engine boards at 1440 px desktop and 390 px mobile. Each engine has its own board identity in `src/appThemeAudit.css`; contact sheets are in `screenshots/after/engines-contact-sheet-desktop.png` and `engines-contact-sheet-mobile.png`. Physical-device and manual screen-reader testing remain open. |
| Accessible controls | P1 | `[~]` | Go/No-Go now works with keyboard; inputs have labels; no full WCAG/accessibility audit yet. |
| Scientific integrity | P0 | `[x]` | `SCORING.md` documents every score formula and what the numbers do **not** claim. `src/science.test.js` guards content against unsupported IQ, brain-age, dementia/clinical, guarantee and fake-competition claims. Charts use only real answer data. |

## Phase 3 — Commercial launch readiness (24 December 2026)

This section records the work done in the commercial launch readiness phase. Where it
conflicts with an older row above, this section is newer.

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Stripe subscriptions (monthly $7.99, yearly $59) | P0 | `[~]` | Hosted Checkout Session, customer portal, webhook status sync (checkout completed, subscription created/updated/deleted, invoice paid/failed), idempotent webhook events, `billing_events` audit rows, customer/subscription columns in D1 (`0002_billing.sql`). Live key blocked unless `ALLOW_LIVE_PAYMENTS=true`. API tests mock Stripe; **no real Stripe test-mode call has been run** because no Stripe keys exist here. **Live payments are disabled** (`PAYMENTS_ENABLED` not set). |
| Backend entitlements | P0 | `[x]` | Server plan is the source of truth (`/api/auth/me`, `/api/billing/status`). `GET /api/premium/insights` returns 403 for free accounts. `PUT /api/data` and `/api/data/import-local` reject new premium program keys for free accounts with 402 (`premium_required`); existing premium programs are grandfathered. Admin plan changes still work. |
| Subscription cancellation, reactivation, expiration, failed payments | P1 | `[~]` | Logic implemented and covered by mocked API tests: cancel at period end keeps access until Stripe cancels; past_due keeps Premium with a warning during retries; canceled/unpaid/incomplete_expired drops to Free; resubscribe works through Checkout. Needs real Stripe test-mode verification. |
| Pricing and billing disclosures | P0 | `[x]` | Premium page shows $7.99/month and $59/year, free vs Premium matrix, Stripe hosted checkout note (only when open), test-mode notice when `mode=test`, and links to Terms and Subscription Policy. Buttons are disabled and say "Payments not open yet" while closed. No fake checkout or simulated success. |
| Free/Premium matrix | P0 | `[x]` | `docs/PREMIUM_MATRIX.md`. Free: all 126 exercises/16 game types, workouts up to 10 minutes, two starter programs (Memory Foundations, Focus Reset), progress, history, challenges, trophies, lessons, memory decks, two-week analytics, export. Premium: all 12 programs, workouts up to 45 minutes, advanced 28-day analytics with server-calculated skill breakdown and next steps, rule-based coach. Every advertised Premium feature works. |
| Upgrade prompts | P1 | `[x]` | Shown on Premium, Account, locked program pages, Workouts program cards and Analytics. Not shown inside active games, workouts or assessments. |
| Pause and resume | P1 | `[x]` | Game page and workout runner have Pause/Resume with a dialog, Escape to resume, `inert`/hidden engine while paused, and focus move to Resume. `src/clock.js` freezes pending timeouts, frame callbacks and reaction timing (`performance.now` becomes active play time). Engine state stays mounted. E2E passes on desktop and mobile in a standalone drill and inside a plan workout, and the run still saves 12/12 trials. |
| Full program completion in a browser | P0 | `[x]` | Live production run: Word Power at Foundation level (3-drill initial assessment, 10 sessions of 3 drills, 3-drill final assessment). Before/after card showed real values (Verbal Analogies 17% → 50%, Vocabulary Builder 0% → 25%, Synonym Search 25% → 0%, overall +11 points accuracy); "Completed" and 10 of 10 sessions stayed after reload; no page errors; test account deleted. Local opt-in Playwright test `FULL_PROGRAM=1 ... e2e/program-full.spec.js` passed (1 test, 7.4 minutes). |
| Shared game templates / exercise variety | P1 | `[~]` | Shared templates are documented honestly in `GAME_AUDIT.md` (40 behaviour families across 16 engines; path-planner and spatial-rotation still share one template each). No new content/template differentiation was added in this phase. Remains a P1 product task. |
| Cross-device progress accuracy | P1 | `[x]` | Existing compare-and-set save, three-way merge for sessions/workouts/programs and API tests still pass (64 API tests). Browser profile sync was verified in Phase 1; no new cross-device browser test was added in this phase. |
| Legal pages | P0 | `[x]` | `src/LegalPages.jsx`: Privacy Policy (`/privacy`), Terms of Service (`/terms`), Subscription & Cancellation Policy (`/subscription-policy`), Brain-training & Scientific Disclaimer (`/disclaimer`), Contact & Support (`/contact`), Account Deletion & Data Requests (`/data-requests`). Linked in signup (Terms + Privacy line), all auth screens, the legal pages and the app footer. Contents reflect Cloudflare Pages/Workers/D1, Resend (support@wiastro.com), Stripe when open, localStorage token, rate-limit IP table, optional reminders, sanitized ops events, deletion and export, with no unsupported claims. |
| Legal review | P0 | `[ ]` | `LEGAL_REVIEW.md` lists 14 items for a qualified lawyer (operator identity/address, governing law, liability limits, refund/cancellation statutory rights, privacy bases and rights, international transfers, retention periods, children's age, cookies, subprocessor agreements, accessibility statement, taxes, reminders, trademarks). All legal pages show a "Launch draft" note until reviewed. |
| Accessibility (WCAG 2.2 AA) | P0 | `[~]` | `src/styles.css` fixes: focus-visible rings, skip link, sr-only, reduced-motion block, contrast fixes for Go/No-Go and dark-mode feedback/errors, 44px mobile touch targets, 320px overflow safeguards. Skip link and main landmark added; password toggle text fixed; auth errors use `role="alert"`; auth panel is a `<main>`. Axe scans pass with zero serious/critical on register and 7 app pages; 10 accessibility E2E cases pass on desktop and mobile. **Not done:** manual screen-reader testing, an audio/text alternative for the Canvas Target Tracker, and physical touch-device testing. See `ACCESSIBILITY.md`. |
| Monitoring and operational visibility | P0 | `[x]` | Frontend `src/monitor.js`: sanitized error reports (no emails, tokens or long token-like strings) and max 5 per page session, plus a render ErrorBoundary. API: `POST /api/client-errors`, sanitized `ops_events`, admin-only `GET /api/admin/ops` (counts, email failures, recent events), `GET /api/health` (ok, env, emailConfigured, payments fields), sanitized billing and API error events, `trackEmail` records Resend failures without addresses. `docs/RUNBOOK.md` covers health, logs, Resend/Stripe checks, D1 Time Travel backup/restore, manual export, Worker/Pages rollback, incident steps and privacy rules. **Not configured:** external error-tracking SaaS, uptime checks or a pager. |
| Onboarding and retention | P1 | `[x]` | Final Batch 3 audit consolidated guided setup from 10 steps to 4 (about 2 minutes): name/birthdate/time zone plus how-it-works, goals/minutes, 5-question self-assessment, starting level plus baseline note. Saved setup data and scoring are unchanged; `e2e/helpers.js` and `e2e/accounts.spec.js` walk the 4-step flow. First plan workout and real streaks/trophies remain. Optional daily training reminders added with explicit checkbox consent in Account; PATCH `/api/account` stores consent and time; Worker cron at 19:00 UTC emails only verified production accounts with reminders on and no session that day; signed unsubscribe link works without login; reminders are off by default. No manipulative tactics or medical claims. |
| Account lifecycle | P0 | `[x]` | Default E2E account suite passes (register → verify → setup → login/logout → password reset → name/password change → export → delete → re-register with empty progress) on desktop and mobile. Reminder consent save/reload passes E2E. Subscription lifecycle is covered only by mocked API tests until Stripe keys are configured; account deletion does not cancel a Stripe subscription yet — users must cancel in Manage billing before deleting, and the policy says so. |
| Automated tests | P0 | `[x]` | Web unit/integration: 94 passed (11 files). API: 64 passed (37 account/progress + 15 Stripe + 12 ops/premium/reminders). Playwright default suite: 56 passed, 2 skipped (the mobile project skips the 16-engine sweep); includes accounts, progress, 16 engines, workouts, programs, pause, free/Premium gates, legal links, reminders, layout and 10 accessibility cases. Opt-in full program test: 1 passed (7.4 min). Production build passes. Regression coverage: `gameAudit.test.js` checks all 126 registry entries and 16 engines; E2E plays one real session on each of the 16 engines (not 126 separate browser sessions). **Not run:** real Stripe test-mode lifecycle with live test keys. |
| Deployment and CI | P0 | `[x]` | Commit pushed to `main`; GitHub Actions test gate runs npm test, build and Playwright E2E before the Pages mirror deploys. Cloudflare: migrations `0002_billing.sql` and `0003_ops_reminders.sql` applied to dev and production D1; Worker (`wiastro-api` and `wiastro-api-prod`) deployed with billing, insights, ops and reminder cron; frontend deployed to preview and production. Live smoke tests and deployment ids are recorded in `DEPLOY.md`. Rollback targets: previous prod Worker version `892b7e63-c31a-4fbb-892d-50bcba8aa9fe`, previous dev Worker `f5425c20-0ea3-4d56-a73a-207eeeeee3e0`, previous Pages production `a54b38db-fb48-4345-ba9d-5d3e2f8a0532` and preview `44f603ea-2a39-44d4-a475-c9b8597404cf`. Migrations are additive; rolling the Worker back leaves the new columns and tables unused and harmless. |

### Launch readiness estimate: 78%

The product is functional, secure and well tested for a free launch: cloud accounts, 126
exercises, 16 working engines, dynamic workouts, 12 programs, pause, accessibility
basics, monitoring, legal drafts, reminder consent and a tested release pipeline.
The remaining 22% is mostly external or specialist work: real Stripe test-mode and
live validation plus payment approval, professional legal review, an exercise-variety
pass, manual screen-reader/device testing, external alerting, and final public-launch
validation with real users.

### External credentials and approvals required

1. **Stripe test mode:** `STRIPE_SECRET_KEY` (test key), `STRIPE_PRICE_MONTHLY`,
   `STRIPE_PRICE_YEARLY`, `STRIPE_WEBHOOK_SECRET`, then `PAYMENTS_ENABLED=true` on the
   Worker. Run the full subscription lifecycle with the Stripe test card before approval.
   See `docs/STRIPE_SETUP.md`.
2. **Stripe live mode (later):** live keys, live prices, live webhook secret, and
   `ALLOW_LIVE_PAYMENTS=true` only after business, pricing and legal approval.
3. **Legal review:** a qualified lawyer must review `privacy`, `terms`,
   `subscription-policy`, `disclaimer`, `contact` and `data-requests`, and fill the open
   items in `LEGAL_REVIEW.md`.
4. **Optional but recommended:** a separate random `REMINDER_SIGNING_KEY` Worker secret
   (fallback is the Resend key hash key); external uptime/error alerting.

### Recommended Phase 4 priorities

1. Complete Stripe test-mode validation, then approve and enable live payments after
   legal review.
2. Differentiate the remaining shared game templates and add content depth.
3. Manual screen-reader audit and physical iOS/Android device pass; text alternative for
   Target Tracker.
4. External error/uptime alerting and a simple support workflow.
5. Advanced personalisation (adaptive recommendation engine, richer assessments) and
   final public-launch validation with a small beta group.

## Phase 3 (old roadmap) — Adaptive training engine

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Adaptive level inside a session | P1 | `[x]` | Existing engine, audited. |
| Weakness-driven daily plan with reasons | P1 | `[x]` | Existing plan builder; stored in cloud progress. |
| Plateau detection | P2 | `[ ]` | Not built. |
| Weekly and monthly plans | P2 | `[ ]` | Not built; programs give structured multi-week plans. |

## Phase 4 — Cognitive assessments and scoring

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Fit test, Trail Making, span, digit symbol, test report | P1 | `[x]` | Existing; formulas documented in `SCORING.md`. |
| Assessment results stored per user in the cloud | P1 | `[x]` | Part of the progress document; preserved by migration and merge. |
| Validated scoring and IQ / brain-age claims | P1 | `[ ]` | Do not add IQ or clinical claims without validation. None are made now. |

## Phase 5 — specialised programs (beyond Phase 2)

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Phase 2 program set (12 programs) | P0 | `[~]` | See Phase 2 row; awaiting one browser check of final assessment/comparison. |

## Phase 6 — Advanced personalised coach

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Coach gated to Premium on the server | P1 | `[~]` | Plan is set by admin; the coach still answers in the browser. |
| AI coach | P1 | `[ ]` | Needs an AI service key and a server route; current coach is rule-based and labelled so. |

## Phase 7 — Real-world cognitive training

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Names and faces, tips, schedules, conversation recall | P2 | `[ ]` | Not built beyond the existing social-cognition exercises. |

## Phase 8 — Payments and subscriptions

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Stripe checkout, portal, cancellation | P0 | `[~]` | Implemented in Phase 3 (code, tests with mocked Stripe, payments closed). Real Stripe test-mode validation still needs credentials. See the Phase 3 section. |
| Trial management and entitlements | P0 | `[ ]` | Not built. |

## Phase 9 — Social competition and challenges

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Friends, leaderboards, seasonal events | P2 | `[ ]` | Not built. UI says so plainly; no fake players, ranks or podium. |
| Server-verified challenge entries | P2 | `[ ]` | Not built. |

## Phase 10 — Mobile and offline

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| PWA install and offline support | P2 | `[ ]` | No manifest or service worker yet. |
| Push notifications | P2 | `[ ]` | Not built. |
| Native app store builds | P2 | `[ ]` | Not built. |

## Phase 11 — Final testing and launch

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Production Worker and database | P0 | `[x]` | Live; `/api/health` OK with `emailConfigured: true`; production D1 clean (0 users). |
| Production frontend with cloud API | P0 | `[x]` | `app.wiastro.com` serves the latest `main` Pages deployment from this release. |
| GitHub and live site synchronised | P0 | `[x]` | Release routine: test → commit → push → deploy dev and prod → check live. Deploy ids are kept in `DEPLOY.md`. |
| CI test gate | P0 | `[x]` | `.github/workflows/deploy.yml` runs unit, API, build and Playwright tests before the Pages mirror deploys; `ci.yml` does the same on pull requests. |
| Resend sender and key | P0 | `[x]` | Key set on production Worker; real verify and reset emails verified with a test mailbox; support@wiastro.com sender. |
| Rollback capability | P0 | `[x]` | Pages dashboard rollback, Worker `wrangler rollback`, D1 Time Travel; documented in DEPLOY.md. |
| Privacy policy | P0 | `[x]` | Draft written in Phase 3 at `/privacy`, linked in signup and the app footer. Needs lawyer review before paid public launch. |
| Terms of service | P0 | `[x]` | Draft written in Phase 3 at `/terms`. Needs lawyer review. |
| Health and performance disclaimers page | P1 | `[~]` | Short disclaimers appear in setup, game results and `SCORING.md`; no dedicated page. |
| Cookie and analytics consent | P1 | `[ ]` | Session token in `localStorage` on cross-site setup; no consent banner or analytics yet. |
| Error monitoring | P1 | `[ ]` | Worker errors are logged to Cloudflare only; no external alerting. |
| Accessibility review | P1 | `[ ]` | Not done. |
| Sound and animation settings | P2 | `[ ]` | Not built. |
| Final program completion browser check | P1 | `[x]` | Done in Phase 3: Word Power at Foundation level ran on the live site through the initial assessment, 10 sessions and the final assessment; the before/after card matched real scores and survived reload. See the Phase 3 section. |

## Known limits to tell the user (updated 24 December 2026)

- **Payments are implemented but closed.** Stripe Checkout, portal, webhooks and
  entitlements are coded and tested with mocked Stripe calls. No real Stripe test-mode
  run has happened because there are no Stripe keys yet. `PAYMENTS_ENABLED` is not set,
  so no one can be charged and checkout buttons stay disabled.
- **Legal pages are drafts.** A lawyer must review them before paid public launch.
- **Account deletion and Stripe:** when payments open, deleting a WIASTRO account does
  not automatically cancel a Stripe subscription. Cancel in Manage billing first; the
  Subscription Policy tells users this.
- **Accessibility is not fully audited.** Automated checks pass; manual screen-reader
  and physical device testing are still needed.
- **Monitoring is Cloudflare-native only.** There is no external error-tracking service,
  uptime check or pager. See `docs/RUNBOOK.md`.
- **Exercise variety:** some exercises still share a gameplay template (listed in
  `GAME_AUDIT.md`). This phase did not add new template differentiation.
- **Email reminders:** off by default; only sent in production when the Resend key is set
  and the user has verified their email and opted in. A daily cron runs at 19:00 UTC.
- **Existing limits:** AI coach not built (coach is rule-based); no global leaderboards or
  friends; no PWA/offline or native app; no active-session cross-device takeover (one
  active workout is stored per account and last save wins for the active workout).

## Original known limits (Phase 2)

- **Email works in production.** Real verification and reset mail arrived at a test mailbox on
  24 December 2026. Dev and preview still show links in the page because no real mail is sent there.
- **Exercise library:** 126 exercises run on 16 engines with 40 behaviour families. Some exercises
  still share a gameplay template (listed in `GAME_AUDIT.md`). No fake claims of uniqueness.
- **Pause** during a game is not built. Exit and restart are available and safe.
- **Programs:** all 12 are implemented with real engines and cloud progress. The final assessment
  and before/after comparison need one end-to-end browser run (P1 row above).
- **Leaderboards and friends are not built.** The Challenges page shows only personal scores and
  says so. Premium checkout is disabled until Stripe is connected. The coach is rule-based, not AI.
- **Rollback:** the Pages deployment before this Phase 2 release is
  `383a16c7-47b9-4119-9bd4-a253e46da120` (commit `496f720`, Phase 1 cloud release). The older
  browser-only build is `40e595f8-925f-42ea-8463-2fecf45853af`; rolling back to that hides cloud
  accounts, so only use it with the Worker rollback noted in DEPLOY.md.


## Phase 4 — Competitive differentiation and final launch readiness (24 December 2026)

This section is newer than every row above. Where they conflict, this section wins.

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Competitive product audit | P1 | `[x]` | `docs/COMPETITIVE_ANALYSIS.md` compares Lumosity, Elevate, Peak, BrainHQ, CogniFit, Impulse and NeuroNation from public pages/listings, with source links, strengths/weaknesses, differentiation ideas and the 2016 FTC caution. Desk research only; no competitor app was run. |
| Advanced personalization engine | P0 | `[x]` | `src/personalization.js`: skill profiles (accuracy, recent vs earlier trend, response time, recency, exposure), priority formula using accuracy gap, neglect, falling trend, user goals and low exposure; exercise choice that avoids same-day repeats, recent plays, over-used exercises and repeated engines; starting-level rule (step up after 3 strong sessions, step down after repeated struggle, block step-up on high measured load); measurable load and consistency indicators; explanations on every step. 27 unit tests. Documented in `docs/PERSONALIZATION.md`. Integrated in `buildDailyWorkout`, Workouts page, workout summary and Analytics. |
| Differentiate shared game templates | P1 | `[x]` | `src/games.jsx`: path planner now has 5 real variants (classic route, key-and-door, ice slide, collect-all, ordered stars); spatial rotation has 3 (rotation match, exact mirror, odd-one-out); target tracker has 5 tracking modes plus a no-motion still mode; Go/No-Go has 5 modes; N-back has 3 variants (letters, dual letter+position, colour) with HUD score fixed; Stroop has ink-colour and word-reading tasks. Distinct behaviour families rose from 40 to 58. Updated `GAME_AUDIT.md`, `docs/EXERCISE_QUALITY.md`, audit tests. Remaining: names within the same variant still share a template. |
| Improve all 126 exercises | P1 | `[~]` | Registry audit checks every exercise for engine, instructions, card, how-to-play, scoring and format; generators tested; copy updated for every changed rule; 16 representative engines pass full browser sessions; new variant logic covered by 8 unit tests. **Not done:** a browser session for each of the 126 exercises, and content upgrades such as real passages for Reading Comprehension, real faces/names, audio or 3D. Weak items listed honestly in `docs/EXERCISE_QUALITY.md`. |
| Advanced cognitive assessments | P1 | `[~]` | Existing baseline fit test (3 exercises), program pre/post assessments, Trail Making, digit span and digit-symbol coding kept. Analytics adds baseline reassessment status with a 14-day suggested retest interval, history comparison through `fitTest.history`, and program before/after tables. All copy labels results as in-app performance, not IQ, diagnosis or brain age. **Not done:** a full 12-skill standalone assessment battery; fit test still covers 3 skills. |
| Premium analytics dashboard | P1 | `[x]` | `src/analytics.js` + rewritten `AnalyticsPage`: weekly and monthly summaries with change vs previous period, 12-week training calendar, 8-week accuracy trend, per-skill accuracy and response-time trends, strengths and improvement areas, personal bests, difficulty progression, program before-and-after comparisons, recommended next sessions, baseline check status, empty states for new users. Real saved data only. 8 unit tests. Documented in `docs/ANALYTICS.md`. Premium server insights card remains. |
| Daily training experience | P0 | `[x]` | Daily workout now uses the adaptive engine: balanced skill coverage, adjustable length, exercise variety and anti-repetition, starting-level progression with reasons, "Why this set" note, load and consistency note, daily completion status, resume, progress bar, workout summary and recommended next sessions. E2E passes. |
| Onboarding and first-session experience | P1 | `[~]` | Existing guided setup (goals, daily minutes, round length, self-assessment, starting level) and baseline fit test remain. Added "Skip remaining questions" on the final optional demographic/starting-level steps so onboarding is shorter. The ideal 8-step flow in the Phase 4 brief is **not** fully rebuilt: setup still has 10 steps and the fit test is a separate page rather than forced inside setup. |
| Accessibility completion | P0 | `[~]` | Added accessible no-motion still mode for the moving-dot tracker (labelled buttons, aria-live, keyboard playable, automatic under reduced motion) and documented keyboard paths. Automated axe/keyboard/layout checks still pass in the full E2E suite. **Not done:** manual screen-reader testing, physical phone/tablet testing, specialist audit. Documented honestly in `ACCESSIBILITY.md`. |
| Subscription and account lifecycle | P0 | `[~]` | Account deletion now cancels an active Stripe subscription first; if Stripe cannot confirm, the account is kept and the API returns 502. Tests cover active cancel+delete, failure keeps user, already-canceled skip, 404 treated as gone, missing key blocks deletion, plain account delete. 70 API tests pass. Mocked lifecycle covers cancellation, past_due grace, expiration and recovery. **Not done:** real Stripe test-mode lifecycle because no Stripe keys exist. Live payments remain off. |
| Operational readiness | P1 | `[~]` | Existing: `/api/health`, sanitized `ops_events`, admin `/api/admin/ops`, billing/email failure events, Resend failure tracking, contact page and support email, D1 Time Travel backup/restore steps and rollback steps in `docs/RUNBOOK.md`. Phase 4 adds runbook procedures for support, payment/email failure checks, uptime checks and rollback verification. **Not done:** no external uptime monitor, no pager, no external error service and no automated alert email; no paid services were added. |
| Legal and public launch preparation | P0 | `[~]` | Terms, Subscription Policy, Privacy Policy and Data Requests page updated for automatic subscription cancellation on deletion; legal page copy rechecked against the implemented billing behaviour. `LEGAL_REVIEW.md` updated. **Not done:** lawyer review; pages remain launch drafts. |
| Final visual and UX polish | P1 | `[~]` | Analytics layout, calendar grid, trend rows, empty states and workout "why this set" note added using existing design tokens. Mobile overflow and accessibility suite pass. No full visual redesign; manual visual sign-off on physical devices not done. |
| Comprehensive regression testing | P0 | `[x]` | Web: 185 passed (17 files). API: 71 passed (3 files). Production build passed. Local browser tests: `e2e/landing.spec.js` passed on desktop and mobile (10 passed, 2 desktop-only skips); earlier `e2e/antiRepeat.spec.js` and 9 changed procedural-engine tests passed. Full Playwright gate runs in GitHub Actions before deploy. **Not done:** browser session for all 126 exercises individually; real Stripe test mode; manual device tests. |
| Deployment and documentation | P0 | `[x]` | Phase 4 commit pushed to `main`; GitHub Actions pipeline passed before deploy; Worker and Pages deployed; production verified; IDs and rollback targets recorded in `DEPLOY.md`. `GAME_AUDIT.md`, `SCORING.md`, `LAUNCH_CHECKLIST.md`, `DEPLOY.md`, `ACCESSIBILITY.md`, `LEGAL_REVIEW.md`, `docs/PERSONALIZATION.md`, `docs/ANALYTICS.md`, `docs/COMPETITIVE_ANALYSIS.md`, `docs/EXERCISE_QUALITY.md`, `docs/RUNBOOK.md` updated. |

### Launch readiness estimate after Phase 4: 86%

Closed since Phase 3 (78%): the personalization engine, the shared-template variety gap on all six flagged engines, the Premium analytics dashboard, automatic Stripe cancellation on account deletion, a working accessible alternative for Target Tracker, and practical operations documentation.

Remaining 14%:

1. **Real payment validation and approval** — Stripe test-mode run with real test keys, then live keys/pricing only with explicit approval. This is the largest blocker for taking money.
2. **Professional legal review** — all six legal pages are still drafts (14 open items).
3. **Manual accessibility and physical-device testing** — screen reader and real iOS/Android devices.
4. **Real-user beta validation** — no external users have tested the new engine, analytics or onboarding.
5. **Content/media depth and remaining shared mechanics** — real reading passages, faces/names, audio/3D, and names that still share a variant template.
6. **External operations** — no external uptime monitor, error tracker or pager. A free external check can be configured by the owner; no paid service was added.
7. **Assessment breadth** — standalone assessment battery still covers 3 skills at baseline, not all 12.

### External credentials and approvals still required

1. Stripe test mode: `STRIPE_SECRET_KEY`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY`, `STRIPE_WEBHOOK_SECRET`, then `PAYMENTS_ENABLED=true`. Run the full test-card lifecycle. See `docs/STRIPE_SETUP.md`.
2. Stripe live mode later: live keys, live prices, live webhook secret, `ALLOW_LIVE_PAYMENTS=true` only after explicit approval.
3. Lawyer review and business identity details for the legal pages.
4. Optional free uptime monitor account (owner action) and a support inbox process.


## Phase 5 — Final product validation and commercial launch preparation (24 December 2026)

This section is newer than every row above. Several Phase 5 items are deliberately marked partial or not done; do not treat the section as a claim that all Phase 5 work is complete.

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Correctness fix: baseline retest fallback | P1 | `[x]` | `reassessmentStatus` now also reads `data.fitTest.date` when `fitTest.history` is missing, and merges it with history dates. Tests cover fitTest without history (recent and old) and combined date+history. |
| Correctness fix: level-10 high-load hold reason | P1 | `[x]` | `recommendDifficulty` now evaluates the high-load hold before the level-cap branch. At level 10 with strong recent sessions and high load, the action is hold, the level stays 10, and the reason states both the top level and the high load. A normal top-level hold has its own reason. Two tests added. |
| Stripe validation | P0 | `[~]` | Reviewed implementation and tests; added out-of-order webhook protection (`0004_billing_event_order.sql`: event creation time + subscription subject; older events return `stale:true` and do not overwrite newer state) with a mocked test. Duplicate, failure, grace, recovery, cancellation, expiration, reactivation, deletion-cancel and entitlement tests pass (71 API tests). **Not done:** real Stripe test-mode lifecycle because no test keys/prices exist. Complete matrix in `docs/STRIPE_TEST_PLAN.md`. Live payments remain off. |
| Assessments across all 12 skills | P0 | `[x]` | **Implemented in Phase 5 Batch 1** (`src/skillAssessments.js`, `src/AssessmentPage.jsx`, route `/app/assessment`). Short check = 12 exercises (one per skill); extended check = 24 exercises (two per skill). Fixed level 3, fixed order, per-skill accuracy and median response time, overall results, valid-answer explanations via exercise results, starting training profile, weakest-two focus button, saved checks in `data.skillAssessments` with cloud merge, history comparison (same mode preferred), 28-day reassessment status, source-tagged session rows feeding personalization and Analytics, Analytics card, clear non-clinical/non-IQ copy. Tests: 12 unit tests in `src/skillAssessments.test.js`; browser test `e2e/assessment.spec.js` runs two short checks, reload, history selection, focus save and Analytics. Extended mode is unit-tested and its start/exit is browser-tested. |
| Exercise content depth | P1 | `[x]` | **Completed in Phase 5 Batch 2.** Reconciled inventory: 45 question-based + 81 procedural = 126 exercises (all 13 path-planner exercises accounted for). Original banks: 502 items — vocabulary 100, analogies 100, logic 100, social 100, reading 102; every tier 1–5 has 17–24 items. Logic soundness audit fixed 15 earlier items (including L42 and L58 answers). All items have 4 unique options and explanations. Anti-repetition covers all 45 question-based exercises and 69 procedural exercises; 12 continuous-trial attention exercises stay random by design. Recent-item cloud saves are batched after 5 seconds without a new item (or at session save). Automated quality tests and a 60-day simulation pass; browser test verifies batching and reload persistence. Remaining content limits: no audio, face photos or 3D; human editorial review recommended. Details: `docs/CONTENT_AND_ANTI_REPETITION.md`. |
| Premium visual quality audit | P1 | `[~]` | **Landing page done.** `/` is public with live Pattern Recall preview, plan cards and offer (`docs/LANDING_PAGE.md`). **Batch 3 app redesign checkpoint:** new `src/appTheme.css` + `src/Icon.jsx`; premium shell, dashboard hero with Start Training and real plan/streak/skill data, auth split-screen login/register/reset, game intro/countdown/play/results polish, skill-coloured engine surfaces, shared secondary-page styling and onboarding restyle. No scoring/adaptive/anti-repetition/assessment/API logic changed. Automated web (185), API (71), build, landing/layout/accounts/accessibility/anti-repeat browser checks and 54-combination overflow audit pass. Before/after screenshots in `screenshots/`; details in `docs/BATCH3_REDESIGN.md`. **Not done:** screen-by-screen visual review of all secondary screens and all 16 engine boards, plus manual device/accessibility pass; Batch 3 is not declared complete. |
| Complete onboarding | P1 | `[~]` | Onboarding received the Batch 3 premium visual restyle (gradient-topped card, progress, chips, option cards) with all logic and selectors kept. Existing 10-step setup, optional birthdate, optional final questions, separate fit test and first workout remain. The requested shorter cohesive flow was **not** rebuilt because the account journey tests require the current 10-step sequence. Journey registration → setup → first workout is covered by existing Playwright tests. |
| Accessibility and device validation | P0 | `[~]` | Automated axe/keyboard/layout checks and tracker still mode remain from Phase 4; analytics uses real tables and labelled calendar. **Not done:** manual keyboard-only pass by a person, screen-reader testing, tablet/physical-device testing, specialist review. Automated tests are not a substitute. |
| Production monitoring and support | P1 | `[~]` | Documented uptime, alerting, support workflow and recovery procedures in `docs/RUNBOOK.md`; Account has a beta feedback email link. **Not done:** external uptime monitor, automated error/payment/email alert emails or pager; no paid service added. |
| Controlled beta preparation | P1 | `[~]` | `docs/BETA_PLAN.md` gives invite plan, privacy-conscious measures, feedback flow, two-week script, exit criteria and limits. Account has "Send beta feedback" mailto link. **Not done:** no testers recruited, no in-app survey/analytics tracker, no beta data yet. |
| Legal readiness | P0 | `[~]` | `LEGAL_REVIEW.md` updated for Phase 5 (original reading content, beta feedback handling, no new data categories). Six pages remain launch drafts; no lawyer review. |
| Comprehensive regression testing | P0 | `[x]` | Web: 145 passed (14 files). API: 71 passed (3 files). Production build passed. **Not run in Phase 5:** full Playwright browser suite locally (no UI flow changed except Reading Comprehension content and Account feedback link; E2E runs in GitHub Actions gate). **Not done:** browser session for all 126 exercises individually; real Stripe test mode; manual device tests. |
| Final production deployment | P0 | `[x]` | Commit pushed to `main`; GitHub Actions pipeline passed before deploy; migration `0004` applied to dev and production D1; Worker and Pages deployed; live checks and deployment IDs recorded in `DEPLOY.md`. |

### Launch status after Phase 5 Batch 3 final visual audit

Closed since Phase 4: the two personalization correctness gaps, out-of-order billing webhook handling, original reading passages, written beta and Stripe test plans with a beta feedback link, the 12-skill assessment battery, the completed Batch 2 content expansion, logic audit, anti-repetition and batched cloud saves, the public landing page, the Batch 3 authenticated redesign, and the final screen-by-screen visual audit including all 16 engine boards at desktop and mobile. Onboarding was consolidated from 10 steps to 4 and the journey tests were updated. No readiness percentage is assigned. Remaining gaps: legal review, real Stripe test-mode validation and live payment approval, manual device/screen-reader testing, and human editorial review.

Remaining 10% and blockers to paying customers:

1. **Real Stripe test-mode validation and live approval.** Largest commercial blocker. Needs test keys/prices/webhook secret and an approval window.
2. **Legal review and business identity.** Six drafts, 14 open items; no lawyer has approved them.
3. **Real-user beta.** No testers have used the product; retention and willingness to pay are unmeasured.
4. **Deeper content** is met by the five 100+ item banks, and the public landing page is live. Remaining Phase 5 work: authenticated-app visual redesign, gameplay polish, onboarding rebuild, audio/faces/3D content, and browser sessions for all 126 exercises.
5. **Manual accessibility and physical-device testing** still open.
6. **External operations alerting** (uptime monitor, error/payment/email alerts) not configured.
