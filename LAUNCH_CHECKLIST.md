# WIASTRO Mind Trainer — launch checklist

Status of every item between the current code and a launch-ready product.
Last updated: 24 December 2026.

Legend: `[x]` done and checked · `[~]` partly done · `[ ]` not done.

## Phase 1 — Backend and cloud accounts

| Item | Status | Notes |
|---|---|---|
| Cloudflare Worker API | `[x]` | `worker/src/index.js`, dev deployed at `wiastro-api.chasetomseth.workers.dev` |
| D1 database and migrations | `[x]` | `worker/migrations/0001_init.sql`; dev and production databases created; dev migrated |
| Separate dev and production environments | `[x]` | `worker/wrangler.toml`; production config prepared, not deployed |
| Registration and login | `[x]` | PBKDF2-SHA256 (100,000 iterations), HttpOnly cookie or bearer token |
| Session management | `[x]` | Random tokens, hashed in D1, 30-day expiry, revoked on logout / reset / delete |
| Email verification | `[~]` | Tokens, routes and UI are done and tested. Real email needs `RESEND_API_KEY` (not set yet) |
| Password reset | `[~]` | Same: flow works; real email needs the Resend key |
| Account settings and name editing | `[x]` | `/app/account` |
| Password change | `[x]` | Signs out all other sessions |
| Account deletion | `[x]` | Password check, removes user, sessions, tokens, progress |
| Data export | `[x]` | JSON download from `/app/account` |
| Remove demo accounts and admin credentials | `[x]` | Seeded accounts and seed history removed from the code |
| Roles | `[x]` | `user` / `admin`; admin list and plan/role update routes; promote by SQL (see DEPLOY.md) |
| Per-user cloud storage | `[x]` | One versioned progress document per user in `user_data` |
| Cross-device sync | `[x]` | Checked in the browser on the preview site: register, reload, setup, one drill saved to D1 |
| Conflict handling | `[x]` | Save with version; `409` carries the server copy; app re-saves newest local changes |
| Local progress migration | `[x]` | Old `wiastro_data_v1:<email>` progress imports once on first sign-in |
| Rate limiting on auth routes | `[x]` | Per-address limits in `rate_limits` |
| Automated backend tests | `[x]` | 31 tests in `worker/test/api.test.js` (real Worker + D1) |
| Automated frontend tests | `[~]` | 14 tests for the API client and migration helper; no UI component tests yet |
| Admin dashboard | `[ ]` | API routes exist; no admin screens yet |

## Phase 2 — Fix existing functionality

| Item | Status | Notes |
|---|---|---|
| 126 exercises playable on 16 engines | `[x]` | Verified earlier; no change in this phase |
| Account name edit in the app | `[x]` | Done in Phase 1 |
| Premium self-toggle removed | `[x]` | Premium page now says card payments are not open; no fake activation |
| Workouts "Today's balanced set" built from history | `[ ]` | Still a fixed list; "Begin today's set" opens only the first game |
| Personalize answers that are stored only (reminder, days per week, sleep, movement) | `[ ]` | Not used by training yet |
| Reminders are sent | `[ ]` | Needs email or push work |
| Normal session field names | `[ ]` | Still local short names; fit-test rows use live names |

## Phase 3 — Adaptive training engine

| Item | Status | Notes |
|---|---|---|
| Adaptive level inside a session | `[x]` | Existing engine |
| Weakness-driven daily plan with reasons | `[x]` | Existing plan builder |
| Plateau detection | `[ ]` | |
| Explain every recommendation in more depth | `[~]` | One-line reasons exist |
| Weekly and monthly plans | `[ ]` | |

## Phase 4 — Cognitive assessments and scoring

| Item | Status | Notes |
|---|---|---|
| Fit test, Trail Making, span, digit symbol, test report | `[x]` | Existing |
| Assessment results stored per user in the cloud | `[x]` | They are part of the progress document |
| Validated scoring and IQ / brain-age claims | `[ ]` | Do not add IQ or clinical claims without validation |

## Phase 5 — Specialized training programs

| Item | Status | Notes |
|---|---|---|
| 12 structured programs with before/after assessments | `[ ]` | Not built; Programs tab is text only |

## Phase 6 — Advanced personalized coach

| Item | Status | Notes |
|---|---|---|
| Coach gated to Premium on the server | `[~]` | Plan is set by admin; the coach itself still runs in the browser |
| AI coach | `[ ]` | Needs an AI service key and a server route; current coach is rule-based |

## Phase 7 — Real-world cognitive training

| Item | Status | Notes |
|---|---|---|
| Names and faces, tips, schedules, conversation recall exercises | `[ ]` | Not built yet |

## Phase 8 — Payments and subscriptions

| Item | Status | Notes |
|---|---|---|
| Stripe checkout, portal, cancellation | `[ ]` | `users.plan` is ready for a server-side upgrade |
| Trial management and entitlements | `[ ]` | |

## Phase 9 — Social competition and challenges

| Item | Status | Notes |
|---|---|---|
| Friends, leaderboards, seasonal events | `[ ]` | Tables and API do not exist yet; the rankings page still shows own scores only |
| Server-verified challenge entries | `[ ]` | |

## Phase 10 — Mobile and offline

| Item | Status | Notes |
|---|---|---|
| Progressive web app install and offline support | `[ ]` | No manifest or service worker yet |
| Push notifications | `[ ]` | |
| Native app store builds | `[ ]` | |

## Phase 11 — Final testing and launch

| Item | Status | Notes |
|---|---|---|
| Production Worker deployed | `[ ]` | Waiting for owner approval; see DEPLOY.md |
| Production frontend with cloud API | `[ ]` | `app.wiastro.com` still serves the earlier browser-only build |
| Resend key and verified sender | `[ ]` | Set `RESEND_API_KEY`; sender in `worker/wrangler.toml` |
| Privacy policy | `[ ]` | |
| Terms of service | `[ ]` | |
| Health and performance disclaimers page | `[~]` | Short disclaimer text on Discover; no dedicated page |
| Cookie and analytics consent | `[ ]` | |
| Error monitoring | `[ ]` | Worker errors are logged; no external monitoring yet |
| End-to-end browser tests (Playwright) | `[ ]` | Manual browser checks done for this phase |
| Accessibility review | `[ ]` | |
| Sound and animation settings | `[ ]` | |

## Known limits to tell the user

- Real email delivery is off until `RESEND_API_KEY` is set. In production with no key,
  verification and reset links are only written to the Worker log.
- On the dev preview the app and the API are on different sites (`pages.dev` and
  `workers.dev`), so the session token is kept in `localStorage` and sent as a bearer
  header. On a same-site production setup (`app.wiastro.com` + `api.wiastro.com`), the
  HttpOnly cookie is used instead.
- `app.wiastro.com` and the GitHub Pages copy were not changed in this phase. They still
  run the earlier browser-only build.
