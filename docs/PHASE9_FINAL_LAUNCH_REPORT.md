# Phase 9 final launch report — social features, age confirmation and acceptance

Date: 26 December 2026. This report separates what is implemented and verified from what still needs owner action, external accounts, devices or approvals. It does **not** declare WIASTRO ready for public launch and gives no readiness percentage. Live payments remain disabled (`/api/health`: `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`). No public launch was performed. No fake community activity or leaderboard data was left in production.

## 1. Completed and verified features

### 1.1 Leaderboards
- Opt-in participation, off by default, with unique public display name, preset avatar and an anonymous "Anonymous Trainer" option.
- Global, weekly, monthly, all-time, by-skill and by-exercise boards; board/period filters; pagination; empty states that do not invent participants.
- Personal rank, percentile among participating members, current position, movement from the latest earlier daily snapshot, rank history, leaderboard badges (gold/silver/bronze) and milestone badges.
- Server-side validation from saved completed training sessions on progress save/import and lazy sync. Deduplicates by session id; rejects bad level, score, date, accuracy and totals; excludes fit-test/assessment rows; flags suspicious sessions and keeps them out of rankings.
- Scoring: `round(score × levelWeight × accuracyFactor)`; `levelWeight = 0.5 + 0.08 × level` (clamped 1–10); `accuracyFactor` is 1 at ≥90%, 0.85 at ≥70%, 0.7 at ≥50%, 0.5 below. Only the best session per exercise per UTC day counts, maximum 25 counting sessions per day. Weekly/monthly roll up qualifying sessions.
- Server builds all leaderboard payloads; clients cannot submit scores, ranks or totals.
- Public rules explain scoring, fairness, periods and privacy. Suspicious entries can be reported in-app.
- Leaderboard and community APIs require 18+ policy acceptance. Anonymous entries still carry an opaque server user id for moderation but the UI does not link anonymous entries to profiles.

### 1.2 Community and public posts
- Signed-in community feed with Community feed and Following tabs, pagination, loading skeletons and empty states.
- Server-built branded share cards for training results, milestones, streaks and leaderboard ranks. The client sends only the user's chosen `shareKey`; the server builds the payload from the user's own data.
- Text posts, public or followers-only visibility, captions, editing and deletion; comments, replies and comment deletion; reactions (like/love/clap/celebrate); follow/unfollow; follow requests for private profiles; report and block/unblock.
- Public profile opt-in (off by default): display name, short bio, preset line-icon avatar, public posts and badges. Private profiles show only name/avatar/status and need approved follow requests.
- Never public: email, private account name, assessment answers, private progress, full training history or marketing permission.

### 1.3 Moderation
- Community guidelines page; report posts, comments, profiles and suspicious leaderboard entries; "my reports" status tracking.
- Admin moderation dashboard (`/app/moderation`, role-protected): report queue with status filters, reporter/target/preview context, dismiss, hide/remove content, restrict community access, suspend account, reactivate, and an action-history view.
- Suspensions block login and API use and sign out active sessions; hidden/removed content disappears from feeds. Rate limits and duplicate checks reduce spam.
- Blocking hides content in both directions and removes follows.
- Account deletion removes active posts, comments, reactions, follows, blocks, reports targeting the account, profile, ranked sessions, snapshots, badges and progress. Moderation action history is retained with opaque ids and no live account link (retention period still needs owner decision).

### 1.4 Age and policy acceptance
- Registration requires an explicit 18+ checkbox and explicit Terms of Service + Privacy Policy acceptance; both links stay in the same tab.
- Under-18 rejection returns HTTP 403 with eligibility messaging; missing checks return HTTP 400.
- Stored per user: `age_confirmed`, `age_confirmed_at`, `age_method='self_attestation'`, `terms_version`, `terms_accepted_at`, `privacy_version`, `privacy_accepted_at`. Current versions are `2026-12-25` for Terms and Privacy. Terms and Privacy share an explicit acceptance checkbox and the same timestamp.
- Existing accounts without current confirmation are redirected to `/age-confirmation` before using the app; community/leaderboard APIs return 403 until confirmed.
- UI says age is self-reported and not independently verified. No identity documents, date of birth or selfies are collected.
- No independent age-verification provider is integrated. Provider options (for example Stripe Identity, Persona, Yoti) need owner approval, contract and privacy review first.

