# End-to-end browser test report — 24 December 2026

All checks were run in a real browser against the deployed sites. Test accounts used
`e2e.*@example.com` addresses. Every test account was deleted, and both databases were
checked to hold 0 users afterwards.

Sites: production `https://app.wiastro.com` with API `https://wiastro-api-prod.chasetomseth.workers.dev`;
development preview `https://preview.wiastro-mind-trainer.pages.dev` with API `https://wiastro-api.chasetomseth.workers.dev`.

| # | Scenario | Where | Steps | Result |
|---|---|---|---|---|
| 1 | Registration and login | Production | Register through the form → `/welcome`; complete the 10-step setup → `/app`; reload → still signed in; log out and log in again on a second browser context | Pass. Account created, setup saved, second context signed in and saw the same name and streak. |
| 2 | Email verification (dev mode) | Preview | Register → open `/verify-email` → "Send a new link" → open the dev link → check account | Pass. Page says "Your email address is verified"; `/api/auth/me` returns `emailVerified:true`. |
| 3 | Password reset (dev mode) | Preview | `/forgot-password` → "Send reset link" → open the dev reset link → set a new password | Pass. Reset page confirms; old password login returns 401, new password returns 200; reset link works once. |
| 4 | Email off in production | Production | Account page, `/verify-email`, `/forgot-password` before the Resend key is set | Pass. Account shows "Verification email is not switched on yet"; no verify banner; reset page explains email is not switched on; API forgot-password returns 503. |
| 5 | Account settings | Production | Change name → reload; change password | Pass. Name persists; password message "Your password is changed. Other devices are signed out." New password logs in; old password 401. |
| 6 | Data export | Production | Call export from the signed-in app | Pass. HTTP 200; contains user and progress (version, sessions); no `password_hash`. |
| 7 | Account deletion | Production | Account → Delete account… → confirm with password | Pass. Redirected to `/login`, session token cleared, login rejected (401), production D1 shows 0 users, 0 sessions, 0 progress rows. |
| 8 | Local progress migration | Production | Put a full legacy `wiastro_data_v1:<email>` record in `localStorage`, then register that email | Pass. Landed on `/app` as "Legacy User"; 2-day streak; legacy plan reasons kept; export shows sessions, game stats, records, trophies, lessons, articles, reviews, cards, custom deck, coach message, Trail Making run, fit-test history, brain profile, settings, personalize, focus all intact. Local key cleared. Second run after the loading fix: version 1, no conflict notice. |
| 9 | Cross-device sync | Production | Second browser context logs in with the same account | Pass. Sees renamed account, streak and game stats from the first context. |
| 10 | Multiple users | Production | Register a second account in a fresh context; read own data; try admin route; check first user's data | Pass. Second user starts empty, gets 403 on `/api/admin/users`, and the first user still has exactly their 3 sessions. Test user deleted. |
| 11 | Concurrent progress updates | Production | Two browser contexts open Mental Math from the same version; start both drills and answer 12 trials in each at the same time | Pass. One save won; the other got 409 and merged: notice "Your progress was open in another browser too. Both copies were combined. No sessions were lost." Both contexts show 3 sessions after reload; export has all 3 session ids (1 old + 2 new), `gameStats.sessions = 3`, best = 100, version 7. |
| 12 | Failed network request | Production | Abort `PUT /api/data`; change daily goal 20 → 35; then restore network and change to 45 | Pass. Alert: "Could not reach the server. Check your connection and try again. Your newest changes are still in this tab and will be sent when the connection returns." Value stayed 35 in the tab. Next save cleared the alert and saved 45; sessions still 3. |
| 13 | Mobile layout (390×844) | Production | Home, Account, Mental Math, Progress | Pass. No horizontal overflow on any page; screenshot of Home reviewed. |
| 14 | Desktop layout (1440×900) | Production | Home, Account, Mental Math, Progress | Pass. No horizontal overflow; screenshot of Home reviewed. |
| 15 | Console / network errors | Production | Checked during the runs above | No failed API requests or page errors were reported on normal flows. |

Automated checks run in the same session:

- `npm run test:api` — 37/37 pass (real workerd + D1): auth, sessions, verification, reset,
  account, export, deletion, isolation, admin, rate limits, CORS, conflict 409s, two
  simultaneous-save races, Resend payload and failure, production email-off states, full
  legacy migration.
- `npm run test:web` — 26/26 pass: API client, email sender, local-progress migration,
  conflict merge (sessions, stats, assessments, fit tests, trophies, cards, lessons, decks,
  coach, plan, three-way settings).
- `npm run build` — pass.

Not yet checked with a real inbox: production email delivery. This needs `RESEND_API_KEY`
(see `DEPLOY.md`). The Resend request format, sender, subject, link text and error handling
are covered by automated tests with a mocked Resend endpoint.
