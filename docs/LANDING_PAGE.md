# Public landing page (Phase 5 Batch 3, part 1)

Status: the supplied landing-page HTML is implemented as the public homepage at `/`. This is not the full Batch 3 authenticated-app redesign.

## What changed

- `src/App.jsx`: `/` now renders `LandingPage` for every visitor. It no longer redirects to `/login`. Signed-in visitors see an **Open app** link. Protected routes, `/login`, `/forgot-password`, reset/verify and all legal routes are unchanged.
- `src/LandingPage.jsx`: new React landing page based on the attached HTML. It uses real app data (`GAMES`, `SKILLS`) and real links.
- `src/landing.css`: new landing design system and responsive rules.
- `src/AuthPages.jsx`: `/login?mode=register` opens the Create account form. All landing register CTAs use this link. The normal `/login` page still opens Sign in.

## Page sections

1. Sticky header with section navigation, Log in / Open app and Start free.
2. Hero with the supplied headline, clear CTA pair and a cognitive-system graphic built from the real 5 + 1 plan.
3. Fact strip: 126 exercises, 16 game types, 5 tiers / 10 levels, 12-skill assessment, $0 core training.
4. "Sound familiar?" problem section with the three attached objections.
5. **Live Pattern Recall preview** at `#play`: 3 × 3 tiles, growing sequence across levels, level/score/best counters and local best score. Guests can keep playing with no limit and no note under the game. After 10 completed plays a one-time prompt asks "Want to try more games?" with a free sign-up link and a Keep playing button that continues play. It does not touch the real training record or scoring.
6. "How it works": interactive 5 + 1 daily plan checklist, interactive 10-level preview, and four training steps.
7. Skills: all 12 real skills with real exercise counts, plus an example progress card.
8. Offer: free core training and an honest optional-premium card. It does not hard-code prices that may not match the billing config; it links to the Premium page. No fake reviews, counts or medical claims.
9. FAQ accordion with six questions.
10. Final CTA and footer with all legal and support links.

## Claims and honesty

- Uses only real product facts: 126 exercises, 16 engines/game types, 12 skills, 10 levels, 10–15 minute daily plan, free core training, payments off until approved.
- No invented testimonials, user counts, star ratings or clinical outcomes.
- Medical disclaimer stays in the footer and FAQ.
- Example views are labelled "Example view" / "Illustrative" / "Example progress view".

## Tests

New `e2e/landing.spec.js` runs on desktop and mobile:

- `/` loads without authentication and shows the headline, facts and register CTA.
- All legal and support routes still load when signed out.
- Register CTA opens `/login?mode=register` with the Create account form; `/login` still opens Sign in.
- The Pattern Recall preview starts, shows the sequence, accepts the correct tiles and completes a round.
- No horizontal overflow at 375, 430, 768, 1024, 1440 and 1920 px.
- A signed-in visitor can open `/app` from the homepage.

## Screenshots

Stored in `screenshots/`:

- `before-login-desktop.png`, `before-login-mobile.png`: production before this change (`/` redirected to `/login`).
- `landing-desktop.png`, `landing-tablet.png`, `landing-mobile.png`: new public homepage after the change.
- `register-desktop.png`: existing registration screen after the change.

Visual inspection: desktop hero, grids, preview, pricing and footer were reviewed in the rendered screenshot. Mobile and tablet screenshots show stacked columns and no visible overlap. The page was checked at 390 px and 768 px with full-page screenshots.

## Limits / remaining Batch 3 work

- Authenticated app screens (dashboard, library, game screens, assessments, analytics, account, onboarding) are **not redesigned** yet. They still use the existing styles.
- Gameplay start/countdown/feedback polish across all engines is **not done**.
- Full screenshot review of every authenticated screen and every viewport listed in the Batch 3 brief is **not done**.
- The attached landing HTML had base64 photographs; this implementation uses a live CSS/SVG visual instead of copying those images.
- Readiness stays below full launch because of the remaining visual redesign, legal review, live payments and manual accessibility/device testing.