### 1.5 Free/Premium and content ownership
- Community and leaderboards are open to free and Premium accounts; no community feature is Premium-only. Premium account gates from Phase 8 are unchanged.
- Posts record `ownership_basis` (`free_assignment` for free accounts, `premium_license` for Premium) and `plan_at_publish`; plan changes affect only new posts.
- Marketing permission is a separate profile flag, default off, with its own consent timestamp. Posting never grants marketing rights. Composer copy states this.
- Payments stayed off; no checkout, portal or webhook was enabled.

### 1.6 Design, content and first-time UX
- New UI uses existing brand colours, typography, line icons, cards, focus styles and responsive layout. Community is one main-nav item; Leaderboards, Community & privacy, Moderation (admin), guidelines, public profiles and the composer are organized inside community/account areas.
- Desktop and mobile screenshots show no horizontal page overflow on community, leaderboards, compose, public profile, settings, moderation, guidelines, account and age-confirmation pages. Phone layouts are single-column.
- Content review covered all 126 exercises and 502 content items. Fixed 4 content defects with IDs preserved (`logic-25`, `social-feeling-44`, `social-feeling-75`, `social-feeling-94`). Audit reports 126 exercises, 16 engines, 12 skills, 0 duplicate prompts, 0 weak explanations, 0 option problems, 0 instruction/name mismatches, 0 unsupported strong claims, and 9,160 generated questions with 0 failures. Full record: `docs/PHASE9_CONTENT_REVIEW.md`. This is an automated content audit, not a professional psychology/education review.
- First-time journey checked through E2E and screenshot review: landing → login/register with 18+ and policy checkboxes → onboarding → baseline assessment → first training → daily plan → progress → leaderboards/community → settings/privacy → account deletion. Fixed genuine issues: removed separate-tab legal links on sign-up so mobile users keep form state; `api.js` now handles an aborted response body during fast navigation without a console error; profile badge keys are unique when a member earns several badges; community avatars/reactions use the existing line-icon set instead of emoji.

### 1.7 Privacy and data management
- Private-by-default profiles and leaderboard opt-in; explicit post visibility; separate marketing consent.
- Account export includes progress, consent records (age, policy versions/timestamps, marketing permission), community records and leaderboard records, with no password hash.
- Deletion removes active community content and leaderboard data; private training data never becomes public automatically.
- Admin APIs require an admin role; non-admins get 403.

## 2. Policy-to-product compliance checklist

Full policy-by-policy mapping, status labels and notes: `docs/PHASE9_POLICY_COMPLIANCE.md`. Summary:

| Policy area | Status after Phase 9 |
|---|---|
| Age and policy acceptance | Implemented and verified; independent age verification provider not chosen (owner decision) |
| Leaderboard participation, scoring, privacy | Implemented and verified; policy wording update suggested for opt-in default (owner/lawyer) |
| Community, public profiles, ownership, deletion, marketing permission | Implemented and verified; signed-in audience and deletion wording updates suggested |
| Moderation, reporting, blocking, appeals, action history | Implemented and verified; human moderation staffing and retention period need owner action |
| Free vs Premium access | Verified unchanged; community/leaderboards open to both; payments off |
| Privacy rights, export, consent records, retention | Export/consent/deletion implemented and verified; retention schedule and legal review remain owner actions |
| Medical/cognitive disclaimers and educational claims | Existing disclaimers retained; content audit passes; professional review remains open |
| Third-party services, cookies, security | Existing providers unchanged; legal review open |
| Accessibility statement | Automated axe/keyboard checks pass; manual screen-reader and device testing open |

Policy wording changes needed for owner approval are listed in `LEGAL_REVIEW.md` under "Phase 9 update": leaderboard opt-in default, signed-in community wording, exact public leaderboard data list, active deletion vs retained moderation history, moderation/report retention, self-attestation wording, refund/support process, one-account-per-person limits.

## 3. New database migration

- Migration: `worker/migrations/0005_phase9.sql` (42 SQL commands, additive only; no rows deleted or rewritten).
- Adds `users` columns: `age_confirmed`, `age_confirmed_at`, `age_method`, `terms_version`, `terms_accepted_at`, `privacy_version`, `privacy_accepted_at`, `account_status`, `community_suspended`, `community_suspended_at`, `community_suspended_reason`.
- Creates tables: `profiles`, `posts`, `comments`, `reactions`, `follows`, `blocks`, `reports`, `moderation_actions`, `ranked_sessions`, `leaderboard_snapshots`, `leaderboard_badges` with indexes/constraints.
- Applied to local dev D1 and remote production D1 (`wiastro-production`, database id `241bd772-62fc-4dff-9887-e315274d639b`) on 26 December 2026.
- Production D1 Time Travel bookmark before migration: `0000002a-00000000-0000514d-2773a2cd86ff950240582fc16053d6d5`. To restore: `npx wrangler d1 time-travel restore wiastro-production -c worker/wrangler.toml --env production --remote --bookmark 0000002a-00000000-0000514d-2773a2cd86ff950240582fc16053d6d5` (this would remove data written after that bookmark).
- Existing production rows before migration: 0 users, 0 user_data. After acceptance cleanup all Phase 9 tables are 0.

