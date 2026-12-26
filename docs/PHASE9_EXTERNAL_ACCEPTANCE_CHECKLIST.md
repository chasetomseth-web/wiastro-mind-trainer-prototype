# Phase 9 external acceptance checklist

Date: 26 December 2026. Live payments stay off. Do not publicly launch WiAstro without explicit owner approval.

> Superseded for Phase 11 planning by `docs/PHASE11_OWNER_CHECKLIST.md`, which covers every open gate with owner steps, Freebuff follow-up and verification. This file stays as the Phase 9 acceptance record.

This checklist separates work the assistant can finish alone from work that needs the owner, a credential, a mailbox, a device, a reviewer or an approval. No item below is marked done until it has a dated result in the Phase 9 evidence or the owner's records.

## A. Tasks the assistant can complete independently

These tasks need no new owner decision. They can run when the Phase 9 code is ready and the owner has not changed scope.

- [ ] Run the full local test suite: `npm test` (API + web unit tests).
- [ ] Run the full Playwright suite: `npm run test:e2e`. This needs the local Worker, D1 and Vite servers. It covers desktop and mobile Chromium.
- [ ] Run the content audit: `node scripts/phase9-content-audit.mjs`. Review the output for broken answers, duplicates, weak explanations and unsupported claims.
- [ ] Run the production build: `VITE_API_URL=https://wiastro-api-prod.chasetomseth.workers.dev npm run build`.
- [ ] Apply the Phase 9 D1 migration to dev and production before deploying the new Worker: `npx wrangler d1 migrations apply wiastro-production -c worker/wrangler.toml --env production --remote`. The migration only adds columns and tables. It does not delete or rewrite existing rows.
- [ ] Deploy the Phase 9 Worker with `npx wrangler deploy -c worker/wrangler.toml --env production`.
- [ ] Deploy the frontend with `npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch main --commit-dirty=false` after a clean commit.
- [ ] Confirm `/api/health` still reports `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"` and `emailConfigured:true`.
- [ ] Run production smoke checks with isolated test accounts: registration with age acceptance, existing-account age gate, leaderboard opt-in and rank, one community post, comment, reaction, follow, block, report and moderation action.
- [ ] Delete all production test accounts through the in-app delete flow. Confirm production has 0 test users, 0 test posts, 0 test comments and no test leaderboard rows.
- [ ] Take desktop and mobile screenshots for the final report. Use only test accounts or empty states. Do not seed fake posts, fake users or fake rankings in production.
- [ ] Verify all nine legal routes return HTTP 200 and that the age gate and policy links render correctly.
- [ ] Keep `DEPLOY.md`, `LEGAL_REVIEW.md`, `LAUNCH_CHECKLIST.md` and the Phase 9 final report current.
- [ ] Record actual test results and deployment ids. Do not report unrun checks as passed.

## B. Tasks that need owner participation, credentials or approval

### B1. Stripe test-mode validation

Needs: owner Stripe account and test credentials. Assistant can run the test matrix after the owner saves the secrets.

- [ ] In Stripe **Test mode**, create `WIASTRO Premium` with monthly US$7.99 and annual US$59.00 recurring prices.
  - [ ] Create a test webhook endpoint for the chosen Worker with `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted`, `invoice.paid`, `invoice.payment_failed` and `charge.refunded`.
- [ ] Save these on the dev Worker (recommended, with the preview site) or on the production Worker for a short test window. Never put secrets in a file or chat.
  - `STRIPE_SECRET_KEY` = test key `sk_test_...`
  - `STRIPE_WEBHOOK_SECRET` = test signing secret `whsec_...`
  - `STRIPE_PRICE_MONTHLY` = monthly test `price_...` id
  - `STRIPE_PRICE_YEARLY` = annual test `price_...` id
- [ ] Set `PAYMENTS_ENABLED=true` only for the test window. Never set `ALLOW_LIVE_PAYMENTS` or a live key during validation.
- [ ] Tell the assistant when the values are saved. Run the 18-row matrix in `docs/STRIPE_TEST_PLAN.md` and record each result.
- [ ] Set `PAYMENTS_ENABLED=false` or remove it after the test. Confirm `/api/health` shows payments off again.
- [ ] Confirm prices, renewal terms, cancellation and refund wording match the Subscription and Billing Policy. Document the 30-day money-back process.
- [ ] Live keys, live prices, `ALLOW_LIVE_PAYMENTS` and paid launch need separate explicit owner approval.

### B2. Real email delivery testing

