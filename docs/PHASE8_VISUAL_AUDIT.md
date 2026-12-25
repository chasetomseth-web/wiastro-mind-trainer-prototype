# Phase 8 visual and gameplay audit

Date: 25 December 2026. Scope: all 16 game engines at desktop (1440 × 900) and mobile (390 × 844) on the deployed production site, using a throwaway account that was deleted after capture. This is a screenshot and code review in headless Chromium. It is not a physical-device, Safari/WebKit, Edge or screen-reader test.

## Evidence

- Playwright capture script: `scripts/phase8-engine-screens.mjs` (starts each engine, captures the intro and play screens, deletes the account).
- Per-viewport run records: `docs/phase8-evidence/engine-screens-desktop.json`, `docs/phase8-evidence/engine-screens-mobile.json` (16/16 engines started, 0 page errors, cleanup delete 200 each).
- Final contact sheets:
  - `screenshots/phase8/contact-sheet-16-engines-desktop.png`
  - `screenshots/phase8/contact-sheet-16-engines-mobile.png`
- Individual final captures: `screenshots/phase8/engines/<nn>-<slug>-<desktop|mobile>-<intro|play>.png` (64 files).
- Before-and-after for the mobile game start screen:
  - Before: `screenshots/phase8/before-mobile-game-intro.png`
  - After: `screenshots/phase8/after-mobile-game-intro.png`
- Phase 7 contact sheets remain as the earlier baseline: `screenshots/phase7/contact-sheet-16-engines-desktop.png`, `screenshots/phase7/contact-sheet-16-engines-mobile.png`.

## What was reviewed

For every engine (Mental Math, Speed Match, Rule Switch, Visual Search, Sequence Logic, Verbal Analogies, Mental Rotation, Emotion Recognition, Impulse Control, N-Back Challenge, Target Tracker, Go No-Go, Memory Matrix, Memory Match, Sequence Recall, Route Optimizer):

- Start screen: back link, skill and engine tags, title, summary, three stat cards, looping demo, "How this drill works", "How to play", "How scoring works", skills trained, Start drill button.
- Play screen: top helper line, Pause / Restart / Exit controls, trial bar, scoring HUD, response area, touch targets, footer.
- Consistency: shared card shell, type scale, spacing, accent colour per skill, feedback states, and the 44 px minimum mobile control height in `src/styles.css`.
- Phase 7 captures also cover the completed-session screen (`screenshots/phase7/gameplay-result-desktop.png`, `drill-result-desktop.png`).

## Findings and fixes

| # | Finding | Status | Change |
|---|---|---|---|
| 1 | On a 390 px phone the three game stat cards wrapped as two cards plus one orphan card, leaving uneven empty space on every engine start screen. | Fixed | `.gamepage .statgrid.game-stats` now uses three equal columns on screens up to 760 px, with smaller labels and values. Files: `src/pages.jsx`, `src/styles.css`. Before/after screenshots above. |
| 2 | The "Verify your email address" banner let a long address break the sentence and wrap the Send again button into the text. | Fixed | Banner now uses a wrapping flex row (`.verify-notice`) with a separate text span and button. Files: `src/pages.jsx`, `src/styles.css`. Visible in the after screenshot. |
| 3 | Personal-best result copy read "That is +1 personal best beaten." | Fixed | Now reads "You set a new personal best." File: `src/pages.jsx`. No test depended on the old text. |
| 4 | After the performance split, the loading fallback lost its styles until the app chunk loaded, which caused a visible jump and CLS 0.1385 on dashboard and analytics. | Fixed | Loader styles moved into base `src/styles.css`. Measured CLS is now 0 on every audited page (see `docs/PHASE8_PERFORMANCE.md`). |
| 5 | Nine exercise titles promised a different engine (photo faces, memory-palace method, audio, 3D shapes, synonym-only bank). | Fixed | Display names and matching instruction keys changed, slugs unchanged. See `docs/PHASE8_CONTENT_REVIEW.md`. |

No scoring formula, game rule, engine timing, level transition, touch input handler or completion flow was changed.

## Quality assessment

- **Visual consistency:** all engines share the same page frame, skill-coloured accents, stat cards, helper text and Pause / Restart / Exit row. No engine had a broken layout or overflow at either size.
- **Instructions and scoring:** every engine shows its own variant instruction, numbered how-to-play steps and per-engine scoring notes; the shared rule about level progression is stated on the start screen.
- **Start and completion screens:** start screens show a looping demo, real session length and skills trained. The completion screen shows score, accuracy, level, personal best and honest limits. Copy polish applied.
- **Feedback and difficulty:** correct/wrong states use green/red surfaces in light and dark mode; levels advance on two correct answers and show in the HUD. No engine needed a change.
- **Touch and spacing:** response controls use at least 44 px height on mobile; option and grid targets are larger. Pause/Restart/Exit and navigation meet the 44 px minimum on phones.
- **Enjoyment and polish:** the daily-plan, dashboard, library, assessment, analytics and gameplay flows use the same Batch 3 design language. No redesign was made.

## Limits

- Screenshots are headless Chromium at 1440 × 900 and emulated mobile 390 × 844. No physical iOS or Android device was used.
- WebKit/Safari and Edge are not covered. Firefox automated specs passed in Phase 7; see the Phase 8 regression section.
- Manual screen-reader review and a full WCAG audit are still open (`ACCESSIBILITY.md`).
- Target Tracker still has no audio/text alternative beyond the existing "switch to still mode" control.
- Some exercises still share one engine behaviour. That is documented in `GAME_AUDIT.md` and is not changed in this phase.
