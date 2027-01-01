# Accessibility review — WIASTRO Mind Trainer

Review date: 24 December 2026. Target: WCAG 2.2 AA where it applies to a browser game app.
Scope: React frontend (`src/`), login/register, public legal pages, app shell, core pages, game shell.
Automated checks: `e2e/accessibility.spec.js` (Playwright + axe-core) on desktop 1440×900 and mobile 390×844, plus a 320 px overflow pass.

## 1. Summary

| Area | Status | Evidence |
|---|---|---|
| Visible focus ring on all controls | Done | Global `:focus-visible` rule in `src/styles.css` (3 px outline, offset 2 px). Flag color: `#1d4ed8` on light (6.7:1 on white) and `#fbbf24` on dark (11.5:1 on dark background). Playwright test checks the focused nav link has an outline. |
| Skip link | **Done** | `.skip-link` CSS in `src/styles.css`; `<a className="skip-link" href="#main-content">` added first in `AppLayout` (`src/pages.jsx`), and `<main id="main-content" tabIndex={-1}>` added. Both desktop and mobile skip-link tests pass. |
| Keyboard navigation | Partly | Forms can be filled and submitted by keyboard (tested on login). Main nav, buttons, tabs, planner cells and Go/No-Go (Space/Enter, fixed in Phase 2) are keyboard reachable. Canvas Target Tracker is pointer/tap only; game time limits can make some drills hard with assistive tech. |
| Accessible names for controls | Done for scanned pages | Playwright checks every visible link, button and `[role=button]` on 7 pages has a name. Axe finds zero serious/critical on login/register and the 7 pages (one known password-toggle issue tracked below and excluded in the scan). |
| Form labels | Done | Login and register inputs are wrapped in `<label>` with text. Tested with `getByLabel`. |
| Images have alt text | Done | Logo images have alt text; checked on scanned pages. |
| Headings | Done on scanned pages | Exactly one visible `<h1>` on Home, Train, Workouts, Progress, Account, Premium and Privacy. Other pages not all checked. |
| Color contrast (text) | Done for audited pairs | See section 2. Axe color-contrast passes on scanned pages in light theme. |
| Reduced motion | Done | `prefers-reduced-motion: reduce` cuts transitions/animations and shows demo elements as static content. Playwright test checks animations and button transitions. |
| Touch targets | Done for main controls | On screens ≤760 px, buttons, nav links, tabs, chips, theme buttons, password toggle, heart and dropdown rows have a 44 px minimum height. Game option buttons have min-height 48 px. |
| Responsive layout | Done for tested pages | No horizontal overflow at 320 px on Home, Workouts, Progress, Account and Privacy; Playwright layout suite covers 390×844 and 1440×900. Long emails now wrap inside notices; compact grids drop to 2 columns at 420 px. |
| Zoom | Done | `index.html` viewport is `width=device-width, initial-scale=1.0` with no `user-scalable=no` or `maximum-scale`. `-webkit-text-size-adjust: 100%`. |
| Screen-reader landmarks and live feedback | Partly | Auth and legal pages have no `<main>` landmark. Game feedback relies on visible classes and button text; there are few `aria-live` announcements. See section 7. |

## 2. Contrast checks

Ratios computed with the WCAG relative-luminance formula. Normal text needs ≥ 4.5:1, large text and UI parts ≥ 3:1.

