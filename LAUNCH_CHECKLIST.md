# WIASTRO Mind Trainer — launch checklist

Status of every item between the current code and a launch-ready product.
Last updated: 24 December 2026.

Legend: `[x]` done and checked · `[~]` partly done · `[ ]` not done.
Priority: **P0** = launch blocker · **P1** = needed before public launch · **P2** = after launch.

Every item is marked `[x]` only when it has real data, real persistence where needed, automated
tests that check the logic, and, where it is a user flow, a checked run on the live site.

## Phase 1 — Backend and cloud accounts

Production is live at `https://app.wiastro.com` with the API at
`https://wiastro-api-prod.chasetomseth.workers.dev`. The dev API is
`https://wiastro-api.chasetomseth.workers.dev` and the preview site is
`https://preview.wiastro-mind-trainer.pages.dev`.

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Cloudflare Worker API | P0 | `[x]` | Live in dev and production. `/api/health` returns `ok:true`, `env`, `emailConfigured`. |
| D1 database and migrations | P0 | `[x]` | `worker/migrations/0001_init.sql` applied to `wiastro-dev` and `wiastro-production`. |
| Separate dev and production environments | P0 | `[x]` | `worker/wrangler.toml`: top level = dev, `[env.production]` = production; separate workers and databases. |
| Registration and login | P0 | `[x]` | PBKDF2-SHA256 (100,000 iterations). Tested by API tests and in the browser on production. |
| Session management | P0 | `[x]` | Random token, SHA-256 hash in D1, 30-day expiry, revoked on logout, reset and delete. Cookie or bearer header. |
| Email verification | P0 | `[~]` | Routes, tokens, UI, one-use and expiry tests pass. Resend call is tested with a mocked API. **Blocked:** real inbox delivery needs `RESEND_API_KEY` in production; until then the UI hides the verify banner and API returns `503` for resend. **Done when:** a real signup on `app.wiastro.com` gets the email, the link verifies the account and `users.email_verified = 1`. |
| Password reset | P0 | `[~]` | Same as verification. Dev browser run passed (link → new password → old password 401, new password 200). **Done when:** real production email arrives and the reset works. |
| Account settings and name editing | P1 | `[x]` | Checked in the browser on production; survives reload. |
| Password change | P1 | `[x]` | Signs out other sessions; checked in browser; API test covers other-session sign-out. |
| Account deletion | P0 | `[x]` | Checked in the browser on production: password confirm → signed out → login rejected; D1 rows removed. |
| Data export | P1 | `[x]` | JSON export checked via the browser on production: includes account and progress, no password hash. |
| Remove demo accounts and admin credentials | P0 | `[x]` | No seeded users or admin credentials in the code. |
| Roles | P1 | `[x]` | `user` / `admin`; admin list and plan/role routes tested; promote by SQL (DEPLOY.md). |
| Per-user cloud storage | P0 | `[x]` | Versioned JSON progress document per user in `user_data`, 1.5 MB limit. |
| Cross-device sync | P0 | `[x]` | Second browser context signed in and saw the same progress. API test covers a new login reading saved data. |
| Conflict handling (no lost history) | P0 | `[x]` | Compare-and-set save in SQL; 409 returns the server copy; app does a three-way merge (sessions, tests, fit-test runs, reviews, trophies, lessons, articles, decks, coach joined; counters added). Unit tests, two concurrent API save tests, and a live browser test with two devices playing at once passed (3 sessions kept, version 7). |
| Local progress migration | P0 | `[x]` | Full legacy record (sessions, assessments, fit tests, trophies/streak, lessons, articles, cards, decks, coach, settings, preferences, daily plan) imported once on production. Loading state now blocks the first save until import ends, so an empty tab cannot race the import. |
| Rate limiting on auth routes | P1 | `[x]` | Per-address limits in `rate_limits`; login limit covered by test. |
| Automated backend tests | P0 | `[x]` | 37 tests in `worker/test/api.test.js` against real workerd + D1. |
| Automated frontend logic tests | P1 | `[x]` | 26 tests: API client, email sender, local migration, conflict merge. |
| UI component tests | P2 | `[ ]` | No component test runner yet. Browser checks cover the main flows; add a Playwright suite (see Phase 11). |
| Admin dashboard | P2 | `[ ]` | API routes exist; no admin screens. |

## Phase 2 — Fix existing functionality

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| 126 exercises playable on 16 engines | P0 | `[x]` | Verified earlier; no regression in this phase. |
| Premium self-toggle removed | P0 | `[x]` | Plan changes only through admin route or Stripe later; no fake activation. |
| Workouts "Today's balanced set" built from history | P1 | `[ ]` | Still a fixed list; "Begin today's set" opens only the first game. Done when the set uses real saved history and all items can be started. |
| Personalize answers used by training | P1 | `[ ]` | Stored only (reminder, days per week, sleep, movement) — not used by training yet. |
| Reminders are sent | P1 | `[ ]` | Needs email or push work. |
| Plan reason text refreshes after new sessions | P2 | `[ ]` | The daily plan is fixed for the day, so its reason can say "no sessions yet" on a day the player already trained. |
| Normal session field names | P2 | `[ ]` | Local short names remain; fit-test rows use live names; readers handle both. |

