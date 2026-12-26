# Homepage review and production rollout (26 December 2026)

Follow-up to Phase 9. This record covers the public homepage redesign at `https://app.wiastro.com`: cleanup, feature verification, performance and accessibility measurement, screenshots, regression tests and production deployment. It does not change the Phase 9 launch position.

## Completed changes

- Rebuilt the public landing page as a React page (`src/LandingPage.jsx`) with its own stylesheet (`src/landing.css`). No Tailwind CDN and no external font requests; Inter is self-hosted.
- Kept the visual direction and one primary CTA: **Try WiAstro for Free** links to the real registration route `/login?mode=register`. The header, hero, benefits, offer and final CTA all use that label; the daily-workout preview button is an outline button so it does not compete with the primary CTA.
- Removed fake demo auth and the fake waitlist. Header/hero CTAs use the real auth routes; signed-in visitors see **Open WiAstro**.
- Hero H1 is now **Train your brain. Play every day.** Hero lead, benefits, FAQ, meta title, meta description and footer tagline were rewritten to describe the product factually and to remove unsupported cognitive, medical or performance claims. Footer disclaimer remains.
- Marked all sample content as preview data:
  - Dashboard analytics: **Example preview** strip saying the dashboard uses the visitor's own training sessions.
  - Daily workout: **Example view** and a tap-to-check checklist.
  - Complete-experience section: **Interface previews below use example data**.
  - Adaptive explorer card: **Example preview** badge.
- Aligned offer and FAQ copy with the shipped entitlements:
  - Free: all 126 exercises across 12 skills, daily workouts up to 10 minutes, two starter programs, progress and streaks, no ads and no credit card.
  - Premium Coach: marked **Coming Soon**; paid plans are not open yet. Copy states the rule-based coach is already built into Premium, that Premium adds more programs, longer workouts and deeper analytics, and that it is not a human coach or generative AI. The button goes to `/contact?topic=premium-coach`.
  - Planned prices are labelled as such: `$7.99/mo` or `$59/yr`.
- Guest Pattern Recall preview: clear two-line instruction, keyboard and touch tile controls, visible level/score/best, distinct flash/tap/wrong feedback, honest "Preview scores stay on this device" wording, and a sign-up prompt after the free round. Best preview score is stored only in `localStorage` (`wiastro_best_v1`); no account-transfer claim.
- Generated four replacement homepage images and converted them to WebP; removed the multi-megabyte JPG originals from `public/assets/`:

  | Image | Dimensions | Size |
  |---|---|---|
  | `public/assets/hero-woman.webp` | 900×900 | 49 KB |
  | `public/assets/how-it-works-comic.webp` | 1200×648 | 27 KB |
  | `public/assets/lifestyle-phone.webp` | 900×900 | 47 KB |
  | `public/assets/morning-horizon.webp` | 1400×600 | 54 KB |

  Total for all four: 177 KB (down from about 4.8 MB of generated JPGs). `index.html` preloads the hero image with `fetchpriority="high"`.
- Fixed a layout bug where image `height` attributes stretched the hero and lifestyle photos to 900 px tall; both now use `height: auto`.
- Added `scripts/homepage-screenshots.mjs` for reproducible desktop and mobile evidence captures (supports `BASE_URL`, `OUT_DIR`, `CHROMIUM_PATH`).
- Expanded `e2e/landing.spec.js` with a wrong-tap guest round test, an axe/keyboard/reduced-motion test, the 320 px overflow check and updated copy assertions.

## Conversion review

A first-time visitor can answer the key questions without scrolling the whole page:

| Question | Where it is answered |
|---|---|
| What is WiAstro? | Hero lead: a 10-minute brain-training habit with quick memory, focus and reasoning games. Meta title repeats the free daily brain-training positioning. |
| Why use it? | "How it works" four steps and the benefits section: a clear routine, adaptive challenge and short varied rounds. |
| What is different? | Adaptive training across 10 levels; playable Pattern Recall preview; an adaptive level explorer; honest "not a medical product" FAQ. |
| What is free? | Offer card: `$0 forever`, all 126 exercises and 12 skills, daily workouts up to 10 minutes, two starter programs, progress and streaks, no ads or credit card. |
| How does personalization work? | Step 3 ("Adaptive training adjusts to your performance as you progress"), adaptive explorer and the dashboard preview. |
| Why a daily habit? | Hero ("Play every day"), benefits ("A calm habit you actually look forward to"), daily workout preview. |
| How do I start? | Header CTA, hero CTA, "Try sample game now" anchor to the playable guest preview, final CTA. |

