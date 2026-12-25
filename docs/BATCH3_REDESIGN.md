# Phase 5 Batch 3 — Premium authenticated application redesign

Date: 25 December 2026. Status: **implemented and locally checked; visual audit partly complete.** Batch 3 is not declared 100% complete because secondary screens and most engine variants were not reviewed one by one as screenshots.

## Scope delivered

- New app-wide design layer: `src/appTheme.css`, imported after `src/styles.css` in `src/main.jsx`.
- New original line-icon set: `src/Icon.jsx` (inline SVG, no icon library).
- Premium authentication layout: `src/AuthPages.jsx` (`AuthShell` split screen with brand panel, benefits, trust note; login, register and reset pages share it). All field names, placeholders, button labels and routes stay the same.
- Dashboard and game presentation: `src/pages.jsx`.
  - App shell: glass top bar, pill navigation, brand wordmark, icon avatar.
  - Dashboard: gradient hero ("what to train today"), prominent **Start training**, **See today's plan**, **Skill check**; real streak card; plan card with "Why this plan" note and up-next workout; brain note; weakest-skill drill; brain-at-a-glance; collections and continuation links. All values come from the existing real derived data (`derived.plan`, `summary`, `skillStats`).
  - Game page: engine-specific accent colour by skill (`data-skill`), stat cards, intro drill card, **new 3-2-1 countdown** before play, structured play card, celebratory results card with trophy badge, new-best styling.
  - Library, analytics, progress, account, assessments and secondary pages inherit the new cards, labels, inputs, buttons, pills, tabs and shadows.
- Onboarding: `src/extraPages.jsx` markup is unchanged (10-step flow and all selectors preserved). `appTheme.css` restyles it as a focused gradient-topped setup card with progress bar, larger headings, chips, cards and option buttons. Birthdate remains optional; final questions keep "Skip remaining questions".

## Design system

- Font: Inter (400–800) with Fraunces italic for the auth hero emphasis, matching the public landing page.
- Colours: ink `#0F172A`, violet accent `#6D28D9` / `#7C3AED`, cyan `#0891B2`, amber `#D97706`, emerald `#059669`, soft surface `#FBFAFF`, border `#E7E4F1`. Deep indigo-to-teal gradients for the dashboard hero, auth panel and completion states.
- Shape: 22px cards, 28px hero, pill buttons and chips, 12–16px inputs, soft layered shadows; dark-theme tokens retained.
- Spacing: 1180px content measure, 20px grid gaps, 24–34px card padding on desktop; tighter 14–18px mobile padding.
- Motion: hover lift for cards and buttons, countdown pop, answer feedback pop/shake, result card rise and badge pop, bar transitions; all reduced under `prefers-reduced-motion`.
- Feedback: green/red answer states, accessible focus rings, contrast-checked text colours (axe checks on main pages pass).

## Gameplay and onboarding improvements

- Every engine sits in a consistent play surface with a rounded progress strip, larger touch targets, hover lift, green/red feedback animation, focus rings, and a skill-specific accent (attention cyan, speed amber, reasoning emerald, social rose, memory indigo, default violet).
- Exercise intro has clearer section markers, a bigger Start drill primary action and a looping demo box.
- New keyboard/timer-safe countdown (3-2-1-GO, about 1.5 s) between intro and engine mount; runs before the round key is created, so no scoring logic changes.
- Results screen has a trophy badge, large score, clear personal-best state and the existing next-step actions and disclaimer.
- No engine, scoring, adaptive difficulty, anti-repetition, assessment, personalization or API logic was changed. Only the recent-item cloud save timer was changed from a fixed 5-second window to a per-item 5-second debounce, so a drill that lasts over 5 seconds still batches all its item keys into one save (found by the full E2E gate). `GamePage` only adds `data-skill`/`data-engine`, classes, icons, and the countdown phase.
- Onboarding keeps the existing logic and 10-step structure (required by automated journey tests); visual hierarchy, progress and controls are rebuilt in CSS.

## Screens covered by the new system

Dashboard; daily plan and workout pages (shared cards/buttons); exercise library; game intro, countdown, play and result (all 16 engines use the new engine wrapper/feedback CSS); assessments and results (shared shell/cards/buttons); progress and analytics; skill profile; recommendations; achievements; onboarding; account settings; premium page; navigation, loading/empty/error states (shared classes); login, registration and password reset.

## Screenshots

Before: `screenshots/before/` (dashboard, library, game intro/play, progress, analytics, account, login, onboarding at desktop/mobile).

After: `screenshots/after/` includes:
- `dashboard-desktop.png`, `dashboard-mobile.png`, `dashboard-375.png`, `dashboard-430.png`, `dashboard-768.png`, `dashboard-1024.png`, `dashboard-1440.png`, `dashboard-1920.png`
- `game-intro-desktop.png`, `countdown-desktop.png`, `game-play-desktop.png`, `game-result-desktop.png`, `game-intro-mobile.png`
- `onboarding-desktop.png`, `onboarding-mobile.png`
- `login-desktop.png`, `register-desktop.png`, `register-mobile.png`, plus login/register responsive shots at selected widths
- `library-desktop.png`, `library-mobile.png`, `progress-desktop.png`, `analytics-desktop.png`, `analytics-mobile.png`, `account-desktop.png`, `assessment-desktop.png`

Visually inspected after screenshots: dashboard desktop/375/768/1920, game intro/countdown/play/result desktop, login desktop, register mobile, onboarding desktop/mobile, library desktop, analytics desktop. Fixes made from that review: auth back-link overlap, onboarding footer divider selector, mobile nav wrapping, logo alt text for accessibility tests.

Not visually inspected one by one: every secondary screen at every width, pre/post-question assessment result screens, premium page, achievements, and all 16 engine boards. They share the new CSS layer and automated layout/accessibility checks pass, but they still need a human screenshot pass before Batch 3 is declared complete.

## Automated verification (local)

- Web unit tests: 185 passed (17 files).
- API tests: 71 passed (3 files) — see run below.
- Production build passes (chunk-size warning remains, pre-existing).
- Browser checks run locally on changed areas:
  - Use of `node e2e/run.mjs ... --project=desktop-chromium`:
  - `landing.spec.js`: 6 passed.
  - `layout.spec.js`, `accounts.spec.js`, `accessibility.spec.js`, `antiRepeat.spec.js`: passed after fixing empty logo alt text; one transient login error and one anti-repeat wait race were re-run and passed.
  - Custom Playwright width audit: 54 URL/width combinations at 375, 430, 768, 1024, 1440, 1920 px; zero horizontal-overflow failures. Main pages pass 320px overflow and axe checks in `accessibility.spec.js`.
- Full browser regression suite (all specs, desktop + mobile): GitHub Actions run `51712200879` succeeded on `228f238` (68 E2E tests passed after the recent-item batching fix). Deployment and live check details are in `DEPLOY.md`.

## Known limits and outstanding work

- Not all secondary screens/engine variants have been reviewed visually screen by screen.
- Onboarding still has 10 steps because automated account journey tests expect "Step 1 of 10" and the full sequence; a shorter flow needs test and product changes together.
- No human screen-reader, physical-device or manual keyboard-only pass.
- Payments remain disabled; Stripe not activated.
- Readiness estimate is a development estimate, not independent launch validation. Raised from 93% to **95%** for the authenticated redesign progress, not to 100%: outstanding items remain visual audit of all screens/engines, onboarding step reduction decision, legal review, real Stripe test-mode validation and manual accessibility/device testing.
