# WIASTRO Mind Trainer — launch checklist

Status of every item between the current code and a launch-ready product.
Last updated: 24 December 2026 (after Phase 2).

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
| Pause during a game | P2 | `[ ]` | Not implemented. Exit/restart cover leaving safely; a true pause would need timer handling in all 16 engines. |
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
| Premium visual quality and consistent UX | P1 | `[~]` | New workout/program pages use existing design classes; instructions, loading, error and empty states are present. A dedicated visual polish pass is still open. |
| Accessible controls | P1 | `[~]` | Go/No-Go now works with keyboard; inputs have labels; no full WCAG/accessibility audit yet. |
| Scientific integrity | P0 | `[x]` | `SCORING.md` documents every score formula and what the numbers do **not** claim. `src/science.test.js` guards content against unsupported IQ, brain-age, dementia/clinical, guarantee and fake-competition claims. Charts use only real answer data. |

## Phase 3 — Adaptive training engine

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
| Stripe checkout, portal, cancellation | P0 | `[ ]` | `users.plan` is ready; Premium page says payments are not open and buttons are disabled. |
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
| Privacy policy | P0 | `[ ]` | Not written. Needed before public signups. |
| Terms of service | P0 | `[ ]` | Not written. |
| Health and performance disclaimers page | P1 | `[~]` | Short disclaimers appear in setup, game results and `SCORING.md`; no dedicated page. |
| Cookie and analytics consent | P1 | `[ ]` | Session token in `localStorage` on cross-site setup; no consent banner or analytics yet. |
| Error monitoring | P1 | `[ ]` | Worker errors are logged to Cloudflare only; no external alerting. |
| Accessibility review | P1 | `[ ]` | Not done. |
| Sound and animation settings | P2 | `[ ]` | Not built. |
| Final program completion browser check | P1 | `[ ]` | Run one program through to the final assessment and check the before/after comparison on the live site. |

## Known limits to tell the user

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