## Phase 3 — Adaptive training engine

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Adaptive level inside a session | P1 | `[x]` | Existing engine. |
| Weakness-driven daily plan with reasons | P1 | `[x]` | Existing plan builder; stored in the user's cloud progress. |
| Plateau detection | P2 | `[ ]` | Not built. |
| Explain every recommendation in more depth | P2 | `[~]` | One-line reasons exist. |
| Weekly and monthly plans | P2 | `[ ]` | Not built. |

## Phase 4 — Cognitive assessments and scoring

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Fit test, Trail Making, span, digit symbol, test report | P1 | `[x]` | Existing. |
| Assessment results stored per user in the cloud | P1 | `[x]` | Part of the progress document; preserved by migration and merge. |
| Validated scoring and IQ / brain-age claims | P1 | `[ ]` | Do not add IQ or clinical claims without validation. |

## Phase 5 — Specialized training programs

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| 12 structured programs with before/after assessments | P1 | `[ ]` | Not built; Programs tab is text only. |

## Phase 6 — Advanced personalized coach

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Coach gated to Premium on the server | P1 | `[~]` | Plan is set by admin; the coach itself still runs in the browser. |
| AI coach | P1 | `[ ]` | Needs an AI service key and a server route; current coach is rule-based. |

## Phase 7 — Real-world cognitive training

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Names and faces, tips, schedules, conversation recall | P2 | `[ ]` | Not built yet. |

## Phase 8 — Payments and subscriptions

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Stripe checkout, portal, cancellation | P0 | `[ ]` | `users.plan` is ready for a server-side upgrade; Premium page states payments are not open. |
| Trial management and entitlements | P0 | `[ ]` | Not built. |

## Phase 9 — Social competition and challenges

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Friends, leaderboards, seasonal events | P2 | `[ ]` | No tables or API yet; Rankings page shows own scores only. |
| Server-verified challenge entries | P2 | `[ ]` | Not built. |

## Phase 10 — Mobile and offline

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Progressive web app install and offline support | P2 | `[ ]` | No manifest or service worker yet. |
| Push notifications | P2 | `[ ]` | Not built. |
| Native app store builds | P2 | `[ ]` | Not built. |
| Mobile and desktop layouts | P0 | `[x]` | Checked at 390×844 and 1440×900 on Home, Account, game and Progress pages: no horizontal overflow; screenshots reviewed. |

## Phase 11 — Final testing and launch

| Item | Priority | Status | Completion criteria / notes |
|---|---|---|---|
| Production Worker deployed | P0 | `[x]` | `wiastro-api-prod` version `892b7e63`; health OK; CORS allows `app.wiastro.com`. |
| Production frontend with cloud API | P0 | `[x]` | `app.wiastro.com` serves build `383a16c7` built against the production API. |
| GitHub and live site synchronized | P0 | `[x]` | Routine: test → commit → push `main` → deploy dev/prod → check live. Last release commit in this round: see final report. Rollback steps in DEPLOY.md. |
| Resend key and verified sender | P0 | `[ ]` | Set `RESEND_API_KEY` in Freebuff project secrets, confirm `wiastro.com` is verified in Resend, run `wrangler secret put` (DEPLOY.md). Done when production health shows `emailConfigured:true` and real verify/reset emails arrive. |
| Privacy policy | P0 | `[ ]` | Not written. Needed before public signups. |
| Terms of service | P0 | `[ ]` | Not written. |
| Health and performance disclaimers page | P1 | `[~]` | Short disclaimers in setup and games; no dedicated page. |
| Cookie and analytics consent | P1 | `[ ]` | Session token in `localStorage` on cross-site setup; no consent banner. |
| Error monitoring | P1 | `[ ]` | Worker errors are logged to Cloudflare only; no external alerting. |
| End-to-end browser checks | P0 | `[x]` | Run on the live production and preview sites; results in `E2E_TEST_REPORT.md`. |
| Repeatable Playwright test suite in the repo | P2 | `[ ]` | Current browser checks were run from the workspace browser; add `npm run test:e2e` with Playwright before rapid feature work. |
| Accessibility review | P1 | `[ ]` | Not done. |
| Sound and animation settings | P2 | `[ ]` | Not built. |

## Known limits to tell the user

- **Email delivery is off in production until `RESEND_API_KEY` is set.** The app hides the
  verification banner and reset form, and reset/resend reply `503`. Login, sync, export and
  delete work. Dev (and the preview site) work without a key: the link is shown in the page.
- On cross-site setups (`app.wiastro.com` → `workers.dev`, and preview → dev Worker), the
  session token is kept in `localStorage` and sent as a bearer header, because browsers block
  cross-site cookies there. Replacing the Worker URL with `api.wiastro.com` on the same zone
  would let the HttpOnly cookie do the work alone.
- `app.wiastro.com` and the Cloudflare Pages project use the same site origin; the GitHub
  Pages mirror is a separate copy built against the **dev** Worker.
- Rollback for the frontend is the Cloudflare Pages dashboard; the deployment before the first
  cloud release is `40e595f8-925f-42ea-8463-2fecf45853af` (old browser-only build). Worker
  rollback and D1 Time Travel commands are in `DEPLOY.md`.