Needs: an inbox the owner controls.

- [ ] Confirm the Resend sending domain and `support@wiastro.com` sender are verified.
- [ ] Run rows 1–13 in `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` with a real mailbox: verify, resend, reset, used/expired links, old password fails, reminders, unsubscribe, recovery and deleted-account login.
- [ ] Add a moderation notice test: report a test post, remove it as admin, and confirm the author receives the reason and support@wiastro.com appeal path.
- [ ] Record arrival time, inbox/spam result and any Resend errors.
- [ ] Check `GET /api/admin/ops` (`email.failures24h`, `lastFailureAt`) after the tests.

### B3. External uptime monitoring

Needs: a monitoring account or Cloudflare notification settings owned by the owner.

- [ ] Add a monitor for `https://wiastro-api-prod.chasetomseth.workers.dev/api/health` every 5 minutes. Expect HTTP 200 and keyword `"ok":true`.
- [ ] Add a monitor for `https://app.wiastro.com` every 5 minutes. Expect HTTP 200.
- [ ] Send down and recovery alerts to a mailbox the owner checks.

### B4. Error notifications

Needs: owner alert destination and approval for any paid plan.

- [ ] Enable the Cloudflare Workers error notification available on the current plan.
- [ ] Send alerts to the same mailbox as uptime alerts.
- [ ] Until alerts exist, review `/api/admin/ops` daily during beta.
- [ ] Do not add a paid plan without owner approval.

### B5. Scheduled backups

Needs: owner choice of encrypted storage and retention.

- [ ] Choose an encrypted off-site destination for D1 exports.
- [ ] Schedule periodic exports and test one restore into a non-production database.
- [ ] Confirm the backup window matches the policy: up to 90 days for backups. D1 Time Travel alone is not an off-site backup.
- [ ] Confirm retention for `ops_events`, `rate_limits`, `billing_events`, `stripe_events`, `reports`, `moderation_actions`, Cloudflare logs, Resend logs and Stripe records.
- [ ] Add a retention cleanup plan for moderation history and billing tables before payments go live.

### B6. Safari and physical-device testing

Needs: real devices or a browser farm.

- [ ] Test Safari on macOS and iOS: registration, age gate, leaderboards, community feed, post composer, comments, reactions, follow, block, report, settings and moderation.
- [ ] Test Edge on desktop if available.
- [ ] Test at least one physical iPhone and one physical Android device: layout, touch targets, keyboard use, image uploads (none required), safe-area spacing and scrolling.
- [ ] Record device, OS and browser versions and any failures.
- [ ] WebKit, Safari, Edge and physical devices are not covered by the Chromium/Firefox automated runs.

### B7. Manual accessibility testing

Needs: screen reader and keyboard tester.

- [ ] Test Community, Leaderboards, public profiles, post composer, comments, settings, moderation and age confirmation with VoiceOver (macOS/iOS) or NVDA (Windows) and keyboard only.
- [ ] Check focus order, focus return after dialogs close, error announcements, label names, contrast and reduced motion.
- [ ] Run axe on new pages and record results.
- [ ] Review the Accessibility Statement and update known limits honestly.

### B8. Legal and educational review

Needs: qualified US/Canada lawyer and qualified psychology/education reviewer.

- [ ] Lawyer reviews all nine policies and the matrix in `docs/PHASE9_POLICY_COMPLIANCE.md`.
- [ ] Lawyer approves the policy wording changes in that document: leaderboard opt-in, signed-in community, subscription cancellation on delete, content removal on delete, refund path, self-attested age and retention of moderation records.
- [ ] Confirm business identity, liability, consumer rights, privacy rights and retention.
- [ ] Confirm subprocessor wording and whether a named list is needed.
- [ ] Education/psychology reviewer checks the 126 exercises and 502 content items, especially social/emotion items, difficulty tiers and explanations.
- [ ] Do not claim professional validation before the reviewer signs off in writing.

### B9. Age verification requirements

Needs: owner decision.

- [ ] Decide whether self-reported 18+ confirmation is sufficient for launch. Phase 9 uses self-attestation only and says so in the UI.
- [ ] If stronger age assurance is required by law or policy, compare providers such as Stripe Identity, Persona and Yoti. Do not integrate one without owner approval, a contract and privacy review.
- [ ] Do not collect ID documents, selfies or date of birth unless a chosen provider and legal review need them.
- [ ] Never claim age or identity is independently verified unless a real check has run.
- [ ] Confirm the support process for reports that a minor created an account.

### B10. Community moderation readiness