## 4. Test results

| Check | Result |
|---|---|
| API/Worker tests (`npm run test:api`) | **80 passed** (4 files), including Phase 9 tests for age/policy, leaderboard scoring/eligibility/privacy, community, comments/reactions/follows/blocks, reports/moderation/admin, free/Premium ownership, account deletion/export and cloud sync |
| Web unit tests (`npm run test:web -- --run`) | **193 passed** (18 files) |
| Full Playwright suite (`node e2e/run.mjs --workers=4`) | **78 passed, 12 skipped, 0 failed** (90 tests; 8.2 minutes; desktop Chromium + mobile Chromium emulation; includes all 16 engines, full 12-skill assessment, training, progress, anti-repetition, accounts, Premium gates, layout, accessibility, legal links and Phase 9) |
| Phase 9 browser tests (`e2e/phase9.spec.js`) | 7 desktop tests (community sharing/followers/reactions/comments/follow/report; leaderboards named/anonymous/empty/rules; settings opt-out; layouts; admin protection + deletion cleanup; blocking; age registration) plus mobile layout/registration coverage; pass in full run |
| Firefox subset (`node e2e/run-firefox.mjs e2e/landing.spec.js e2e/accounts.spec.js e2e/layout.spec.js e2e/accessibility.spec.js e2e/phase3.spec.js e2e/phase9.spec.js`) | **27 passed, 2 skipped**, 0 failed |
| Content audit (`node scripts/phase9-content-audit.mjs`) | 502 items, 126 exercises, 16 engines, 12 skills; 0 duplicate prompts/ids, 0 weak explanations, 0 option problems, 0 name/instruction mismatches, 0 strong unsupported claims; 9,160 generated questions, 0 failures |
| Production build (`VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build`) | Success; live assets match build |
| Production acceptance (`scripts/phase9-production-acceptance.mjs`) | **62 checks passed**, 0 failed; 3 throwaway accounts created and deleted |

Production acceptance verified live on `https://app.wiastro.com` and `https://wiastro-api-prod.chasetomseth.workers.dev`: health and payments off; homepage and all nine policy routes plus data-requests return 200; registration rejects missing acceptance (400) and underage confirmation (403) with 18+ messaging; acceptance stored as self-attestation with versions/timestamps; cloud sync saved ranked sessions; A shared a server-built training card; B posted, reacted, commented; A followed B and reported B's post; followers-only post hidden from B until accepted follow, then visible in following feed; block hid B's content from A and unblock restored; public profile and feeds exposed no emails; leaderboard showed named A and "Anonymous Trainer" without B's name or emails; personal rank/percentile present; export included consent records and no password hash; signed-out `/app` redirected to `/login`; live registration showed both checkboxes; signed-in desktop feed/leaderboards and mobile community rendered with no console errors and no horizontal overflow; existing-account flow routed an unconfirmed test account to `/age-confirmation`, blocked community API (403), then cleared the gate after confirmation. All 3 test accounts were deleted via `DELETE /api/account` (200), login returned 401, sessions were invalid, and production D1 was verified 0 in users, user_data, profiles, posts, comments, reactions, follows, blocks, reports, moderation_actions, ranked_sessions, leaderboard_snapshots and leaderboard_badges.

Environment limits: browser tests are Chromium desktop and emulated Pixel 7 mobile plus desktop Firefox against the local Worker/D1/Vite stack and live production. No physical device was used. Safari/WebKit and Edge were not run (WebKit could not launch in this sandbox; Edge unavailable). No manual screen-reader testing, legal review or professional content review was done. CI result for the push is tracked in GitHub Actions.

## 5. Desktop and mobile screenshots

