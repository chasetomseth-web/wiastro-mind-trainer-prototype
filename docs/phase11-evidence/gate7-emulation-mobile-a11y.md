# Gate 7 — mobile and accessibility testing (emulation) for the new dashboard, navigation and guided tour

Date: 1 January 2027 (updated after the follow-up test pass and the owner decision). Status: **Gate 7 partly tested; manual TalkBack and physical-device tests are deferred by owner decision (1 January 2027) and are not recorded as passed.** Safari and Edge on Windows/macOS are still untested; free testing options were tried and unavailable (see `docs/phase11-evidence/safari-edge-risk-review.md`). This record covers automated browser emulation, cross-browser runs in Microsoft Edge and Firefox, a production-build slow-network check and one owner-reported physical-device check. See section 6 for the follow-up evidence and section 8 for the owner decision.

## 1. What was tested and how

- Environment: local Vite dev preview (`https://pv-3a6c3c20b790-agent37-ede27243-976c-459e-85fe-3a3980d608ee.freebuff.site`) with the local Worker and local D1. No production data or code was changed. Payments stay off.
- Method: cloud Chromium browser with Chrome DevTools-style device emulation (viewport sizes, `Emulation.setDeviceMetricsOverride`, CSS media emulation for `prefers-reduced-motion`, CDP network throttling, keyboard events, axe-core 4.14 WCAG 2.0/2.1/2.2 A/AA scans).
- Test account: throwaway local accounts (`pv.g7.*@example.com`) in the local D1 only. One account was set to `admin` in local D1 for the admin menu/page check and set back to `user` after the check.
- Local Playwright (`npm run test:e2e`) could not launch in this VM because the Chromium shared libraries are missing (for example `libglib-2.0.so.0`). The new `e2e/onboarding.spec.js` (including a new landscape case) was written but not run locally. The same flows were run in the cloud browser.

## 2. Emulation results

| Area | Result | Evidence |
|---|---|---|
| Samsung Galaxy viewport (360×800) | **Pass** | 5 nav links visible on one row, 44 px tall; dashboard and 5 other app pages have no sideways scroll; tour bottom sheet fits (12 px margins); no console errors. |
| Small Android (320×640) | **Pass** | No sideways scroll on `/app`, `/app/games`, `/app/progress`, `/app/account`, `/app/discover`, `/app/coach`; nav links 54 px wide × 44 px tall. |
| Large Android (412×915) | **Pass** | No sideways scroll; nav links 44 px tall; tour and account pages fit. |
| iPhone viewports (375×667, 430×932) | **Pass** | No sideways scroll; 5 nav links visible; tour bottom sheet fits. |
| Tablet (768×1024, 1024×768) | **Pass** | Desktop layout; no sideways scroll; nav on one row. |
| Desktop (1280×800, 1440×900, 1920×1080) | **Pass** | No sideways scroll; tour card sits below or above the target with correct arrow direction; no overlap with the target. |
| Landscape phones (667×375, 740×360, 844×390, 915×412) | **Fixed then pass** | First pass: tour card covered the highlighted target (full overlap on 667×375, 740×360 and 844×390). Fix: on viewports shorter than 460 px the tour card is centered and dimmed with no spotlight. Retest: card inside the viewport (740×360 card 153–573 × 79–281), no spotlight, buttons 44 px. |
| Horizontal overflow | **Pass** | 110 page × viewport combinations (10 app pages × 11 viewports) had `scrollWidth <= innerWidth`; 12 more mobile checks at 320 and 360 px passed. |
| Navigation and buttons | **Pass** | 5 nav links on one row at all widths; Account menu has 7 links for a regular user (8 for admin) each 44–45 px tall; Learn, Community and Community & privacy are in the menu; one primary action on the dashboard (`Start today's training`). |
| Touch target sizes | **Fixed then pass** | First pass found the 7 Account "Guided tours" buttons at 40 px, footer legal links at 19 px and "Open Progress" at 23 px. Fix: tour launch buttons 44 px at ≤760 px; footer links and card header links 32 px minimum. Retest: 44 px and 32 px. Smallest remaining controls are inline text links and the brand link (34 px tall). |
| Text readability | **Improved** | Minimum text size found was 10 px (stat labels, tags) and 10.5–11 px (kicker, footer heading). Mobile labels raised: stat label 11 px, tag 11 px, kicker 11.5 px. Body copy is 13.5–14.5 px on mobile with 1.55 line height. |
| Guided tour — auto start | **Pass** | New user with setup done and `onboarding.completed` false gets the 14-step tour on `/app` after a short delay; step 1 of 14 shows "Your dashboard". |
| Guided tour — positioning | **Pass** | Portrait mobile: bottom sheet, spotlight on target, visible target is above the card (tall targets stay partly behind the card by design). Desktop: card above/below target, no overlap. Short landscape: centered card without spotlight. Arrow direction matched (up/down) on desktop. |
| Tour Next / Back / Skip / Finish | **Pass** | Next advanced all 14 steps and changed page (library, progress, analytics, coach, discover); Back disabled on step 1, returns one step after; Finish on step 14 closed the tour and saved `onboarding.completed=true` with `seen.full.status=finished`; Skip closed the tour; Escape closed it; Settings replay of the Coach and Discover tours worked and saved per-tour status. |
| Tour persistence | **Pass** | After Finish, reload did not restart the tour. Auto-start check reads `onboarding.completed` from synced data; merge test covers cross-device history. |
| Reduced-motion support | **Pass** | With `prefers-reduced-motion: reduce`: tour arrow animation is `none`, spotlight transition is 0.00001 s, progress bar transition cut; existing global reduced-motion rule still applies to the app. |
| Keyboard navigation and accessibility labels | **Pass** | Tab order on mobile: skip link → brand → Account → Home, Train, Discover, Coach, Progress → Send again → Start today's training; all focus rings are `solid 3px`. Tour dialog: `role=dialog`, `aria-modal=true`, labelled by title and description, focus moves into the card, Tab stays inside, Escape closes, ArrowRight/ArrowLeft change step, progress bar has `aria-valuenow` and label. No unnamed controls on Home, Account, Discover, Coach or Library. Axe WCAG A/AA scans: 0 serious/critical violations on Home with the tour open and after closing. |
| Browser console errors | **Pass** | No console errors, page errors or failed requests during tour, navigation, replay, axe, landscape or slow-network runs. |
| Slow mobile network | **Pass with load-time note** | CDP throttling (1.6 Mbps down / 0.8 Mbps up, 150 ms latency, cache off) on the unbundled dev server: first heading at 13.6 s, tour at 14.2 s, 66 resources, 1,878 KB; tour rendered in the right place, Skip worked, no errors or failed requests. This is dev-server data, not a production speed measurement. |
| Admin guard | **Pass** | Regular user: no Moderation link in the Account menu; `/app/moderation` shows "Admin access is required" and no "Moderation dashboard". Admin user (local D1): menu shows Admin · Premium and the Moderation link; `/app/moderation` shows the Moderation dashboard with no overflow. Worker still enforces admin on the API. |