| Pair | Before | After |
|---|---|---|
| `--muted #6b6880` on `--bg #f6f4fb` | 4.91 | unchanged (passes) |
| `--muted #6b6880` on card `#ffffff` | 5.36 | unchanged (passes) |
| `--muted #6b6880` on `--accent-soft #efeafc` | 4.56 | unchanged (passes) |
| accent `#6d28d9` on white / `--bg` / accent-soft | 7.10 / 6.51 / 6.04 | unchanged (passes) |
| white on accent `#6d28d9` (primary buttons, pills, active chips) | 7.10 | unchanged (passes) |
| dark `--muted #a39fbb` on dark bg / card | 7.55 / 6.95 | unchanged (passes) |
| dark accent `#a78bfa` on dark bg / accent-soft | 7.08 / 5.44 | unchanged (passes) |
| dark primary text `#140f24` on accent `#a78bfa` | 6.87 | unchanged (passes) |
| Error text `#b91c1c` on `#fef2f2` | 5.91 | unchanged (passes) |
| **Go signal: white on `#22c55e`** | **2.28 (fail)** | **white on `#15803d` = 5.02** (`--go`) |
| **No-Go signal: white on `#ef4444`** | **3.76 (fail for 18 px bold)** | **white on `#b91c1c` = 6.47** (`--nogo`) |
| **Heart favorite in dark mode: `#e11d48` on `#191627`** | **3.77** | **`#fb7185` on dark card = 6.58** |
| **Feedback buttons in dark mode: `#f4f2fb` (ink) on `#dcfce7` (good) / `#fee2e2` (bad)** | **1.01 / fail** | **`#dcfce7` on `#14532d` = 8.30; `#fee2e2` on `#7f1d1d` = 8.20** |
| **Dark error box: light text on light red** | fail | **`#fecaca` on `#450a0a` = 11.16** |
| **Tag in dark mode: ink on accent-soft** | light scheme only | **`#f4f2fb` on `#2a2342` = 13.36** |
| Focus ring light `#1d4ed8` on white / bg | none | 6.70 / 6.14 |
| Focus ring dark `#fbbf24` on `#0f0d17` | none | 11.54 |
| Skip link: white on `#14121c` / dark card text | new | 18.53 / 15.98 |

Brand purple values were not changed. Only the failing game-signal and dark-mode feedback colors were darkened or overridden.

## 3. Keyboard notes

- Global focus ring uses `:focus-visible`, so mouse clicks stay clean and keyboard focus is visible.
- Login/register: Tab order is Name (register) → Email → Password → Show password → submit; Enter submits. Legal links are reachable links.
- Skip link (once JSX lands): first Tab shows the link at top-left, Enter moves focus to `#main-content`.
- Main nav is native links; tabs are buttons; planner grid cells support Enter and Space; Go/No-Go accepts Space and Enter.
- Not keyboard playable: Target Tracker (canvas; pointer or touch only). This is a known limit for a moving-dot visual task.

## 4. Screen reader and ARIA notes

- Images (`logo.png`) have alt text. Decorative emoji sit beside text labels.
- Aim buttons use `aria-label` on the heart; theme buttons have `aria-label` “Light theme”/“Dark theme”; the account button has a readable name.
- Feedback messages from the sync banner use `role="status"` / `role="alert"`.
- Public legal pages use `<header>`, `<section>` and heading levels; they do not use `<main>` yet (see section 7).
- No audio cues exist in the games, so no audio-only information is lost. No screen-reader-specific alternative for canvas or timed visual tasks exists yet.

## 5. Reduced motion

`@media (prefers-reduced-motion: reduce)` sets animation and transition duration to `0.001ms`, removes scroll smoothing and button transforms, and turns looping demos into static blocks. Demo content is kept visible (`opacity: 0.9`, N-back cards placed in normal flow) so nothing disappears. The Playwright test emulates `reducedMotion: 'reduce'` on a game intro page and checks that no element still runs an animation over 0.01 s and button transitions are near zero.

## 6. Mobile and touch

- Viewport tested at 1440×900, 390×844 and 320×700. No sideways scroll on tested pages at 320 px.
- At ≤760 px: buttons, small buttons, nav links, tabs, chips, theme buttons, account button, password toggle, dropdown rows and back links have a 44 px minimum height. `.optionbtn` is at least 48 px tall at all sizes. `.heart` and `.showbtn` are at least 44×44 px on mobile.
- Game boards use fluid widths (`width: min(100%, …)`), so tiles grow with the screen. Canvas scales to `max-width: 100%`.
- Cards allow horizontal scrolling only inside the card if a table is wider than the phone.

## 7. Open fixes for the main agent (JSX outside `src/styles.css`)

