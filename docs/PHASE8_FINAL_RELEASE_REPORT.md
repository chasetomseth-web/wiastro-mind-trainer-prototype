# Phase 8 final product polish and launch-readiness report

Date: 25 December 2026. This report separates what is completed and verified, what is completed but needs external verification, owner actions, remaining launch blockers and optional post-launch work. It does **not** declare public launch readiness and assigns no readiness percentage. Live payments remain disabled (`/api/health`: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`).

## 1. Completed and verified

### 1.1 Progress-saving window closed

- `src/saveFlush.js` binds `pagehide` and `visibilitychange` (hidden). When progress is pending, the app flushes with `keepalive: true` so the request can finish after a fast reload or tab close.
- `src/api.js` and `src/store.jsx` pass `keepalive` only for the hidden-page flush. Normal saves keep the existing 400 ms debounce and the 5 s recent-item batch.
- Reviewed every feature that uses the same save path: exercise sessions, fit-test baseline, skill assessments, workouts and programs, memory card ratings/reviews, lessons, articles, notes, coach messages, settings, profile/setup and anti-repetition history. All call `saveData` or `noteRecentItem`, which share `flush`, so the hidden-page flush covers them.
- Also fixed a related save race found during regression: only one save request runs at a time, so two saves can no longer race with the same version number and trigger needless 409 replies. Logout, account deletion and export now wait for any in-flight save and queued changes (`flushFully`).
- Tests added: `src/saveFlush.test.js` (4 tests: pagehide flush, no flush when clean, visibility hidden vs visible, cleanup) and `src/api.test.js` keepalive flag test. Web tests: 193 passed.

### 1.2 Educational content

- All 31 thin explanations flagged in Phase 7 are expanded to 70–230 characters. Each gives the rule, a worked step or a contrast with a tempting wrong option. Prompts, answers, wrong options, levels and IDs were not changed.
- All 9 flagged exercise names now match what the engine actually does, with slugs/exercise IDs unchanged so progress is preserved: Symbol Recall (`face-recall`), Symbol Pairs (`face-recognition`), Social Cues (`face-facts`), Pathway Grid (`memory-palace`), Symbol Sweeps (`sound-sweeps`), Grid Shape Rotation (`3d-shapes`), Mirror Finder (`cube-rotation`), Word Relation (`synonym-search`), Pair Relation (`antonym-challenge`).
- Automated content audit now reports 0 weak explanations and 0 exercise name flags across 502 bank items and 126 exercises (16 engines, 12 skills).
- Regression test added in `src/contentQuality.test.js`: fails on any explanation under 45 characters, draft markers, changed exercise IDs or mismatched landing skill counts.
- Full change log: `docs/PHASE8_CONTENT_REVIEW.md`. Still needs qualified human review; see blockers.

### 1.3 Legal pages

- The owner's full legal policies are now the site's legal pages in `src/LegalPages.jsx`: Terms of Service, Privacy Policy, Medical and Cognitive Disclaimer, Subscription and Billing Policy, Cookie Policy, Children's Privacy Policy, Account Deletion Policy, Accessibility Statement and Contact & Support.
- Operator facts applied: Fitness Boise DBA WiAstro Mind Trainer, 9169 W State St, Garden City, ID 83714, United States, support@wiastro.com, effective/last updated December 25, 2026.
- Public routes: `/terms`, `/privacy`, `/disclaimer`, `/subscription-policy`, `/cookies`, `/childrens-privacy`, `/data-requests`, `/accessibility`, `/contact`. All nine return HTTP 200 on production. Footer, sign-up and legal-page links use the new policy names.
- Policy/product mismatches for the owner and a lawyer (leaderboards and public posts not built, 18+ check not enforced, deletion vs subscription cancellation wording, 30-day money-back process) are listed in `LEGAL_REVIEW.md`. No lawyer approval is claimed.

### 1.4 Visual and gameplay audit

- Captured and reviewed all 16 engines at 1440 × 900 and 390 × 844 on production (intro and play screens: 64 screenshots; 16/16 engines started, 0 page errors; throwaway accounts deleted).
- Final contact sheets: `screenshots/phase8/contact-sheet-16-engines-desktop.png`, `screenshots/phase8/contact-sheet-16-engines-mobile.png`. Individual captures: `screenshots/phase8/engines/`.
- Fixed genuine mobile gaps without changing gameplay logic: three stat cards now sit in one row on phones; email verification banner wraps cleanly; personal-best copy corrected. Before/after: `screenshots/phase8/before-mobile-game-intro.png` and `screenshots/phase8/after-mobile-game-intro.png`.
- Full review: `docs/PHASE8_VISUAL_AUDIT.md`.

### 1.5 Performance

- Self-hosted Inter and Fraunces fonts; removed the external Google Fonts stylesheet; converted display logo to WebP (20 KiB) and added a 64 px favicon; removed the large favicon download.
- Split the public landing page from the app store, catalog, legal pages and authenticated app. Public entry JS fell from 243 KiB raw / 77 KiB gzip to 35 KiB raw / 11 KiB gzip; public CSS from 116 KiB to ~71 KiB.
- Moved loader styles into the base stylesheet, removing a loading-screen layout jump (CLS 0.1385 dropped to 0 on dashboard and analytics).
- Lighthouse production homepage on the final deployment: mobile performance 93 (range 93–94; Phase 7: 90), FCP 2.2 s (2.5), LCP 2.6 s (range 2.6–2.9 s; Phase 7: 3.1), TBT 130 ms (range 10–130 ms; Phase 7: 50), CLS 0 (0), Speed Index 2.2 s (2.5), transfer 252 KiB (419); accessibility 100, Best Practices 100, SEO 100. Desktop performance 100, LCP 0.8 s, CLS 0.006, TBT 0 ms. Run-to-run mobile variance is noted in `docs/PHASE8_PERFORMANCE.md`.
- Authenticated cold-load measurements (headless Chromium, local network, desktop and mobile): LCP 456–996 ms and CLS 0 on dashboard, exercise library, gameplay intro, daily plan, assessments and progress analytics. Evidence: `docs/phase8-evidence/auth-performance.json`, `screenshots/phase8/pages/`.
- Full report and remaining opportunities: `docs/PHASE8_PERFORMANCE.md`.

### 1.6 Regression testing

- `npm run test:web -- --run`: 193 passed (18 files), including new save-flush tests, API keepalive test, legal tests, content-quality tests and landing skill-count test.
- `npm run test:api`: 72 passed (3 files), including mocked Stripe lifecycle, email failure privacy, ops cleanup and Premium access controls.
- Content audit: 502 bank items, 126 exercises, 16 engines, 12 skills; 0 weak explanations; 0 name flags; 0 duplicate IDs or option problems.
- `npm run build`: passes with `VITE_API_URL` set to the production Worker.
- Playwright local E2E (desktop + mobile, 76 cases including 2 opt-in full-program skips): see section 1.7 for the final run.
- Cross-browser Firefox subset: see section 1.8.

### 1.7 Final Playwright run

Full local suite (`node e2e/run.mjs --workers=6`): 76 cases, **68 passed, 7 skipped, 1 failed (8.9 minutes)**, plus an isolated rerun of the failed case. The long 12-skill assessment case passed. The 7 skips are by design (desktop-only/mobile-only guards and the opt-in full-program test).

- The single failure was `e2e/antiRepeat.spec.js`: the test checked for the explanation text in two steps while the engine auto-advances after 760 ms, so under 6-worker CPU load the note could disappear between the two calls. The product showed the explanation correctly; the test now reads the text in one atomic `waitForFunction` call. Isolated rerun: **1 passed (49.8 s)**.
- An earlier run on the same code exposed a real save race: two saves could overlap with the same version and cause a handled 409 reply, which the mobile program E2E treats as a console error. Fixed by allowing one save at a time (`savingRef` in `src/store.jsx`) and adding `flushFully` for logout, delete and export. Rerun of `e2e/training.spec.js --project=mobile-chromium`: **3 passed (1.9 minutes)**.
- All 16 game engines, 12-skill assessment, progress saving, anti-repetition, accounts, Premium gates, pause/resume, workouts, programs, layout, accessibility and legal links passed in the full runs.
- Environment limits: these are Chromium desktop and emulated Pixel 7 mobile runs against the local Worker + D1 + Vite stack. No physical device was used.

### 1.8 Firefox cross-browser run

`node e2e/run-firefox.mjs e2e/landing.spec.js e2e/accounts.spec.js e2e/layout.spec.js e2e/accessibility.spec.js e2e/phase3.spec.js`: **20 passed, 2 skipped (1.7 minutes)** against the same local stack. Covers landing, accounts, layout, accessibility/axe, legal links, Premium gates and pause/resume in desktop Firefox. WebKit/Safari and Edge were not run (WebKit could not launch in this sandbox; Edge is unavailable).

### 1.9 Production deployment and live verification

- Production Pages deployment: `1ff63a18-5b36-49c8-b888-86cd29deb347`, branch `main`, source commit `a2d5a08` (plus a docs-only follow-up commit). Rollback target: `65bafb5c-6de3-4148-be15-4ba1b1732edd` or Phase 7 `8bac643b-b3b4-471e-bb76-b22356d1c169`.
- Worker: unchanged in Phase 8. Live production Worker version `807b017a-6031-4659-87de-1e18912c0291`; rollback `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`.
- Live checks after deploy: `/api/health` returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Signed-out `/app` redirected to `/login`. Homepage loaded at 390 px with no page errors; Inter and Fraunces loaded; images came from `logo.webp` and `favicon.png` was used. All nine legal routes returned HTTP 200; `/terms` rendered the Terms heading with Fitness Boise, the Garden City address and the 18+ wording. Production D1 user count after all throwaway tests: 0. The content audit confirmed 502 bank items, 126 exercises, 16 engines, 12 skills, 0 weak explanations and 0 name flags.

## 2. Completed but awaiting external verification

| Area | What is done | What is missing |
|---|---|---|
| Stripe test-mode validation | Hosted Checkout, portal, webhook sync, idempotency, entitlement rules and 18-row test matrix are implemented and covered by mocked API tests. | No real Stripe test-mode checkout, webhook or portal run because no Stripe test credentials or prices exist here. Live payments stay off. |
| Email delivery | Resend is configured (`emailConfigured:true`), forgot-password returns a generic reply, tokens, expiry, single-use, resend limits and reminders are tested. | Real-mailbox acceptance (verification, reset, resend, expiry, recovery, unsubscribe) has not been run in Phase 8. Delivery is not claimed. |
| Production monitoring | Health endpoint, sanitized client/API error events, admin ops view, error boundary, daily cleanup and D1 Time Travel/restore drill exist. | External uptime monitor, error alert destination and scheduled off-site export still need owner accounts/destinations. |
| Accessibility | Automated axe checks, keyboard focus, skip link, reduced motion, 44 px mobile targets and WCAG contrast fixes pass in Chromium/Firefox automation. | Manual screen-reader testing and physical iOS/Android testing remain open. WebKit/Safari and Edge are not tested. |
| Legal policies | Owner-supplied policies are live with business details and dates; automated tests render them and check banned claims. | Qualified lawyer review and alignment of policy text with unbuilt features (leaderboards, public posts, age check). |
| Content quality | 31 explanations and 9 names improved; automated audit and tests pass. | Psychology/counselling review of social/emotion items, teacher review of difficulty tiers and professional sign-off. |

## 3. Owner actions required

1. **Stripe test mode:** create test prices ($7.99/month, $59/year) and a test webhook endpoint; save `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` on the chosen Worker and set `PAYMENTS_ENABLED=true` for the test window only. Steps and matrix: `docs/STRIPE_TEST_PLAN.md`, `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md`. Never set `ALLOW_LIVE_PAYMENTS` or a live key.
2. **Real mailbox acceptance:** run the 13-row test in `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` with a real inbox you control, or provide access to one. Record delivery results.
3. **Uptime and error alerts:** create a free uptime monitor for `/api/health` and `https://app.wiastro.com`, set an alert mailbox, and enable the available Cloudflare Workers error notification.
4. **Off-site backup:** choose an encrypted storage destination and schedule D1 exports.
5. **Legal review:** have qualified US/Canada counsel review the nine policies, confirm business identity, liability, consumer rights, privacy rights and retention. Align policy wording for leaderboards, community features, age requirement and subscription cancellation.
6. **Content professional review:** psychology/counselling and education review of content and the adopted exercise names.
7. **Physical-device/assistive-tech testing:** iOS, Android and manual screen-reader passes.
8. **Approval:** explicit owner approval before any live payment key or public launch announcement.

## 4. Remaining launch blockers

- Real Stripe test-mode validation has not run and live payments are disabled. Paid launch cannot proceed without it and owner approval.
- Real-mailbox email acceptance has not been completed.
- External uptime alerting and scheduled off-site backups are not set up.
- Legal policies have not been reviewed by a qualified lawyer, and several policy sections describe features not built yet (leaderboards, public posts/UGC ownership and moderation, age confirmation).
- Professional content review and sign-off are not complete.
- Manual screen-reader and physical-device tests are not complete; WebKit/Safari and Edge are untested.
- Mobile Lighthouse LCP is 2.6–2.9 s, not reliably under the 2.5 s "good" threshold (improved from 3.1 s). Authenticated write routes still have no per-IP rate limit.
- No field Core Web Vitals from real users are available.

## 5. Optional post-launch improvements

- Further mobile homepage LCP work: inline critical hero CSS, subset the Inter font or avoid the webfont swap on the LCP paragraph.
- Collect real-user Core Web Vitals and evaluate further code splitting of the authenticated chunks.
- Add per-IP rate limits on authenticated write routes if abuse appears.
- Add a retention cleanup query for `billing_events` / `stripe_events` before payments go live.
- Increase exercise variety where engines share templates (documented in `GAME_AUDIT.md`).
- Add audio/text alternatives beyond "still mode" for Target Tracker and continue accessibility improvements.
- Add WebKit and Edge to the cross-browser run, plus scheduled automated accessibility checks.

## 6. Deployment and release candidate files

- Main docs: `docs/PHASE8_CONTENT_REVIEW.md`, `docs/PHASE8_VISUAL_AUDIT.md`, `docs/PHASE8_PERFORMANCE.md`, `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md`, `LEGAL_REVIEW.md`, `DEPLOY.md`, `LAUNCH_CHECKLIST.md`.
- Evidence: `docs/phase8-evidence/` (`auth-performance.json`, `engine-screens-desktop.json`, `engine-screens-mobile.json`), `e2e-artifacts/lighthouse-*-phase8-final.json` (build output, ignored), `screenshots/phase8/`.
- Scripts: `scripts/phase8-auth-performance.mjs`, `scripts/phase8-engine-screens.mjs`, `scripts/phase7-content-audit.mjs`.