Local acceptance captures with clearly temporary test accounts in the local dev database only (never production): `screenshots/phase9/`
- Community: `community-desktop.png`, `community-mobile.png`
- Compose/share card and visibility: `compose-desktop.png`, `compose-mobile.png`
- Leaderboards (personal rank, badges, podiums, rules): `leaderboards-desktop.png`, `leaderboards-mobile.png`
- Public profile: `profile-desktop.png`, `profile-mobile.png`
- Community settings/privacy controls: `community-settings-desktop.png`, `community-settings-mobile.png`
- Guidelines: `guidelines-desktop.png`
- Account settings with age/policy card: `account-desktop.png`
- Moderation dashboard (local admin test account): `moderation-desktop.png`, `moderation-mobile.png`
- Registration with 18+ and policy checkboxes: `register-desktop.png`, `register-mobile.png`
- Existing-account age/policy confirmation: `age-confirmation-desktop.png`, `age-confirmation-mobile.png`

Live production captures from the isolated acceptance run (test accounts deleted after): `production-community-desktop.png`, `production-community-mobile.png`, `production-age-confirmation-desktop.png`. Production starts with honest empty states; no fake users, posts or rankings were seeded.

Screenshots were reviewed visually at desktop and mobile widths. Visual review does not replace physical-device or manual accessibility testing.

## 6. Remaining owner actions

These are in the practical order for launch readiness. The step-by-step checklist is `docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md`.

| Area | Owner action | Can the assistant do it now? |
|---|---|---|
| Stripe test-mode validation | Provide test-mode credentials, test prices and webhook secret in Freebuff project secrets / dashboard env, then validate Checkout, portal, webhook sync, cancellation, expiry and deletion; keep live keys off | No — credentials missing (no `STRIPE_*` secrets) |
| Real email delivery | Provide an authorized test mailbox; send verification, reset, resend, reminder and moderation-notice messages and confirm delivery | No — no authorized mailbox |
| Uptime monitoring | Create monitor for `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` (expect 200 and `"ok":true`) and `https://app.wiastro.com` every 5 minutes | No — owner account destination |
| Error notifications | Choose alert destination/account for API/client error events and test one alert | No — destination missing |
| Scheduled backups | Set scheduled D1 exports to owner-controlled off-site storage and test one restore into non-production | No — destination/storage account missing |
| Admin moderation readiness | Create the real production admin account using the existing admin procedure, name a moderator, define response times/appeal handling at support@wiastro.com, and keep the admin role limited | Partly — owner must identify the person and credentials |
| Legal review | Have a qualified lawyer review all nine policies, the Phase 9 wording updates and state/provincial privacy/consumer law | No — professional review |
| Age verification decision | Decide whether self-attestation is enough or approve a provider (Stripe Identity, Persona, Yoti); update Privacy Policy and obtain consent before integration | No — owner decision/procurement |
| Policy wording approvals | Approve updates in `LEGAL_REVIEW.md` Phase 9 section (opt-in leaderboards, signed-in community wording, deletion active removal vs audit history, retention periods, refunds, one account per person) | No — owner/lawyer approval |
| Professional content review | Have a qualified psychology/education professional review the 126 exercises and 502 items; do not describe the automated audit as professional validation | No — professional review |
| Safari, Edge and physical devices | Run real Safari/WebKit, Edge, iOS and Android checks including registration, age confirmation, community, leaderboards, sharing and moderation | No — devices/browsers unavailable |
| Manual accessibility testing | Test with real screen readers (VoiceOver/TalkBack/NVDA) and keyboard-only on physical devices | No — manual device testing |
| Optional independent monitoring/backup accounts | Decide providers/destinations if the owner has no preference | Assistant can set up once owner approves/connects accounts |
| Public launch | Give explicit approval; do not launch before the launch acceptance criteria below are met | No — owner approval required |

## 7. Remaining launch blockers

1. Stripe test-mode end-to-end validation is not done; payments stay off until validated and owner approves.
2. Real-mailbox email delivery for verification, reset, reminders and moderation notices is not accepted.
3. External uptime monitor, error alert destination and scheduled off-site backups are missing.
4. Legal review and approval of policy wording changes, including age/self-attestation, community audience, retention and leaderboard opt-in wording, are not done.
5. Independent age verification decision/provider approval is not done (the product is self-attestation only).
6. Production admin/moderator operation is not staffed or set up.
7. Professional content/educational review is not done.
8. Safari/WebKit, Edge, physical iOS/Android and manual screen-reader testing are not done.
9. Any live payment enablement or public launch requires explicit owner approval.

## 8. Optional post-launch improvements

