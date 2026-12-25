# Phase 8 performance report

Date: 25 December 2026. Scope: public homepage Lighthouse lab runs (mobile and desktop) and cold-load measurements of authenticated pages on production. No readiness percentage is assigned.

## 1. Mobile homepage LCP investigation

Phase 7 baseline: mobile Lighthouse performance 90, FCP 2.5 s, LCP 3.1 s, TBT 50 ms, CLS 0, Speed Index 2.5 s, total transfer 419 KiB. The LCP element was the hero heading/lead paragraph (text). The audit showed:

- The render-blocking chain included the external Google Fonts stylesheet plus the app CSS.
- The public entry bundle included the app store, full catalog and content banks (`index.js` 243 KiB raw / 77 KiB gzip).
- `logo.png` was 130 KiB and a 512 px image was used at 38 px display size.
- The favicon was the same large PNG.

### Changes made

1. **Self-hosted fonts.** Inter (48 KiB) and Fraunces italic (80 KiB) latin WOFF2 files are served from `/fonts/`. `@font-face` rules with `font-display: swap` live in `src/styles.css`. The Google Fonts stylesheet and preconnects were removed from `index.html`. Only Inter is preloaded so the 80 KiB display italic does not compete with the LCP text.
2. **Smaller logo and favicon.** `logo.webp` (20 KiB) is used by the landing page and app screens. `logo.png` and `apple-touch-icon.png` were resized, and a 64 px `favicon.png` (12 KiB) is used in `index.html`.
3. **Lean public entry.** The landing page no longer imports the app store or the full exercise catalog. `src/landingData.js` holds the 12-skill list and counts (kept in sync by a test in `src/contentQuality.test.js`). Everything else is lazy-loaded through `src/AppRoutes.jsx`: app store, login, legal pages and the authenticated app. The public entry JS fell from 243 KiB raw (77 KiB gzip) to 35 KiB raw (11 KiB gzip); public CSS fell from 116 KiB to 71 KiB.
4. **Loader styles in the base stylesheet.** Moving the lazy app CSS caused the loading screen to render unstyled and then jump (CLS 0.1385 on dashboard and analytics). `.app-loading` rules now live in `src/styles.css`, so the first paint is stable while the app chunk downloads.

## 2. Lighthouse production homepage results

Raw reports: `e2e-artifacts/lighthouse-mobile-phase8-final.json`, `e2e-artifacts/lighthouse-desktop-phase8-final.json` (build output, ignored by git). Command: Lighthouse 12.6.1 CLI, headless Chromium (`--headless=new`), default mobile emulation and desktop preset, URL `https://app.wiastro.com/`.

Numbers below are from the final deployment (`a2d5a08`, Pages deployment `1ff63a18-5b36-49c8-b888-86cd29deb347`). Mobile Lighthouse varies between runs on the same build; the earlier run on this build family scored performance 94 with LCP 2.9 s and TBT 10 ms.

| Metric | Mobile Phase 7 | Mobile Phase 8 (final run) | Desktop Phase 7 | Desktop Phase 8 (final run) |
|---|---:|---:|---:|---:|
| Performance score | 90 | **93** (range 93–94) | 99 | **100** |
| Accessibility | 100 | 100 | 100 | 100 |
| Best Practices | 100 | 100 | 100 | 100 |
| SEO | 100 | 100 | 100 | 100 |
| FCP | 2.5 s | 2.2 s | 0.6 s | 0.5 s |
| LCP | 3.1 s | 2.6 s (range 2.6–2.9 s) | 0.8 s | 0.8 s |
| TBT | 50 ms | 130 ms (range 10–130 ms) | 0 ms | 0 ms |
| CLS | 0 | 0 | 0.041 | 0.006 |
| Speed Index | 2.5 s | 2.2 s | 0.8 s | 0.5 s |
| Total transfer | 419 KiB | 252 KiB | 419 KiB | 252 KiB |

### What this means

- Mobile performance is 93–94 with FCP 2.0–2.2 s, CLS 0 and 252 KiB total transfer. LCP improved from 3.1 s to 2.6–2.9 s. It is now close to, but not reliably under, Lighthouse's "good" threshold of 2.5 s. On the throttled mobile profile the LCP element is the hero lead paragraph; its remaining delay is mostly render delay (CSS + React paint + text swap), not network byte weight.
- Desktop reaches 100 performance with LCP 0.5–0.8 s, CLS 0.006 and TBT 0 ms.
- Further mobile LCP work would need deeper changes such as inlining critical hero CSS or removing the webfont swap on the LCP text. That is listed as an optional post-launch improvement to avoid changing the visual design late in this phase.
- These are lab results in headless Chromium. Real-device field data is not available yet.

## 3. Authenticated page performance

Script: `scripts/phase8-auth-performance.mjs`. It registers a throwaway production account, seeds setup progress, loads each page as a cold full-page navigation in headless Chromium (desktop 1440 × 900, emulated mobile 390 × 844), records Navigation Timing, paint entries, LCP and CLS via `PerformanceObserver`, then deletes the account. This is a local-network lab measurement without Lighthouse network throttling. Inputs and cleanup are in `docs/phase8-evidence/auth-performance.json`.

| Page | Route | Mobile FCP | Mobile LCP | Mobile CLS | Desktop FCP | Desktop LCP | Desktop CLS |
|---|---|---:|---:|---:|---:|---:|---:|
| Dashboard | `/app` | 416 ms | 996 ms | 0 | 388 ms | 992 ms | 0 |
| Exercise library | `/app/games` | 144 ms | 528 ms | 0 | 128 ms | 560 ms | 0 |
| Gameplay (intro) | `/app/games/visual-search` | 124 ms | 460 ms | 0 | 144 ms | 456 ms | 0 |
| Daily training plan | `/app/plan` | 120 ms | 516 ms | 0 | 140 ms | 468 ms | 0 |
| Assessments | `/app/assessment` | 116 ms | 512 ms | 0 | 164 ms | 540 ms | 0 |
| Progress analytics | `/app/analytics` | 168 ms | 556 ms | 0 | 140 ms | 576 ms | 0 |

- No page errors on any audited page.
- CLS is 0 on every page. The earlier 0.1385 shift on dashboard and analytics (unstyled loader, then styled loader replacing it) was removed by moving loader styles into the base stylesheet.
- The first authenticated page load includes the lazy `AppRoutes` chunk (210 KiB raw / 67 KiB gzip) and `AppShell` chunk (154 KiB raw / 39 KiB gzip); later navigations reuse them. Numbers above are cold full loads for each route.
- Gameplay measurement covers the game intro (start screen). In-play screens load from the same chunk and engine code. Screenshots of all 16 engines are in `screenshots/phase8/engines/`.
- Mobile screenshots of these pages are in `screenshots/phase8/pages/`.

## 4. Remaining opportunities (not blocking this phase)

- Mobile Lighthouse LCP 2.6–2.9 s (target ≤ 2.5 s): inline critical hero CSS or remove the font swap on the LCP paragraph, or use a smaller subsetted font.
- Cloudflare Web Analytics beacon (~10 KiB) loads on the landing page; keep it only if wanted.
- Further split `AppShell` / `game-engines` chunks if authenticated cold loads matter on slow networks.
- Field Core Web Vitals from real users are not collected yet.
