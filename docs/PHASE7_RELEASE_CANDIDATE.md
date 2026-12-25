# Phase 7 release candidate — launch checklist

Date: 25 December 2026. Status: **release candidate for a free beta / soft launch, not for a paid public launch.** Live payments are disabled. No readiness percentage is assigned.

## A. Completed and verified in Phase 7 or earlier

| Item | How verified |
|---|---|
| Spaced-repetition scheduling and review in the live UI | Production account created and deleted; custom deck and built-in deck reviewed; Again requeued; Hard/Good/Easy intervals; memory library; reload persistence; cloud export. `docs/phase7-evidence/spaced-repetition-live-result.json` |
| Full baseline fit test and 12-skill assessment in production | Phase 6 production acceptance (scores recorded in `PHASE6_LAUNCH_READINESS.md`); account deleted |
| Account deletion removes data | Spaced-repetition account deletion: UI deletion, login 401, old session `user:null`; D1 counts 0 users / 0 user_data / 0 sessions / 0 email_tokens |
| Forgot-password failure privacy | Failed delivery and unknown address return the same generic 200 reply; failure recorded in ops; API tests pass |
| Operational cleanup on daily cron | Expired rate limits and `ops_events` older than 90 days deleted; API test passes |
| D1 restore drill (isolated) | Export → isolated D1 → 4 migrations, 9 tables, matching counts; temp files deleted. `docs/phase7-evidence/restore-drill.md` |
| D1 Time Travel bookmark | Verified in production |
| Rollback targets exist | Worker and Pages deployment lists checked |
| Firefox automated browser checks | 23 passed, 3 skipped in total (two subsets: landing/accounts/layout/accessibility 15 passed, 2 skipped; assessment/progress/antiRepeat/phase3 8 passed, 1 skipped; includes axe and 320 px) |
| Chromium desktop and mobile automated checks | Full CI Playwright suite passed in GitHub Actions run `51835396456` for final commit `c98b744`; local changed-screen subset 32 passed, 2 skipped. A keyboard-test race was fixed by waiting for the Log in button to be enabled. |
| Keyboard-only smoke (production) | Tab/Enter path homepage → login → error state, visible focus. `docs/phase7-evidence/keyboard-smoke-result.json` |
| Automated accessibility checks | axe checks pass in Chromium and Firefox runs |
| SEO basics | Meta description and `robots.txt` added; Lighthouse SEO 100 on mobile and desktop |
| Lighthouse lab audit (production homepage) | Mobile: performance 90, accessibility 100, best practices 100, SEO 100; LCP 3.1 s, TBT 50 ms, CLS 0. Desktop: performance 99, accessibility 100, best practices 100, SEO 100; LCP 0.8 s, TBT 0 ms, CLS 0.041. First pass found low contrast; landing text colors were darkened and fonts consolidated to one preconnected link. Details in `PHASE7_FINAL_LAUNCH_HARDENING.md` section 9 |
| Content automated audit | 502 items and 126 exercises scanned; 0 draft markers, 0 option problems, 0 duplicate ids. `docs/PHASE7_CONTENT_REVIEW.md` |
| Screenshots and contact sheets | `screenshots/phase7/`, indexed in `docs/PHASE7_PRODUCT_REVIEW.md` |
| Production deployment of Phase 7 fixes | Worker `807b017a-6031-4659-87de-1e18912c0291`, Pages `8bac643b-b3b4-471e-bb76-b22356d1c169` (source `c98b744`); live health, forgot-password 200, robots, meta and signed-out redirect checked. See `DEPLOY.md` Phase 7 record |

## B. Remaining launch blockers (critical for paid public launch)

| Blocker | Current status | What closes it |
|---|---|---|
| Legal review and business identity | Open | Lawyer approval of six legal pages; registered name, address, jurisdiction, real retention periods |
| Real-mailbox email testing | Open | Authorized mailbox test for verification, reset, recovery, reminders, link expiry and Resend failure retry |
| Stripe test-mode validation | Open, blocked on test credentials | Add test keys/prices/webhook secret, run 18-step matrix, then remove checkout flag. Live payments need separate explicit approval |
| External uptime monitoring and error alerts | Open, owner choice needed | Monitor `/api/health` and `https://app.wiastro.com`; alert to a chosen mailbox or pager |
| Scheduled off-site D1 export | Open, owner decision | Choose storage and schedule; Time Travel covers short-term recovery |
| Physical-device and browser coverage | Open | Safari/WebKit, Edge, iOS Safari, Android Chrome on real devices or supported hosts |
| Manual screen-reader validation | Open | VoiceOver / NVDA / TalkBack pass on key journeys |
| Human content/professional sign-off | Open | Social/emotion content, tier calibration, brain-claim sourcing, exercise-name decisions |
| Authenticated write-route rate limits | Open review item | Add or explicitly accept session-based protection |

## C. Owner approvals required

1. Stripe test-mode credentials, test prices, webhook secret and a validation window. Do not send secrets in chat; save them as Worker secrets or project secrets as documented.
2. Explicit approval before enabling live payments (`ALLOW_LIVE_PAYMENTS=true` / live keys). This has not been given and payments stay off.
3. Real test mailbox access for email verification.
4. Uptime monitor and alert destination (free tier acceptable) and backup storage decision.
5. Legal/business-identity and privacy-retention sign-off.
6. Confirm `REMINDER_SIGNING_KEY` is set on production (do not paste the value) and confirm the Workers plan backup window.
7. Sign-off from a counsellor/psychologist for social-emotion content and a teacher/assessment editor for tiers.
8. Approval of public launch timing and announcement.

## D. Post-launch improvements

- Further split the app shell and engine chunks; convert logo images to WebP/AVIF; consider self-hosting or subsetting fonts to remove the render-blocking Google Fonts stylesheet; measure field Core Web Vitals after first users arrive.
- External error tracking and richer ops dashboards; status/incident communication.
- Add rate limits to authenticated write routes if traffic shows abuse.
- Expand thin vocabulary and analogy explanations; remove legacy `QUIZ_BANK`; add content lint to CI.
- Add more unique mechanics/media where exercise names imply them.
- Add automated WebKit/Safari coverage on a host with the needed libraries.
- Consider a scheduled encrypted off-site D1 export with automated restore verification.
