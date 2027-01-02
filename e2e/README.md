# End-to-end browser tests

Playwright tests that run the real app in a browser against the real local stack:
Cloudflare Worker + local D1 (`wrangler dev` on port 8787) and the Vite dev server
on port 3000 (which proxies `/api` to 8787). No mocks and no fake accounts: every test
registers its own account with a unique `e2e.*@example.com` address.

## Run locally

```sh
npm ci
npx playwright install --with-deps chromium firefox   # first time (installs browsers and OS libraries)
npm run test:e2e                             # starts the local API + Vite, then runs all projects
node e2e/run-firefox.mjs e2e/accounts.spec.js e2e/onboarding.spec.js e2e/phase3.spec.js e2e/completion.spec.js  # selected Firefox checks
npm run test:e2e -- e2e/accounts.spec.js     # one file
npm run test:e2e -- --project=desktop-chromium
npm run test:e2e -- --headed --debug         # interactive debugging
npm run test:all                             # vitest web + API + Playwright
FULL_PROGRAM=1 npm run test:e2e -- e2e/program-full.spec.js --project=desktop-chromium --reporter=line
                                             # opt-in full program completion (about 7.5 minutes)
```

`playwright.config.js` starts both servers itself (`npm run db:migrate:dev && npm run api:dev`
and `npm run dev`). It reuses servers that are already running locally and always starts
fresh ones on CI. The local Worker runs with `ENVIRONMENT=dev`, so verification and reset
links are shown in the UI and returned by the API. No real email is sent.

Reports: `playwright-report/index.html` after a run; traces and screenshots of failures
are in `test-results/`. Both folders should be git-ignored.

### Sandboxes without root

`npx playwright install-deps chromium` needs root. If the browser's shared libraries were
extracted to `/tmp/pwlibs` (with a fontconfig file at `/tmp/pwfonts/fonts.conf`),
`e2e/run.mjs` adds them to `LD_LIBRARY_PATH` and `FONTCONFIG_FILE` automatically, so
`npm run test:e2e` still works. On normal machines and CI this is skipped.

## What is covered

| File | Project | Checks |
|---|---|---|
| `accounts.spec.js` | desktop + mobile | Register → verify email with dev link → 10-step setup → reload stays signed in → log out/in; duplicate email and wrong password errors; password reset with dev link (old password rejected, new password works); change name and password; delete account (login rejected, email can register again with empty progress) |
| `progress.spec.js` | desktop + mobile | Full 12-trial Mental Math session, result card, export from the server contains the session, reload keeps session count and best score, analytics lists the game; console errors and failed requests must be empty |
| `games.spec.js` | desktop only | One representative exercise for each of the 16 engines plays to completion, saves to the cloud and shows one session. Includes console/network error tracking per engine |
| `training.spec.js` | desktop + mobile | Workouts page (dynamic set, 12 programs, empty history); plan workout from `/app/workout?source=plan` starts a multi-exercise session, completes exercise 1, auto-advances, exits and resumes after reload, skips the rest to a partial summary saved in history; program enroll → initial assessment (3 real drills) → baseline saved → first session unlocked |
| `layout.spec.js` | desktop + mobile | Login and core app pages load with no horizontal overflow and visible navigation on 1440×900 and 390×844 |
| `accessibility.spec.js` | desktop + mobile | Axe scans (WCAG 2.0/2.1/2.2 A/AA serious and critical), labelled login fields and keyboard submit, legal links, skip link moves focus to `#main-content`, visible focus ring, seven-page scan, 320px overflow, reduced-motion behaviour |
| `phase3.spec.js` | desktop + mobile | Honest payment state with no fake checkout, free/Premium locks (10 programs, 10-minute workout cap, locked advanced insights) and free starter program access, pause/resume in a standalone drill, pause/resume in a plan workout, legal links in signup and app footer, reminder consent saves and persists after reload |
| `completion.spec.js` | desktop + mobile | Setup name update, dismissible Home baseline prompt persisted after reload, Account timezone and preferred reminder weekdays saved and exported, failed save recovery banner and manual retry |
| `program-full.spec.js` | desktop only, opt-in | Enroll in Memory Foundations, complete the initial assessment, all sessions and the final assessment, check the before-and-after comparison and completed state after reload. Runs only when `FULL_PROGRAM=1` |