Status claims are separated from live features: the free card says **Available now**; the Coach card says **Coming soon** and **Paid plans are not open yet**. No fake scores, rankings, testimonials, member counts or activity are shown. Sample analytics, workout rows and game stats are labelled as example or preview data.

## Feature verification against the application

| Homepage claim / feature | Verified against | Result |
|---|---|---|
| 126 exercises | `src/data.js` + `scripts/phase9-content-audit.mjs` | 126 exercises, 16 engines, 12 skills, 0 missing names/instructions/scoring, 0 strong claims. |
| 12 cognitive skills | Content audit + skill profile UI | 12 skills. |
| Adaptive difficulty, 10 levels | `src/games.jsx` engines, adaptive explorer copy, E2E | All 16 engines completed and saved in E2E; adaptive levels are per exercise. |
| Daily training plans | `src/workouts.js`, `src/pages.jsx`, `src/extraPages.jsx` | Daily plan has six items (5 drills + 1 lesson); dynamic workouts build from real results; free cap 10 minutes, Premium cap 45 minutes. |
| Progress tracking | `src/store.jsx`, progress/analytics pages, E2E | Sessions save to D1, survive reload, feed progress and analytics. |
| Spaced repetition | Built-in decks (`src/data.js`: 3 decks × 8 cards = 24 cards), review flow, tests | Deck review, scheduling, requeue and cloud export exist. |
| Assessments | Fit test, 12-skill short assessment, trail making, digit span, digit symbol | Present; E2E covers short assessment, fit test and program assessments. |
| Premium Coach | `src/extraPages.jsx`, `src/entitlements.js`, Worker health | Rule-based coach route and Premium entitlements exist; paid plans are **not open** because payments are off. Homepage now says Coming Soon and describes the included rule-based coach honestly. |
| Free versus Premium access | `src/entitlements.js`, `docs/PREMIUM_MATRIX.md` | All 126 exercises and 16 game types are free; free workouts up to 10 min; 2 starter programs; Premium adds all 12 programs, 45-min workouts, advanced analytics and Coach. Offer card matches. |
| Pricing | `docs/PREMIUM_MATRIX.md`, Premium page | Planned `$7.99/mo` / `$59/yr`; labelled as planned; no purchase path while payments are off. |
| No misleading free claims | `PlayGate`, preview copy, offer card, FAQ | First round free without login; preview best stays on device; core daily training is free; Coach is not sold yet. |
| No unsupported health claims | `LandingPage.jsx` copy scan, content audit | Removed "sharper, calmer mind" footer line and earlier cognitive claims; FAQ and footer state it is not a medical product. |

## Guest game review

- **Instructions:** "Watch the purple squares flash, then tap them in order" sits directly above the board; the status line and start button label track each phase (watch, your turn, round complete, get ready).
- **Controls:** 3×3 tile buttons with `aria-label="Square 1..9"`; work with mouse, touch and keyboard. Disabled while the sequence is showing.
- **Feedback:** tiles flash purple, tapped tiles get a pressed state, a wrong tile turns red, and the status region (`role="status"`, `aria-live="polite"`) announces progress. Reduced-motion preferences remove tile transitions and CTA animation.
- **Scoring:** deterministic E2E with a fixed sequence confirms a two-tile level-1 round scores 20 points; a wrong tap ends the round with a clear message. No fake scores or rankings.
- **Prompt timing:** the sign-up dialog opens only after the free round is completed or missed. Escape closes it and focus is managed inside the dialog; focus returns to the previous element.
- **Guest progress:** preview best is stored on the device only; the prompt and fine print say so and do not claim that this score moves to an account. After the prompt, the start button becomes **Sign In Free to Keep Playing**.
- **Honest free messaging:** the game note says the first round is free with no login and preview scores stay on the device.