## 3. Physical-device testing (reported by the owner)

- Owner used a physical Samsung Galaxy with TalkBack on the **production** dashboard and reported that TalkBack reads the dashboard clearly. This is manual physical-device screen-reader feedback from the owner. It is not a full Gate 7 screen-reader pass and it did not cover the new (deployed on 1 January 2027) dashboard, tour or the other Gate 7 flows.

## 4. Open Gate 7 items

- **Deferred by owner decision (1 January 2027), not passed:** physical iPhone and physical Android run of the full Gate 7 script, and the full manual TalkBack/screen-reader pass (including the new dashboard, navigation and guided tour). These tests will not be run before launch. The residual risk is accepted by the owner.
- Still untested (not deferred): Safari on macOS/iOS and Microsoft Edge on Windows/macOS. Free options tried on 1 January 2027: Edge 143 and Firefox 162 on Linux passed; local WebKit cannot launch without missing graphics/GStreamer libraries and root; no macOS/Windows devices exist here; free remote-device tiers need an account or paid plan and were not used. Risks: `docs/phase11-evidence/safari-edge-risk-review.md`.
- Local Playwright e2e run where browser shared libraries are available. **Done 1 January 2027** (see section 6.1).

## 5. Checks run after the fixes

- `npm run test:web`: 199 passed in 20 files.
- `npm run test:api`: 92 passed in 4 files.
- `npm run build`: passed.

## 6. Follow-up pass (1 January 2027)

### 6.1 Playwright e2e ran locally
- The VM had no browser shared libraries. They were unpacked into `/tmp/pwlibs` without root, with a font config in `/tmp/pwfonts`. Local Chromium, Firefox and Microsoft Edge then launched.
- `npm run test:e2e -- e2e/onboarding.spec.js`: **8 passed** (desktop and mobile Chromium). Two test-only defects were fixed: the landscape test read `box.top` instead of `box.y`, and step-count selectors matched both the visible count and the screen-reader live region.
- `npm run test:e2e -- e2e/accessibility.spec.js`: **12 passed**, including a new test for the guided tour: axe WCAG A/AA scan with the tour open (0 serious/critical), aria labels, tab trap, arrow keys, Escape and reduced motion.
- `npm run test:e2e -- e2e/onboarding.spec.js e2e/accessibility.spec.js e2e/layout.spec.js` against the production-style build: **24 passed** (desktop and mobile).