Helpers:

- `helpers.js` — UI setup flow, API-backed account creation (`createReadyUser`), export polling, console/network error tracking. API-created accounts use a unique `CF-Connecting-IP` header so the Worker's register rate limit does not treat all tests as one client.
- `engineHelpers.js` — one player helper per engine (`playOptionEngine`, `playSearchEngine`, `playMatch`, `playSequence`, `playGrid`, `playPlanner`, `playGoNoGo`, `playTrack`, `playNBack`). Each accepts an optional `stopCheck` so the same helper works on a single game page and inside a multi-exercise workout/assessment, where finishing an exercise moves to the next one instead of showing "SESSION COMPLETE".
- `global-setup.js` — clears local `rate_limits` so repeated local runs start clean.
- `run.mjs` — wrapper used by `npm run test:e2e` for the no-root library fallback.

## CI and release gate

- `.github/workflows/deploy.yml`: on push to `main`, job `test` runs `npm ci`,
  Playwright Chromium + Firefox install, local D1 migration, `npm test`, `npm run build`,
  `npm run test:e2e` (desktop + mobile Chromium) and selected Firefox critical flows
  (`accounts`, `onboarding`, `phase3`, `completion`). The GitHub Pages `build` and `deploy`
  jobs depend on `test`, so a broken build or failing browser test cannot go live. The
  Playwright report is uploaded as an artifact on failure.
- `.github/workflows/ci.yml`: the same checks on pull requests and pushes.
- Firefox runs in Linux CI only; Safari/WebKit and Edge are not in the automated CI gate.
  Those, plus real iOS/Android devices and screen readers, still need human or dedicated
  device testing. Read Chromium and Firefox results as automated coverage, not proof for
  other engines or assistive technology.
- Cloudflare (Pages and Worker) is deployed from the workspace, not by GitHub Actions.
  **Release rule:** run `npm run test:all && npm run build` locally before any Wrangler
  deploy. Do not deploy if any unit, API or end-to-end test fails.
- Rollback steps stay in `DEPLOY.md`.

## Skipped tests (reviewed in Phase 10)

All default skips are deliberate project or device coverage choices. They are not ignored failures.

| Where | Condition | Why skipped | Other coverage |
|---|---|---|---|
| `antiRepeat.spec.js` | mobile project | Anti-repetition persistence runs once on desktop to save suite time | Same flow runs on desktop; mobile runs progress/training flows |
| `games.spec.js` | mobile project | The 16-engine sweep runs once on desktop to keep CI time reasonable | Desktop plays all 16 engines; mobile covers other specs and layout |
| `program-full.spec.js` | `FULL_PROGRAM !== '1'` | Opt-in full program completion takes about 7.5 minutes, so it is not in the default gate | Run with `FULL_PROGRAM=1`; shorter program enroll/initial assessment test runs by default |
| `phase9.spec.js` (5 tests) | mobile project | Desktop flows for community/leaderboards/moderation; mobile layout has its own test | Mobile layout test runs on both projects; shared API tests cover the logic |
| `landing.spec.js` (2 tests) | non-desktop project | 320–1920 px viewport sweep and header CTA run once on desktop | Mobile landing tests still run |
| `assessment.spec.js` full check | mobile project | The two-pass 12-skill check is long and runs once on desktop | Desktop runs the full check; the phone layout test runs only on mobile |

The opt-in full program test was not run in Phase 10; the 16-engine sweep and 12-skill check were run on desktop Chromium.

## Notes

- Test accounts collect in the local D1 database (`wiastro-dev`, `.wrangler/state`). This
  is local data only. To reset it, delete `.wrangler/state` and run `npm run db:migrate:dev`.
- The dev verification/reset links use `APP_URL` from `worker/wrangler.toml`
  (`http://localhost:3000`). The tests open the path and query on the test origin so the
  token in `localStorage` stays available across the navigation.
- Mobile runs all specs except the 16-engine sweep; the sweep is desktop-only to keep CI time
  reasonable. Mobile and desktop layout checks, accounts, progress, workouts and programs
  run in both projects.