1. **Skip link and main landmark — required for the skip-link test to pass.**
   File: `src/pages.jsx`, `AppLayout()` around line 64–104.
   - Add this as the first child of `<div className="shell">` (before `<header>`):
     `<a className="skip-link" href="#main-content">Skip to main content</a>`
   - Change `<main className="content">` to `<main id="main-content" className="content" tabIndex={-1}>`.
   The `e2e/accessibility.spec.js` test “skip link is first in tab order and moves focus to main content” expects exactly this markup.
2. **Password toggle name mismatch (axe serious, WCAG 2.5.3 Label in Name).**
   File: `src/AuthPages.jsx`, the `.showbtn` button around line 80.
   - The visible text is “Show” while `aria-label` is “Show password”, and axe flags `label-content-name-mismatch`.
   - Fix: use visible text “Show password” / “Hide password” and remove the mismatch, e.g.
     `<button type="button" className="showbtn" onClick={...}>{show ? 'Hide password' : 'Show password'}</button>` (keep a wider right padding if needed).
   - After this, remove `.exclude('.showbtn')` from `axeSerious()` in `e2e/accessibility.spec.js`.
3. **Landmarks on auth, legal and App pages.**
   - `src/AuthPages.jsx` `AuthShell`: wrap the auth content in `<main>` (or give the left hero/main card a `<main>`).
   - `src/LegalPages.jsx` `LegalShell`: the inner `<div className="page">` should be `<main id="main-content" className="page">`.
   - `src/pages.jsx` AppLayout footer: add `<LegalFooterLinks compact />` from `LegalPages.jsx` so the in-app footer links to the legal pages too.
4. **Error announcements.** `src/AuthPages.jsx` error `<div className="error">` in LoginPage and ForgotPasswordPage should have `role="alert"` so screen readers announce failed login/reset messages.
5. **Game live feedback.** In `src/games.jsx`, consider adding `aria-live="polite"` to the HUD/trial bar and exposing whether the last answer was correct in text (for example a short status line), so screen-reader users get the same feedback as the green/red styling. Planner cells already support keyboard; verify the Go/No-Go area keeps `role="button"`, `tabIndex={0}` and Space/Enter when pause is added.
6. **Pause control (main agent adding).** Give the pause/resume button `aria-pressed` or a clear changing label (“Pause drill” / “Resume drill”) and move focus to the pause dialog when it opens, returning focus to Resume on close.

## 8. Known limits

- Target Tracker canvas (moving dots) has no keyboard equivalent.
- Timed games and reaction-time tasks are not fully usable with a screen reader. Instructions and scoring are available as text before the start.
- No audio cues or sound settings.
- Axe `moderate` findings (such as missing `<main>` landmarks on some screens or heading-order suggestions) are not gated as failures yet. Only serious/critical violations fail the scan.
- Dark theme contrast was audited by calculation and dark-mode CSS overrides; axe scans in the test suite run in the default light theme only.
- A dedicated screen-reader pass (NVDA/VoiceOver) has not been done. This is a manual launch-readiness item.

## 9. Files changed in this pass

- `src/styles.css`: focus-visible rings, skip-link, sr-only, reduced-motion block, contrast overrides (Go/No-Go, dark feedback, dark heart, dark error), touch-target minimums, 320–360 px and break-word safeguards.
- `e2e/accessibility.spec.js`: Playwright + axe-core checks (login/register labels, keyboard, legal links, skip link, focus ring, 7-page scan, 320 px overflow, reduced motion).
- `package.json`, `package-lock.json`: added devDependency `@axe-core/playwright` (`^4.14.1`), which brings `axe-core`.
- `ACCESSIBILITY.md`: this file.

## 10. How to run

```sh
npm run test:e2e -- e2e/accessibility.spec.js --reporter=line
npm run test:e2e -- e2e/accessibility.spec.js --project=desktop-chromium --reporter=line
npm run build
```