## Visual review (desktop 1440 px and mobile 390 px)

Reviewed fresh renders and both contact sheets:

- **First impression / hero:** clear split hero, dark navy plus purple accent, single primary CTA, supporting outline game button, real smiling photo with subtle brain glow. On desktop the hero fits above the fold with the next section title visible; on mobile the headline, CTA and trust line come first, followed by the image and a sticky primary CTA.
- **Hierarchy:** one H1; each section has a single H2 and short supporting copy. Playable preview and pricing are visually distinct. Primary CTAs stay purple; the daily workout preview and Coach card use outline buttons.
- **Typography and spacing:** bold geometric headline, readable body copy, generous section spacing; mobile cards stack with full-width readable content.
- **Images:** all four images are sharp WebP at consistent corner radius; square hero/lifestyle photos are balanced; the comic is crisp; the horizon photo warms the final CTA. No broken or stretched images.
- **Brand identity:** WiAstro logo and name in the header/footer; purple/navy palette; friendly, calm tone; footer disclaimer and policy links.
- **Contrast:** axe WCAG 2 A/AA and 2.1/2.2 AA scan found no serious or critical violations on desktop or mobile; Lighthouse accessibility is 100.
- **Animation:** subtle scroll reveals and button hover; reduced-motion turns them off; no continuous distracting motion.
- **Mobile:** sticky bottom CTA shown below 720 px, header CTA shortened brand label, no horizontal overflow at 320, 375, 430, 768, 1024, 1440 or 1920 px; tap targets meet the tested 38–54 px range.
- **Premium feel:** coherent spacing, consistent cards, labelled previews and honest status badges; visually competitive without copying competitors.

Minor polish noted during review: the preview dashboard's example strip uses `EXAMPLE` + `PREVIEW` with a 10 px flex gap; on narrow screens it remains legible. No further redesign was made.

## Accessibility and usability checks

- `e2e/landing.spec.js`: axe tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`; no serious or critical violations on desktop or mobile.
- Keyboard: first Tab reaches the brand link with a visible ≥2 px outline; game start and tiles work with Enter; dialog opens with focus on **Close sign-up prompt** and closes with Escape.
- Reduced motion: CTA animation is `none`; tile transition durations are ≤0.01 s.
- Screen-reader labels: one H1, named links/buttons, alt text on content images, decorative logo hidden from assistive tech inside a labelled home link, dialog has an accessible name, live status for game feedback, grouped scoreboard and level controls.
- Mobile: viewport sweep at 320, 375, 430, 768, 1024, 1440 and 1920 px has no horizontal overflow; the sticky CTA is hidden on desktop.

## Performance (Lighthouse 12.6.1, headless Chromium)

### Production live (`https://app.wiastro.com`, deployment `b8e5c83b-97b5-4905-a2f8-b554304f3754`)

| Run | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index | Initial transfer |
|---|---|---|---|---|---|---|---|---|---|---|
| Mobile, run 1 | 86 | 100 | 100 | 100 | 1.8 s | 2.4 s | 450 ms | 0 | 1.8 s | 298 KiB |
| Mobile, run 2 | 92 | 100 | 100 | 100 | 1.9 s | 3.1 s | 100 ms | 0 | 1.9 s | 298 KiB |
| Desktop | 99 | 100 | 100 | 100 | 0.5 s | 0.8 s | 0 ms | 0 | 0.7 s | 298 KiB |

- Mobile results vary between runs on the shared runner; run 1 had a higher blocking time, run 2 a higher LCP. Both passed all binary Lighthouse audits; FCP was under 2 s and CLS was 0 in both.
- Raw reports: `e2e-artifacts/lighthouse-homepage-mobile-live.json`, `e2e-artifacts/lighthouse-homepage-mobile-live2.json`, `e2e-artifacts/lighthouse-homepage-desktop-live.json` (ignored build artifact).
- Live network: 13 requests; initial transfer 298 KiB = images 142 KiB (hero 49 KB, logo 20 KB, lazy images loaded after scroll), fonts 48 KiB, scripts 65 KiB, CSS 18 KiB, plus document/favicon/analytics beacon. All four homepage WebP images total 177 KB and load lazily except the preloaded hero.

