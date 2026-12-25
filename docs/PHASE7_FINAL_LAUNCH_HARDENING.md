# Phase 7 — Final launch hardening and release candidate

Date: 25 December 2026. Scope: close Phase 6 blockers where possible, verify the open items, and produce a release candidate report. No new product features were added. Batch 3 design and gameplay were preserved. **Live payments remain disabled** (`paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`). **WIASTRO is not declared ready for a paid public launch.** No readiness percentage is assigned.

Companion documents:
- [PHASE7_RELEASE_CANDIDATE.md](PHASE7_RELEASE_CANDIDATE.md) — final launch checklist split by status.
- [PHASE7_CONTENT_REVIEW.md](PHASE7_CONTENT_REVIEW.md) — 126 exercises and 502 items audit.
- [PHASE7_PRODUCT_REVIEW.md](PHASE7_PRODUCT_REVIEW.md) — screenshot index.
- [PHASE7_OPERATIONS_REVIEW.md](PHASE7_OPERATIONS_REVIEW.md) — updated operations status and owner steps.
- [phase7-evidence/](phase7-evidence/) — spaced-repetition result, keyboard smoke result, restore drill.

## 0. Spaced-repetition live UI verification (requested first)

**Verified on production with a throwaway account, then deleted.** Account `acceptance.sr.1798223612499@example.com` was registered through the production UI, completed setup, created a custom deck, reviewed cards, and was deleted through Account → Delete my account. Evidence: `docs/phase7-evidence/spaced-repetition-live-result.json`, `screenshots/phase7/phase7-sr-*.png`. Script: `scripts/phase7-sr-acceptance.mjs`.

| Check | UI result |
|---|---|
| New card rating buttons | `Again · 10 min`, `Hard · 1 day`, `Good · 1 day`, `Easy · 3 days` |
| New custom card, Good | Notice: "Rated good · interval 10 min → 1 day · next review in 1 day." Deck finished: 1 card reviewed |
| Built-in deck, card 1 Good | Interval 10 min → 1 day, next review in 1 day |
| Card 2 Again | Interval 10 min → 10 min, next review in 10 minutes; queue grew from 8 to 9 and showed "Card 3 of 9" |
| Requeued card at end | Card 2 question returned as "Card 9 of 9"; Good gave 1 day; deck finished: 9 cards reviewed |
| Other ratings | Hard → 1 day (ease 2.35); Easy → 3 days (ease 2.65) |
| Memory library | Due now 16, cards in library 25, 4 decks, reviewed this week 10; custom deck "1 of 1 cards started" and "0 due"; recent reviews show before → after and rating |
| Reload | Recent reviews and schedules restored from the cloud; export showed 10 reviews and card schedules (`reps`, `interval`, `ease`, `due`) |
| Cloud save | Progress version 4 with custom deck, built-in card schedules and all 10 review rows |
| Cleanup | Account deleted via UI (redirect to `/login`), login returned 401, old session returned `user:null`; production tables then held 0 users, 0 user_data, 0 sessions, 0 email_tokens |

Limit found: the app waits 400 ms after a rating before sending the save. In-app navigation is safe. A full browser reload or tab close inside that 400 ms window can drop the newest change. The acceptance script first hit this with forced full-page navigations; normal in-app links and waiting for the save passed. This is recorded as a minor pre-launch risk in the operations review.

## 1. Production reliability