Status after main-agent fixes (24 December 2026): **10 of 10 project cases pass** across desktop and mobile. The skip link was added to `AppLayout`, the password toggle now uses visible text "Show password" / "Hide password" with no aria-label mismatch, `.showbtn` is no longer excluded from the axe scan, auth error messages use `role="alert"`, and the auth panel is a `<main>` landmark. Axe scans of login/register and 7 pages pass with zero serious or critical violations. The remaining open work is manual screen-reader testing, an audio/text alternative for the canvas Target Tracker, and physical touch-device testing; these are listed below and in `LAUNCH_CHECKLIST.md`.


## Phase 4 update (24 December 2026)

- **Canvas Target Tracker alternative:** added a no-motion "still mode" inside the tracker engine (`src/games.jsx`). It uses no canvas and no animation: spot buttons are highlighted briefly, the status is announced through an `aria-live` region, and the player picks a labelled spot. It can be toggled with "Switch to still mode (no motion)" and turns on automatically when `prefers-reduced-motion: reduce` matches. Switching restarts the drill. The moving-dot canvas stays available and keeps its `role="img"` label that points to still mode.
- **Keyboard:** Go/No-Go accepts Space/Enter; planner cells accept Enter/Space and the arrow pad is keyboard reachable; option buttons are native buttons; still mode is fully keyboard playable. Automated keyboard tests still pass. Not every timed drill is comfortable to play with assistive technology; time limits are part of the task.
- **Reduced motion:** the existing global reduced-motion CSS plus the automatic tracker still mode.
- **Screen reader / live feedback:** tracker still mode adds an `aria-live` status. Other engines still rely mostly on visible button text and feedback; a manual screen-reader pass has not been done.
- **Small screens and touch:** Playwright runs 390×844 and 1440×900; analytics calendar scrolls horizontally inside its card, trend rows stack under 640 px, and the 44 px mobile target rules are unchanged.
- **Still not done:** manual screen-reader testing, physical iOS/Android device testing, and an accessibility audit by a specialist. Do not claim these as done. See `docs/EXERCISE_QUALITY.md` for the browser coverage that actually ran.

## Phase 11 Gate 7 update (1 January 2027)

- Automated emulation on the local preview build (not deployed) covered the new mobile dashboard, five-link navigation, admin-only moderation entry and guided onboarding tour: 320 px to 1920 px widths, portrait and landscape phones, tablets and desktop, reduced motion, keyboard order, focus trap in the tour dialog, axe WCAG A/AA scans (0 serious/critical), unnamed controls and throttled network. Full results: `docs/phase11-evidence/gate7-emulation-mobile-a11y.md`.
- Fixed from this pass: short landscape screens now show the tour card centered without a spotlight (the card used to cover the target); mobile tour launch buttons are 44 px high; footer legal links and card header links are at least 32 px high; small uppercase labels on mobile are slightly larger.
- Physical device: the owner reported that TalkBack reads the production dashboard clearly on a physical Samsung Galaxy. This is a manual check of the production dashboard only; it did not cover the new tour or the remaining Gate 7 pages. On 1 January 2027 the owner deferred the remaining manual TalkBack and physical-device testing. These tests are recorded as deferred, not passed.
- Follow-up (1 Jan 2027): the guided tour accessibility test now runs in Playwright (`e2e/accessibility.spec.js`) on desktop and mobile Chromium, and the new-feature script passed in Microsoft Edge 143 and Firefox 162 with 0 serious/critical axe findings. See `docs/phase11-evidence/gate7-cross-browser.json`.
- Still untested: Safari (macOS/iOS) and Edge on Windows/macOS. Free options were tried on 1 January 2027 (Edge 143 and Firefox 162 on Linux passed; local WebKit cannot launch without missing graphics/GStreamer libraries and root; no macOS/Windows devices here; no paid service used). Risks are documented in `docs/phase11-evidence/safari-edge-risk-review.md`. Deferred by owner decision on 1 January 2027 (not passed): full physical iOS/Android flows and the full manual screen-reader pass (TalkBack, VoiceOver, NVDA).