### Local production build (`dist` served by `vite preview`)

| Viewport | Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS | Speed Index | Initial transfer |
|---|---|---|---|---|---|---|---|---|---|---|
| Mobile | 96 | 100 | 100 | 100 | 1.5 s | 2.6 s | 0 ms | 0 | 2.1 s | 284 KiB |
| Desktop | 100 | 100 | 100 | 100 | 0.4 s | 0.6 s | 0 ms | 0 | 0.4 s | 284 KiB |

Raw reports: `e2e-artifacts/lighthouse-homepage-mobile-local.json`, `e2e-artifacts/lighthouse-homepage-desktop-local.json`. LCP element is `img.lp-photo-hero` (`/assets/hero-woman.webp`), which is preloaded.

## Screenshots

All in `screenshots/homepage/`:

| Evidence | Desktop | Mobile |
|---|---|---|
| Hero | `desktop-hero.png` | `mobile-hero.png` |
| Full homepage | `desktop-full.png` | `mobile-full.png` |
| How it works | `desktop-how-it-works.png` | `mobile-how-it-works.png` |
| Guest game | `desktop-guest-game.png` | `mobile-guest-game.png` |
| Registration prompt | `desktop-registration-prompt.png` | `mobile-registration-prompt.png` |
| Dashboard preview | `desktop-dashboard-preview.png` | `mobile-dashboard-preview.png` |
| Adaptive difficulty explorer | `desktop-adaptive-explorer.png` | `mobile-adaptive-explorer.png` |
| Pricing | `desktop-pricing.png` | `mobile-pricing.png` |
| Final CTA | `desktop-final-cta.png` | `mobile-final-cta.png` |
| Contact sheet | `desktop-contact-sheet.png` | `mobile-contact-sheet.png` |
| Live production hero | `production-homepage-desktop-hero.png` | `production-homepage-mobile-hero.png` |

Capture script: `scripts/homepage-screenshots.mjs`. Contact sheets were built with ffmpeg from the individual captures.

## Automated tests

| Check | Result |
|---|---|
| `npm test` (API + web) | API 80 passed (4 files); web 193 passed (18 files); 0 failed. |
| `node scripts/phase9-content-audit.mjs` | 0 errors, 0 warnings; 126 exercises, 16 engines, 12 skills; generated questions all passed. |
| Full Playwright suite (`node e2e/run.mjs --workers=4`) | 84 passed, 12 skipped by design, 0 failed (7.7 min), desktop + mobile Chromium. Covers auth, registration, gameplay on all 16 engines, progress, daily training, assessments, cloud sync, legal pages, premium gates, community/leaderboards, accessibility and existing app routes. |
| Homepage spec rerun after final footer/test edit | 16 passed, 2 skipped by design, 0 failed. |
| GitHub Actions CI run `51894056412` (commit `26c9bc7`) | Success (unit/API/E2E, build, GitHub Pages mirror). |
| Build (`npm run build`, with and without production `VITE_API_URL`) | Passed. |

The full Playwright run completed before the final footer tagline change and the 320 px width addition; the landing spec and build were rerun after that edit, and CI ran the full suite on the pushed commit.

## Production deployment record

- **Commit:** `26c9bc7cfb34cffb0c13118d517cbb85e2927000` (`Redesign public homepage and verify its claims and flows`) on `main`; docs-only follow-up records this report and the live screenshots.
- **Cloudflare Pages:** project `wiastro-mind-trainer`, branch `main`, deployment `b8e5c83b-97b5-4905-a2f8-b554304f3754`, live at `https://app.wiastro.com` (preview URL `https://b8e5c83b.wiastro-mind-trainer.pages.dev`). Source commit recorded by Pages matches `26c9bc7`.
- **Live assets:** entry `/assets/index-C-oj4vHC.js`, CSS `/assets/index-34cPb6gA.css`, lazy `AppRoutes-UlEJb9xl.js`, `AppShell-B-aAOvAa.js`, `extraPages-_Ti__AGn.js`, shared `vendor-D8LhE3bR.js`; hero preload `/assets/hero-woman.webp`; title `WiAstro MindTrainer | Free Daily Brain Training for Focus & Memory`.
- **Rollback target:** deployment `69a1a170-283d-4660-a078-4c29fd3ebd94` (Phase 9, commit `8a052fd`); earlier target `1ff63a18-5b36-49c8-b888-86cd29deb347` (Phase 8). Roll back in Cloudflare dashboard → Workers & Pages → `wiastro-mind-trainer` → Deployments → **Rollback to this deployment**, or with `npx wrangler pages deployments list --project-name wiastro-mind-trainer` and the dashboard rollback control. The Worker is unchanged, so no Worker rollback is needed for a frontend rollback.
- **Worker / D1:** production Worker stays at `81f4725a-27fb-4e74-812e-2c59c9f54350` (Phase 9; rollback target `807b017a-6031-4659-87de-1e18912c0291`). No Worker deploy, no D1 migration, no production data change. Live checks created no account and the guest game uses device storage only.
- **Payments:** `/api/health` live returned `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`. Live payments remain disabled.