- Rich link previews/OG images for public share pages or shareable branded cards (currently cards are in-app only).
- In-app notification center for follows, comments, reactions and moderation outcomes (email notices exist for moderation; in-app polish is optional).
- Moderation appeal form and templated notices, plus retention automation for reports/action history.
- Additional leaderboard views (friends-only or regional boards) and seasonal badges.
- Broader independent age-assurance integration if the owner chooses a provider.
- Localized share cards and stronger content-report triage tools as the community grows.
- Server-side moderation assistance for spam/harassment as volume grows; human review stays accountable.

## 9. Exact launch acceptance criteria

Launch (public availability and/or paid sign-up) is accepted only when all items below are true and recorded:

- [ ] Owner gives explicit written approval for public launch and, separately, for enabling live payments.
- [ ] Phase 9 deployment verified live: Worker and Pages versions recorded with rollback IDs; `/api/health` shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"` until payments are separately approved and switched.
- [ ] Production D1 has all migrations (`0001`–`0005`) applied; backup/time-travel bookmark recorded after final migration; scheduled off-site export configured and one restore tested.
- [ ] Production has 0 throwaway test accounts and no fabricated community/leaderboard activity; any real admin account is intentional and secured.
- [ ] Full automated suite passes on the final commit (unit, API, full desktop/mobile Playwright, build, CI).
- [ ] Stripe test-mode acceptance passes for Checkout, portal, webhook sync, cancellation, expiry, deletion interaction and refund process; live keys remain off until owner approval; prices match published prices.
- [ ] Real-mailbox email delivery passes for verification, reset, resend, reminders and moderation notices.
- [ ] External uptime monitor and error alert destination are live and tested; response process is named.
- [ ] Qualified lawyer has reviewed all nine policies and approved or corrected the Phase 9 wording updates (leaderboard opt-in, signed-in community, deletion vs audit retention, retention periods, self-attestation, refunds).
- [ ] Age verification decision is documented: either self-attestation is approved or a provider is integrated, consented and reflected in the Privacy Policy; UI never claims independent verification without it.
- [ ] Professional content review is complete or the owner formally accepts the automated audit limitation; no unvalidated medical/cognitive claims.
- [ ] At least one trained moderator/admin can access `/app/moderation`; response time, appeal route (support@wiastro.com, 30 days), suspension/deletion handling and retention are documented.
- [ ] Safari/WebKit, Edge, physical iOS and Android checks pass for registration/age, onboarding, training, progress, community, leaderboards, sharing and deletion.
- [ ] Manual accessibility check (screen reader and keyboard on physical devices) passes; known limits are documented in the Accessibility Statement.
- [ ] Final production smoke with isolated accounts passes, then test accounts are deleted and production D1 checked clean.
- [ ] Payments stay disabled until a separate owner decision; launch is not announced before owner approval.

## 10. Implemented versus awaiting external verification

| Area | Implemented and locally/production verified | Awaiting external verification or owner action |
|---|---|---|
| Leaderboards | Yes — scoring, validation, boards, privacy, movement/history/badges, empty states, reports, live production checks | Policy wording approval for opt-in default; broader abuse monitoring at scale |
| Community | Yes — posts, branded cards, visibility, reactions, comments/replies, follows/requests, blocks, reports, pagination, editing/deleting, production checks | Moderation staffing and retention decisions |
| Moderation tools | Yes — dashboard, removal, restriction, suspension, reports, action history, guidelines, deletion cleanup | Real admin setup, operational response process, appeal staffing |
| Age and policy acceptance | Yes — 18+ checkbox, under-18 rejection, versions/timestamps, existing-account gate, export, production existing-account flow | Independent age verification provider decision (not integrated) |
| Subscription/ownership alignment | Yes — free/Premium access, ownership basis, separate marketing permission default off; payments off | Stripe test-mode and live payment validation; policy/refund alignment |
| Privacy controls and export | Yes — opt-in profiles/leaderboards, post visibility, export, deletion cleanup, admin protections | Legal review, retention schedule, backup schedule |
| Content review | Automated audit across 126/502 passes | Qualified professional review |
| Design and UX | Desktop/mobile Chromium + Firefox checks, screenshots, no console errors/overflow | Safari/WebKit, Edge, physical iOS/Android, manual screen reader |
| Email | Existing Resend integration and mocks | Real-mailbox acceptance for all message types |
| Monitoring and backups | Health endpoint and error event capture exist | External uptime monitor, alert destination, scheduled off-site backup |

Engineering evidence: `docs/PHASE9_POLICY_COMPLIANCE.md`, `docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md`, `docs/PHASE9_CONTENT_REVIEW.md`, `DEPLOY.md` and `screenshots/phase9/`.
