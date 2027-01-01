# Safari and Edge on Windows/macOS — free testing attempts and remaining risks

Date: 1 January 2027
Status: **Untested.** No free option available in this environment could run Safari (macOS/iOS) or Microsoft Edge on Windows/macOS. No paid testing service was bought and no account was created on a testing service.

## 1. Free options tried

| Option | Result |
|---|---|
| Microsoft Edge 143 on Linux (Playwright) | Passed the Gate 7 new-feature script on 1 January 2027 (desktop and mobile viewports). Edge on Linux uses the Chromium engine but is not Edge on Windows or macOS. |
| Firefox 162 on Linux (Playwright) | Passed the Gate 7 new-feature script on 1 January 2027. This is not Safari or Windows/macOS Edge. |
| Chromium desktop and mobile (Playwright) | Passed the full automated suite in CI (`56d1e49`, run `53079804829`: 95 passed, 13 skipped, 0 failed). Chromium is not Safari. |
| Playwright WebKit (Safari engine, Linux build) | **Unavailable.** The local WebKit download fails with missing host libraries (`libgles2`, GStreamer and other packages; `npx playwright install-deps webkit` needs root and the package index is not available). With the host check skipped, the browser process starts and closes before any page opens. WebKit on Linux is also not Safari on macOS or iOS. |
| Headless display (Xvfb) for WebKit | **Unavailable.** The `xvfb` package cannot be located without root package access. |
| macOS / iOS / Windows devices | **Unavailable.** The workspace VM is Linux only. |
| Free tiers of remote device services (BrowserStack, LambdaTest, Sauce Labs and similar) | **Not used.** These need an account sign-up and/or a paid plan. No account was created and no service was purchased. |

No other free, no-signup service could run real Safari or Windows/macOS Edge from this environment.

## 2. Remaining risks

### Safari on macOS and iOS (WebKit)

- **Rendering and layout:** CSS features such as `backdrop-filter`, sticky headers, `dvh`/mobile viewport units, safe-area insets and font rendering can differ. Overflow bugs at 320–430 px could appear only in Safari.
- **Mobile browser behaviour:** iOS Safari has dynamic toolbars, on-screen keyboard behaviour, date/time inputs and scroll-lock differences. The guided tour card and modal focus trap could sit or scroll differently.
- **Sign-in and cookies:** Safari Intelligent Tracking Prevention and cross-site cookie rules can affect sessions if the app and API are on different sites. Production uses `app.wiastro.com` and `wiastro-api-prod.chasetomseth.workers.dev` (different sites) with API calls using tokens, but this has not been checked in Safari.
- **Password and form behaviour:** password manager prompts, autofill and email/password input hints can behave differently.
- **Canvas and timed games:** canvas rendering, touch input and timing for the 16 game engines have not been checked in Safari. Target Tracker canvas (or its reduced-motion still mode) and flicker-free rendering are unverified there.
- **Accessibility:** VoiceOver on macOS/iOS was not tested. WebKit keyboard focus order and dialog announcement can differ from Chromium.

### Microsoft Edge on Windows and macOS

- Edge shares the Chromium engine, so functional risk is lower. Differences are mostly OS-level: Windows font rendering, Windows High Contrast/forced-colors mode, different zoom levels, touch-screen laptops and Windows IME input.
- Edge cookie/session behaviour and PDF/download flows are not checked on Windows.

## 3. Mitigations already in place

- Automated Chromium coverage on desktop and phone viewports, including axe accessibility scans, keyboard, reduced motion, tour dialog, 320 px overflow, and slow-network checks.
- Chromium and Firefox full production-style checks; Edge 143 (Linux) and Firefox 162 passed the new-feature script.
- Rollback targets are recorded in `DEPLOY.md` for both Pages and Worker.
- Client errors are logged in sanitized form (`POST /api/client-errors`, `ops_events`) and Cloudflare Worker error alerts go to `hello@wiastro.com`.
- The controlled beta asks every tester to report device and browser. Testers who use an iPhone, Mac or Windows Edge can report defects in the same fields.

## 4. Controls for the beta and launch decision

1. In the beta tracker, record device, OS and browser for every tester. Ask at least one tester with an iPhone and one with Windows Edge to try the Day 1 script if they are available.
2. Treat any sign-in, session-loss, layout or tour-position problem reported from Safari or Windows Edge as a blocker and fix it before wider invites.
3. Keep payments off. No card, checkout or billing UI is exposed, so Safari/Edge billing issues cannot cause real charges.
4. The owner decides before invites: (a) accept these documented risks and start the beta with the mitigation above, or (b) supply free access to a Mac/iPhone or Windows PC for a manual check.
5. Do not claim Safari or Windows/macOS Edge as tested in the Accessibility Statement, `ACCESSIBILITY.md` or launch notes unless real tests run later.

## 5. Not covered by this record

- A manual check on real Safari or real Windows/macOS Edge.
- Paid device clouds or testing services (not authorised, not purchased).