### 6.2 Microsoft Edge and Firefox
- Script: `scripts/gate7-cross-browser.mjs`. JSON: `docs/phase11-evidence/gate7-cross-browser.json`.
- Edge 143.0.3650.80 (Linux binary, headless) and Firefox 162.0.1 both passed every check on desktop and mobile viewports: 14-step auto tour, 5 nav links on one row, no sideways scroll on 7 app pages, 44 px tour buttons, settings replay, keyboard arrow/Escape, landscape centered tour card with no spotlight, admin-only moderation hidden and denied for a regular user, 0 serious/critical axe findings with the tour open and on replay, 0 unnamed controls, 0 console errors.
- **Safari: not tested.** There is no macOS or iOS in this VM. Playwright WebKit was installed and its missing libraries were unpacked, but headless WebKit stops with `Could not create EGL display: no supported platform available`. WebKit on Linux is also not Safari. Safari still needs a Mac, an iPhone or a real device cloud service.

### 6.3 Production-style build under slow mobile network and the 13.6 s cause
- Data: `docs/phase11-evidence/gate7-prod-performance.json`. Served the built `dist/` with a temporary local proxy to the local Worker, viewport 360×800, cache disabled.
- Cause of the 13.6 s dev-server time: the Vite dev server sends 66 unbundled requests (1,878 KB). The production build sends 17 requests (449 KB).
- Found and fixed: `index.html` preloaded the landing hero image (`hero-woman.webp`, 48 KB) on every route, including `/app`. Removed the preload.
- After the fix: Fast 3G (1.6 Mbps, 150 ms): FCP 1.6 s, first heading 4.1 s, tour 4.7 s. Slow 3G (400 kbps, 400 ms): FCP 4.5 s, first heading 12.0 s, tour 12.6 s (was 14.3 s / 15.0 s). No console errors or failed requests; the tour card fits the screen.
- Remaining weight: 380 KB of JS+CSS and a 48 KB font. The 16 game-engine chunk (104 KB compressed) still loads on the dashboard because app pages import it directly. Moving game routes to a lazy chunk is a further optimization, not a Gate 7 defect.

### 6.4 Temporary preview for the owner
- URL: `https://pv-3a6c3c20b790-agent37-ede27243-976c-459e-85fe-3a3980d608ee.freebuff.site` (also shown in the Browser panel). It serves the production build from this workspace with the local test Worker and local D1. It is not production; payments stay off.
- Checked in the cloud browser at 360×800: register, 3-step setup and the 14-step tour start on the simplified dashboard; 5 nav links; no sideways scroll; 0 console errors.
- The preview stays up while this workspace runs. The preview hostname is private to the signed-in project owner.

### 6.5 Still open for Gate 7
- Safari (macOS/iOS) and Microsoft Edge on Windows/macOS: untested. Free attempts and risk record: `docs/phase11-evidence/safari-edge-risk-review.md`.
- **Deferred by owner decision (1 January 2027), not passed:** physical iPhone and physical Android run of the full Gate 7 script, including the new dashboard, navigation and guided tour; full manual screen-reader pass (TalkBack, VoiceOver, NVDA). The only physical-device result is the owner's report that TalkBack reads the production dashboard clearly on a Samsung Galaxy. No further manual TalkBack or physical-device testing will be run before launch.

## 7. Source changes from this pass (deployed 1 January 2027 in source `502931b`; CI test fix pending push)

- `src/GuidedTour.jsx`: simplified context (only `startTour` is shared), shared `goTo` helper, one blocker element instead of blocker plus backdrop, centered card without spotlight when the viewport is shorter than 460 px or neither side has room, removed the unused nav `data-tour` attributes.
- `src/onboarding.css`: removed duplicate rules; 44 px tour launch buttons on mobile.
- `src/styles.css`: removed duplicate mobile nav rule; 32 px minimum for footer legal links and card header links; slightly larger mobile labels (stat, tag, kicker).
- `e2e/onboarding.spec.js`: added a landscape tour test.
- `index.html`: removed the unconditional landing hero image preload.
- `e2e/accessibility.spec.js`: added the guided tour accessibility test.
- `scripts/gate7-cross-browser.mjs`: Edge and Firefox cross-browser check.

## 8. Owner decision — 1 January 2027

- The owner directed that the remaining manual TalkBack and physical-device testing be skipped.
- These tests are recorded as **deferred by owner decision**, not as passed. No pass result is claimed for them.
- The owner accepts the residual risk of launching without those tests.
- Safari and Edge on Windows/macOS are not covered by this decision and remain untested.