| Item | Status | Evidence and remaining work |
|---|---|---|
| External uptime monitoring | **Owner action open** | No external monitor can be created without an account and alert destination. Exact steps and suggested free checks are in `PHASE7_OPERATIONS_REVIEW.md` section 1. |
| Error alerting | **Partly done** | Sanitized error capture (`/api/client-errors`, ops events, admin ops view) works and is tested. Worker cron now cleans expired rate limits and ops events older than 90 days (new code and API test). No external pager/alert email exists yet; owner must choose a destination. |
| Automated D1 backups and retention | **Platform backup verified; off-site schedule open** | D1 Time Travel bookmark verified: `00000020-00000000-0000514c-13eb1229fb5386e7ade02091589e3181`. Time Travel is on by default (7 days Free / 30 days Paid; confirm plan). Off-site scheduled export needs an owner storage decision. |
| Database restore drill | **Passed (isolated)** | Exported production, imported into a separate temporary D1 config with a different id and local storage, verified 4 migrations, 9 tables and matching row counts, then deleted the export and state. Production had 0 user rows at drill time, so a restored-user login check remains for after launch. Details: `docs/phase7-evidence/restore-drill.md`. |
| Rollback procedures | **Verified targets exist** | After the Phase 7 deploy, Worker deployments list shows `807b017a-6031-4659-87de-1e18912c0291` (current) with rollback target `a3c0b01e-a393-4e5d-b933-8da7f7d57f93` (Phase 6) and earlier `1a6cb61d-f439-4f11-9a19-d5f7a9714162`. Pages deployments list shows `8bac643b-b3b4-471e-bb76-b22356d1c169` (current) with rollback target `3510c5a1-cb15-4fce-be58-b19ce76b5090` (Phase 7 first deploy) and Phase 6 `8e02d2f9-d749-4309-9a27-7e1af6ca3dd9`. No live rollback was performed. Commands are in `DEPLOY.md`. |
| Rate limits review | **Reviewed; one gap open** | Limited routes: register 20/h, login 30/15 min, verify 60/h, resend 10/h, forgot 10/h, reset 30/h, checkout 30/h, client errors 20/h. Authenticated write routes (`PUT /api/data`, account update/password/delete/export, admin) have no per-IP limit. Session auth limits abuse; add limits if traffic warrants. |
| Data retention and cleanup | **Improved** | Daily cron now deletes expired `rate_limits` rows and `ops_events` older than 90 days (`cleanupOperationalData` in `worker/src/index.js`, API test added). Privacy Policy wording still needs the legal review listed in `LEGAL_REVIEW.md`. |
| Email failure handling | **Fixed** | `POST /api/auth/forgot-password` now returns the same generic 200 reply for known, unknown and failed-delivery addresses. The delivery failure is still recorded in `ops_events` (route `reset`) and admin ops. This removes the account-existence signal during email outages. Resend-verification still returns 502 to the signed-in user so they know to retry. Tests updated. |

## 2. Email verification with a real mailbox

**Blocked on an authorized real mailbox.** No real test mailbox is available in this environment. Verified in this phase:
- `RESEND_API_KEY` is configured on production (`emailConfigured:true`); production forgot-password with `example.com` now replies HTTP 200 with the generic message instead of 502 (checked live after deploy).
- Resend delivery failure is recorded as a sanitized `ops_events` row and shown in `/api/admin/ops`; API tests cover failure and the identical unknown-address reply.
- Verification and reset tokens are single-use with 24-hour and 30-minute expiry; reminders are opt-in and verified-only. Covered by API tests.
- Registration still succeeds with `emailSent:false` when delivery fails; the app shows "Send link" in Account.

**Still open (owner action):** run the five checks with a real mailbox you control: registration verification, password reset, account recovery, daily reminder (after enabling reminders and verifying), and a Resend failure/retry check. Steps are in `docs/PHASE7_OPERATIONS_REVIEW.md` section 2 and `docs/RUNBOOK.md` section 4.

## 3. Stripe test-mode validation