## Live verification (desktop 1440×900 and mobile 390×844)

A live Playwright pass against `https://app.wiastro.com` ran 43 checks in each viewport and finished with 0 console errors and 0 page errors:

- Homepage returns HTTP 200; title and single H1 **Train your brain. Play every day.** are present.
- Hero, header and every visible primary link say **Try WiAstro for Free** and point to `/login?mode=register`.
- Section headings **How it works.**, **Try it right now.**, **Want to see the full dashboard?**, **Start free. Stay free.** and **Quick answers.** are present.
- All four homepage WebP images decode; no horizontal overflow; the sticky mobile CTA is shown on mobile and hidden on desktop.
- Starting from the hero **Try sample game now** link and **Play Free Round**, the Pattern Recall round starts, accepts taps, completes, updates the preview best score, shows the **Keep playing free.** dialog with `/login?mode=register` and `/login` links and "Preview best on this device", closes with Escape, and changes the game button to **Sign In Free to Keep Playing**.
- `/login?mode=register` renders **Create your account** with the **Create account** button; `/login` renders **Welcome to WIASTRO** with the **Log in** button.
- Signed-out `/app` redirects to `/login`.
- `/terms`, `/privacy`, `/disclaimer`, `/subscription-policy`, `/cookies`, `/childrens-privacy`, `/data-requests`, `/accessibility`, `/contact` and `/contact?topic=premium-coach` all return 200 with a visible heading.
- No live account was registered, so production data stayed clean; registration and login flows are covered by local E2E and CI.

## Remaining issues and owner actions

- **Not launch-ready as a whole:** the homepage work is live and verified, but the application is not declared ready for public launch. Phase 9 external acceptance items remain open:
  - Stripe test-mode validation with real test credentials, prices and webhook secret (payments stay off until then).
  - Real-mailbox delivery test for verification and password reset.
  - External uptime monitoring, error alerting and scheduled off-site D1 backup (owner accounts missing).
  - Independent age-verification provider (self-attestation only today).
  - Legal review and sign-off of policy wording, and professional review of content.
  - Physical iOS/Android device checks, Safari/WebKit and Edge checks, and manual screen-reader testing.
- **Mobile Lighthouse variance:** live mobile performance scored 86 and 92 on two runs (TBT 100–450 ms, LCP 2.4–3.1 s). CLS is 0 and FCP is under 2 s. Re-measure after Cloudflare analytics is accounted for and on a quieter runner; no further image work is pending.
- **Coach sales:** the rule-based coach is built and gated, but paid Premium plans are not open. The homepage now says so; open checkout only after Stripe validation.
- **Live account flow:** not exercised against production to avoid creating a production user during this review. Local full-suite and live render checks cover the route and form; a manual sign-up smoke test can be done by the owner when ready and the test account deleted.

## What is live versus unfinished

- **Live now:** redesigned homepage at `https://app.wiastro.com`, free guest Pattern Recall preview, real registration and login routes, all legal/support pages, free training features described in the offer card, and the existing Phase 9 app behind login. Payments remain off.
- **Unfinished / not open:** paid Premium checkout and Coach sales, external acceptance items listed above, and the Phase 9 launch sign-off. No readiness percentage is assigned.