Needs: owner appointment and operating rules.

- [ ] Name at least one admin account. Do not use a shared personal login.
- [ ] Review the Community Guidelines text and the report reasons.
- [ ] Set response times for reports, content removal and appeals. The policy says users have 30 days to appeal and the aim is a reply within 30 days.
- [ ] Monitor support@wiastro.com for moderation appeals and minor-account reports.
- [ ] Confirm moderation notice emails send through Resend and include the reason and appeal path.
- [ ] Review the admin action history regularly. Keep `moderation_actions` free of emails and names.
- [ ] Decide how to handle repeat abuse, spam and ban evasion. Code handles rate limits and suspension; the owner decides final policy and appeals.

## C. Production acceptance test plan (assistant-led with owner approval)

Use isolated test accounts only. Do not seed fake activity. Do not leave data behind.

1. Create two test accounts through the UI: account A and account B. Confirm age and policy boxes are required.
2. Check that an older test account without age confirmation is sent to `/age-confirmation` before the app.
3. Account A: set display name and avatar, keep profile private, opt into leaderboards with anonymous identity, complete one exercise, confirm rank appears only after opt-in.
4. Account B: confirm A's private profile hides details, follow A, confirm follow request, approve it from A, confirm followers-only post becomes visible to B.
5. Account A: create a text post, share one session card, comment, reply, react, edit and delete. Account B: follow, react, comment, report a post and block A. Confirm blocked content is hidden and interactions fail.
6. Admin: review the report, remove content, restrict a user, suspend and reinstate a user, then check action history. Confirm the targeted user gets the notice when email is configured.
7. Account A: export data. Confirm the export has consent records, profile, own posts, own reports and ranked-session summary, and no other user's email.
8. Delete both test accounts through the in-app flow. Confirm posts, comments, follows, blocks, reports and leaderboard rows for those users are gone.
9. Query production D1 to confirm no test rows remain in `users`, `profiles`, `posts`, `comments`, `reactions`, `follows`, `blocks`, `reports`, `ranked_sessions`, `leaderboard_snapshots` or `leaderboard_badges`. Keep only justified opaque `moderation_actions` if needed for the drill, or delete the drill rows if they contain no real safety value.
10. Confirm `/api/health` still shows payments off.

## D. Exact env var reference

| Variable | Where | Purpose | Rule |
|---|---|---|---|
| `STRIPE_SECRET_KEY` | Worker secret on dev or production Worker | Stripe API key | Test key `sk_test_...` only for validation. Never in a file or chat. |
| `STRIPE_WEBHOOK_SECRET` | Worker secret | Verify webhook signatures | Test webhook secret only. |
| `STRIPE_PRICE_MONTHLY` | Worker var or secret | Monthly $7.99 test price id | Test price id only. |
| `STRIPE_PRICE_YEARLY` | Worker var or secret | Annual $59 test price id | Test price id only. |
| `PAYMENTS_ENABLED` | Worker var | Open checkouts for the test window | Set `true` only during test-mode validation. Remove or set `false` after. |
| `ALLOW_LIVE_PAYMENTS` | Worker var | Live key gate | Do not set. Needs explicit owner approval after all checks pass. |
| `RESEND_API_KEY` | Worker secret | Send email | Already set on production. Confirm real delivery through the mailbox test. |
| `REMINDER_SIGNING_KEY` | Worker secret | Sign reminder unsubscribe links | Already set on production. |

## E. Final launch approval gate

All items below must be true before any public launch announcement or live payment key:

- [ ] Phase 9 automated tests and production acceptance pass with results recorded.
- [ ] Production test data is cleaned up.
- [ ] Legal review is complete and policy wording changes are approved.
- [ ] Educational/psychology review is complete or the owner accepts the risk in writing.
- [ ] Stripe test-mode matrix passes, or paid launch is explicitly deferred while free launch is considered.
- [ ] Real mailbox acceptance passes.
- [ ] Uptime monitor, error alerts and off-site backups are live.
- [ ] Physical-device, Safari/Edge and manual accessibility checks are done or the owner accepts the remaining gaps in writing.
- [ ] An admin is named and moderation response, appeal and minor-account processes are agreed.
- [ ] Age verification approach is approved (self-attestation or a provider).
- [ ] Owner gives explicit approval for public launch.
- [ ] Owner gives separate explicit approval for live payments and `ALLOW_LIVE_PAYMENTS`.

Until every required box is checked, WiAstro stays in controlled acceptance. Do not enable live payments. Do not announce a public launch.