**Not run. No Stripe test credentials are available** (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`, `STRIPE_PRICE_YEARLY` are unset). Live payments stayed disabled. `/api/health` still reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.

- Exact configuration steps for the owner are now in `docs/STRIPE_TEST_PLAN.md` under "Exact configuration steps".
- The matrix covers monthly and annual checkout, cancellations, renewals (test clocks), failed payments and grace, premium access, webhook signature/idempotency/out-of-order, live-key guard and deletion cancel.
- Mocked API tests cover these code paths (72 API tests pass). They do not replace a real Stripe test-mode run.

## 4. Browser, device and accessibility testing

| Target | Status | Detail |
|---|---|---|
| Chromium (desktop) | **Automated pass** | Existing CI/local Playwright suite. Phase 7 build and tests rerun. |
| Chromium (mobile profile) | **Automated pass** | Pixel 7 Chromium profile in CI/local suite. Not a physical phone. |
| Firefox (desktop, real engine) | **Automated pass** | Installed Firefox 1589 with extracted libraries; ran two subsets: `landing`, `accounts`, `layout`, `accessibility` (**15 passed, 2 skipped**) and `assessment`, `progress`, `antiRepeat`, `phase3` (**8 passed, 1 skipped**). Total: **23 passed, 3 skipped**, including axe and 320 px overflow checks. |
| WebKit / Safari engine | **Not completed** | WebKit browser downloaded, but the host lacks system libraries and the headless shell could not start even after extracting dependencies. Not a Safari pass. |
| Microsoft Edge | **Not tested** | No Edge on this Linux host. Edge is Chromium-based; no separate run. |
| iOS Safari / Android Chrome | **Not tested on physical devices** | Only viewport/device-profile simulation in Chromium and Firefox. |
| Keyboard-only | **Passed smoke** | Production Chromium: Tab reached the Log in link with visible focus, Enter opened `/login`, Tab reached email → password → Log in, Enter submitted and showed the error for fake credentials. Result: `docs/phase7-evidence/keyboard-smoke-result.json`. Does not cover every screen or engine. |
| Screen reader | **Not done** | No VoiceOver, NVDA or TalkBack pass. Automated axe checks pass; they do not replace a screen-reader test. |

Limits: testing on this host is automated/headless. Physical-device testing for iOS Safari, Android Chrome and Edge, WebKit/Safari, and manual screen-reader testing remain launch blockers for a paid public launch.

## 5. Performance validation (Lighthouse and load)

Lighthouse 12.6.1 ran against the final production homepage (`https://app.wiastro.com/`, signed out) in headless Chromium with the Playwright Chrome build, after the last Phase 7 Pages deploy. Numbers are in section 9. Changes made in Phase 7:
- Added `<meta name="description">` to `index.html` for SEO and a short meta description that shows in search results.
- Added `public/robots.txt` (blocks `/app/` and `/account`).
- First Lighthouse pass scored accessibility 96 because landing mini-labels and muted stat labels were below WCAG AA contrast (3.45–4.31:1). Darkened `--lp-muted` (#64748b → #475569), `--lp-cyan` (#0891b2 → #0e7490), `--lp-green` (#059669 → #047857) and the matching hard-coded brand/check colors in `src/landing.css`. Layout, copy and gameplay did not change.
- Font loading: removed three CSS `@import` Google Fonts chains from `src/landing.css`, `src/styles.css` and `src/appTheme.css`; added one combined stylesheet link and two `preconnect` hints in `index.html`. This removed a render-blocking CSS-to-CSS chain and duplicate font requests.
- Phase 6 bundle split remains: entry `index` 222 kB (gzip 71 kB) + vendor + shared-core; lazy `AppShell` and `game-engines`; CSS 116 kB. No new product assets were added beyond robots.txt. Fresh signed-out homepage screenshots were captured from production after the change (`screenshots/phase7/fresh-homepage-desktop.png`, `fresh-homepage-mobile.png`).

## 6. Content quality

See `docs/PHASE7_CONTENT_REVIEW.md`. Automated audit of all 126 exercises and 502 bank items found:
- 0 duplicate ids, 0 wrong option counts or duplicate options, 0 draft markers, 0 "all/none of the above" options.
- 31 very short explanations (17 vocabulary, 4 analogy, 10 logic) that are valid but thin.
- 9 exercise names that need a rename/quality decision (3D, sound, face, memory-palace, synonym/antonym).
- Human/professional sign-off still required for the 200 social/emotion items, tier calibration, and editorial cognitive claims. Not done and not claimed.

## 7. Final product review

Screenshots are indexed in `docs/PHASE7_PRODUCT_REVIEW.md` and saved under `screenshots/phase7/`. It includes both 16-engine contact sheets, current homepage (desktop and mobile), dashboard, onboarding, assessment results, progress analytics and gameplay captures, plus the new spaced-repetition screens. The contact sheets are also shown in the chat reply.

## 8. Release candidate status

See `docs/PHASE7_RELEASE_CANDIDATE.md` for the separated checklist: completed and verified, remaining launch blockers, owner approvals required, and post-launch improvements. Automated checks for the release: `npm run test:web` (185 passed), `npm run test:api` (72 passed), `npm run build` (passed), full local Playwright subset for the changed screens (`landing`, `layout`, `accessibility`, `accounts` on desktop and mobile: 32 passed, 2 skipped), Firefox cross-browser subsets (23 passed, 3 skipped in total), production spaced-repetition acceptance (passed and cleaned up), restore drill (passed). GitHub Actions CI run `51835396456` succeeded for final commit `c98b744` (unit, API, full desktop + mobile browser suite, build, Pages mirror); the previous Phase 7 run `51831855419` succeeded for `09e13b3`. One CI flake was fixed in `e2e/accessibility.spec.js`: the keyboard login test now waits for the Log in button to be enabled before it focuses it, because the initial auth check can keep it disabled under load. Live deploy details are in `DEPLOY.md`.

### Remaining critical blockers before paid public launch

1. Legal/business identity sign-off; legal pages still drafts.
2. Real-mailbox verification, password reset and reminder delivery test.
3. Real Stripe test-mode validation and explicit owner approval before any live payment.
4. External uptime monitor and error alert destination; scheduled off-site backup decision.
5. Physical-device / WebKit-Safari / Edge and manual screen-reader validation.
6. Human editorial/professional sign-off on social/emotion content, tiers and brain claims.

## 9. Lighthouse results

Tool: Lighthouse 12.6.1, production `https://app.wiastro.com/` signed-out homepage, headless Chromium (Playwright build), default Lighthouse mobile emulation and `--preset=desktop`. Raw reports: `e2e-artifacts/lighthouse-mobile-final.json` and `e2e-artifacts/lighthouse-desktop-final.json` (ignored build output, regenerate with the command below).

| Category / metric | Mobile (after fix) | Desktop (after fix) | Mobile (first pass) | Desktop (first pass) |
|---|---|---|---|---|
| Performance | **90** | **99** | 85 | 97 |
| Accessibility | **100** | **100** | 96 | 96 |
| Best Practices | **100** | **100** | 100 | 100 |
| SEO | **100** | **100** | 100 | 100 |
| First Contentful Paint | 2.5 s | 0.6 s | 2.6 s | 0.9 s |
| Largest Contentful Paint | 3.1 s | 0.8 s | 3.2 s | 1.0 s |
| Total Blocking Time | 50 ms | 0 ms | 230 ms | 0 ms |
| Cumulative Layout Shift | 0 | 0.041 | 0 | 0.036 |
| Speed Index | 2.5 s | 0.8 s | 2.6 s | 0.9 s |
| Total page weight | 419 KiB | 419 KiB | 385 KiB | 385 KiB |

Interpretation and limits:
- Mobile lab performance is 90. LCP 3.1 s is in the "needs improvement" range (good is 2.5 s or less) under Lighthouse's simulated slow 4G / mid-tier phone throttling. TBT 50 ms and CLS 0 are in the good range.
- Desktop lab performance is 99 with LCP 0.8 s, TBT 0 ms and CLS 0.041.
- Remaining Lighthouse findings: the external Google Fonts stylesheet is still render-blocking, some CSS/JS is unused on first load, logo images could use modern formats, and the app DOM is large. These are recorded as post-launch improvements; no design or gameplay was changed.
- Scope limit: only the signed-out homepage was measured with Lighthouse. The dashboard, assessment, gameplay and other signed-in screens were not Lighthouse-audited; their bundle sizes are recorded in Phase 6.
- These are lab results, not field (real-user) Core Web Vitals. No real-user traffic exists yet. Measure field data after the first users arrive.

Reproduce:
```bash
npx --yes lighthouse@12.6.1 https://app.wiastro.com/ --quiet --output=json --output-path=lighthouse-mobile.json
npx --yes lighthouse@12.6.1 https://app.wiastro.com/ --preset=desktop --quiet --output=json --output-path=lighthouse-desktop.json
```

## 10. Production deploy and live verification

- **Worker:** production version `807b017a-6031-4659-87de-1e18912c0291` (source `09e13b3`). Includes generic forgot-password 200 on delivery failure and daily cleanup of expired rate limits and `ops_events` older than 90 days. No pending D1 migrations. Rollback target: `a3c0b01e-a393-4e5d-b933-8da7f7d57f93`.
- **Pages:** production deployment `8bac643b-b3b4-471e-bb76-b22356d1c169` (source `c98b744`). Entry `assets/index-DpfnDC2O.js`, CSS `assets/index-CSGGzcxa.css`. Earlier Phase 7 deploy `3510c5a1-cb15-4fce-be58-b19ce76b5090` (source `09e13b3`). Rollback target: `3510c5a1-cb15-4fce-be58-b19ce76b5090` (or Phase 6 `8e02d2f9-d749-4309-9a27-7e1af6ca3dd9`).
- **Live checks after deploy:**
  - `GET /api/health` → `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`, `emailConfigured:true`, `env:"production"`.
  - `POST /api/auth/forgot-password` with `acceptance.sr-check@example.com` → HTTP 200 with the same generic message as an unknown address; the Resend delivery failure is logged in ops. No account is created.
  - `https://app.wiastro.com/` HTML has the meta description, combined font link with preconnect, and the new entry/CSS hashes. `/robots.txt` returns 200.
  - Signed-out `https://app.wiastro.com/app` redirects to `https://app.wiastro.com/login`; heading "Train sharper. Every day."; no page errors.
  - Signed-out homepage loaded in desktop (1440 px) and mobile (390 px) viewports with no page errors; fresh full-page screenshots saved to `screenshots/phase7/fresh-homepage-desktop.png` and `fresh-homepage-mobile.png`.
  - Read-only live checks did not add users; the earlier spaced-repetition account and its data were deleted before deploy. One forgot-password rate-limit row and one ops event were written by the live check and are covered by the daily cleanup.
- **Not changed live:** payments remain off; no Stripe keys, no live checkout; no schema migration; no product feature or redesign.
