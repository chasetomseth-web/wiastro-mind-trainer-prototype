# Phase 9 policy-to-product compliance checklist

Date: 26 December 2026. Status: Phase 9 is implemented and deployed. Automated tests, the content audit, the Firefox subset and production acceptance passed; exact results and evidence are in `docs/PHASE9_FINAL_LAUNCH_REPORT.md`. This checklist maps each policy promise to the product and separates external verification and owner decisions. No lawyer has reviewed the policies.

**Phase 10 update (26 December 2026):** the leaderboard opt-in wording in Terms 1.9 and Privacy 2.5, and the subscription wording on account deletion in the Account Deletion Policy 7.5, were corrected to match the product behavior. The policy effective date and stored acceptance versions moved from `2026-12-25` to `2026-12-26` (existing accounts would be asked to accept again; production had 0 accounts). Lawyer review of the revised text is still required. Current status and open items are in `LAUNCH_READINESS.md`.

Source policies: `src/LegalPages.jsx` (nine published pages, effective 25 December 2026) and `LEGAL_REVIEW.md`.

## Status labels

| Label | Meaning |
|---|---|
| Implemented in Phase 9 code | Code or schema exists in this change. Tests and live verification are still required. |
| Already implemented | Built before Phase 9 and covered by earlier tests. |
| External verification or owner action required | Needs a provider account, credential, mailbox, device, reviewer or approval. |
| Policy wording update suggested | Product behaviour is lawful and privacy-first, but the adopted text should change to match it. Owner and lawyer must approve. |
| Partial | Some of the promise is implemented. The remaining part is stated in Notes. |

## Policy-to-product implementation checklist

### Age and policy acceptance
- [x] Registration requires an 18+ age confirmation checkbox.
- [x] Registration requires explicit Terms of Service and Privacy Policy acceptance.
- [x] Store `age_confirmed`, `age_confirmed_at`, `age_method = self_attestation`, `terms_version`, `terms_accepted_at`, `privacy_version` and `privacy_accepted_at` on `users`.
- [x] Reject registration with explicit under-18 status with clear eligibility messaging.
- [x] Existing accounts without confirmation or with older policy versions go to `/age-confirmation` before using the app.
- [x] Community and leaderboard APIs require age confirmation.
- [x] No identity documents or sensitive identity data are collected.
- [x] UI states that age is self-reported, not independently verified.
- [ ] Owner decision: keep self-attestation or approve a real age verification provider.

### Leaderboards
- [x] Opt-in leaderboard participation, default off.
- [x] Unique public display name and avatar, plus an anonymous display option.
- [x] Opt out at any time; Premium users can opt out and still view boards.
- [x] Global, weekly, monthly and all-time boards.
- [x] Skill boards and individual-exercise boards.
- [x] Personal rank, percentile among participating users and movement from daily snapshots.
- [x] User rank history and badge/milestone recognition.
- [x] `ranked_sessions` built from saved completed sessions with server-side bounds, accuracy, date and duplicate checks.
- [x] Suspicious sessions are flagged and excluded from rankings.
- [x] Scoring uses level and accuracy weights, the best session per exercise per day, and a daily scoring-session cap.
- [x] Ranking rules are shown in the leaderboard UI.
- [x] In-app reporting of suspicious leaderboard entries.
- [x] Empty states do not fabricate users, activity or scores.

### Community and public posts
- [x] Community feed with pagination and loading states.
- [x] Public profiles are optional and off by default.
- [x] Display name, bio (short) and preset avatar. Email and account name are never public.
- [x] Posts for text, shared training session, achievement/milestone, streak and leaderboard rank.
- [x] Shared cards are built on the server from the user's own data after the user chooses a specific share item (`shareKey`).
- [x] Public or followers-only post visibility.
- [x] Private profiles use follow requests and approval.
- [x] Reactions (like, love, clap, celebrate).
- [x] Comments and one-level replies.
- [x] Edit and delete own post; delete own comment.
- [x] Follow, unfollow, following feed and follower counts.
- [x] Report post, comment, user or leaderboard entry.
- [x] Block and unblock a user; blocks hide content in both directions and stop follows and interactions.
- [x] Rate limits and duplicate-content checks reduce spam.
- [x] No direct member-to-member messaging, which matches Terms 1.8.
- [x] No private training data, assessment results or email addresses are auto-published.

### Moderation
- [x] Report reasons map to the standards in Terms 1.10.
- [x] Admin dashboard (`/app/moderation`, admin role only).
- [x] Moderators can remove posts and comments (status `removed`, hidden from feeds).
- [x] Moderators can restrict community posting without blocking training.
- [x] Moderators can suspend and reinstate accounts; suspension blocks login, revokes sessions and hides the user's public content.
- [x] Reporter can see report status and resolution note.
- [x] Three distinct open reports auto-hide content while an admin reviews it.
- [x] Administrative action history is stored in `moderation_actions`.
- [x] Moderation decision email when email sending is configured, with reason and 30-day appeal instructions.
- [x] Community guidelines page is available to members.
- [x] Owner named the initial administrator and moderator and set Gate 5 defaults on 31 December 2026: `support@wiastro.com` as moderation contact, reports acknowledged within 2 business days, 18+ self-attestation, underage-account process in `docs/RUNBOOK.md`. Production admin role set and live moderation test passed (28/28 checks); throwaway accounts deleted. Evidence `docs/phase11-evidence/gate5-moderation.md`.
- [x] Real mailbox acceptance for moderation emails passed 27 December 2026 (Gate 2); evidence `docs/phase11-evidence/email-matrix.md`.

### Free, Premium and content ownership
- [x] Free accounts can use community and leaderboard features.
- [x] Premium accounts can opt out of leaderboards and still view them.
- [x] Premium training gates are unchanged.
- [x] Each post records `ownership_basis` and `plan_at_publish` at publication.
- [x] Free member published content: assignment to Fitness Boise LLC d/b/a Wiastro in the post record.
- [x] Premium member published content: member keeps ownership and grants a licence.
- [x] Upgrading or downgrading changes ownership only for new posts.
- [x] Marketing permission is a separate opt-in flag, default off, with a timestamp. Posting never grants it.
- [x] No advertisements or advertising trackers are used.
- [x] Live payments stay disabled.

### Privacy, data and account deletion
- [x] Privacy defaults: private profile, leaderboard off, anonymous option, marketing off.
- [x] Public APIs never return email addresses or account names.
- [x] Admin-only routes check `role = admin`.
- [x] Account export includes consent records, profile, own posts, own comments, own reactions, own reports and ranked-session summary.
- [x] Account deletion removes account, progress, sessions, profile, posts, comments, reactions, follows, blocks, blocks received, reports, ranked sessions, snapshots and badges.
- [x] Deletion keeps `moderation_actions` as an opaque safety record with no email address.
- [x] Deletion cancels an active Stripe subscription before delete (stronger than policy wording).
- [x] Deleted user content is removed from active feeds and leaderboards.
- [x] Retention cleanup: expired rate-limit rows and ops events older than 90 days are removed daily.
- [ ] Off-site backup schedule is not set up.
- [ ] Support mailbox retention is a manual owner process.
- [ ] Owner and lawyer must confirm retention for moderation history and reports.

### Legal pages and support
- [x] Nine policy pages stay public and linked from sign-up, login, footer and legal pages.
- [x] Age and policy version constants align with the published effective date `2026-12-25`.
- [x] Medical and cognitive disclaimer remains visible and content makes no treatment claims.
- [x] Accessibility statement stays honest about known limits.
- [ ] Lawyer review of all nine pages and this checklist.
- [ ] Policy wording updates in the table below need owner approval.

## Detailed policy matrix

### 1. Terms of Service

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 1.1 Agreement | Using the service means accepting the Terms. | Registration now requires explicit Terms and Privacy acceptance. Acceptance is recorded with version and timestamp. | Implemented in Phase 9 code | Existing accounts accept on next visit at `/age-confirmation`. |
| 1.2 Eligibility | Adults 18+ in the US and Canada; accurate registration. | Required age checkbox at registration and confirmation page for existing accounts. Server rejects missing or negative confirmation. `age_method = self_attestation`. | Implemented in Phase 9 code; external verification or owner action required | Self-report only. No independent verification provider is integrated. |
| 1.3 Accounts | One account per person; no sharing or multiple accounts for score abuse. | Password hashing, sessions and rate limits already exist. Server-side score validation and suspicion flags reduce abuse. | Partial; external verification or owner action required | Code cannot prove one account per person. Owner reviews reports and suspicious cases. |
| 1.4 Free and Premium Services | Free training remains; Premium may add features. | Phase 8 gates stay. Community and leaderboards are open to free and Premium accounts. | Implemented in Phase 9 code | No community feature is made Premium-only. |
| 1.5 Acceptable Use | No cheating, bots, abuse, illegal content or restriction evasion. | Ranked-session bounds, accuracy checks, date checks, duplicate session ids, level/accuracy scoring weights and daily caps. Community rate limits, duplicate checks and reporting. Admin suspension. | Partial; external verification or owner action required | Automated checks catch clear manipulation. Human review handles the rest. |
| 1.6 Intellectual Property | WiAstro content stays owned or licensed; personal use only. | Existing site. Community Guidelines repeat the rule. | Already implemented | No change to WiAstro content ownership. |
| 1.7 User-Generated Content and Ownership | Free posts assigned; Premium posts licensed; ownership fixed at publication; separate permission for identifiable marketing use. | `posts.ownership_basis` and `posts.plan_at_publish` record the plan when posted. `profiles.marketing_permission` is separate, default off, with `marketing_consent_at`. Composer states the ownership rule. | Implemented in Phase 9 code | Marketing permission is never linked to posting. Owner must not use identifiable posts in ads without it. |
| 1.8 Public Sharing and Community Features | Users are responsible for public posts; no private info or copyrighted material; no direct messaging. | Public/followers visibility, report and block tools, guidelines, content checks by moderators. No chat or DM feature. | Implemented in Phase 9 code; policy wording update suggested | Privacy Policy 2.5 says "members or visitors". The feed needs a signed-in age-confirmed account. Ask lawyer to say "registered members". |
| 1.9 Leaderboards and Scores | Boards for cumulative, best, skill, level and exercise totals; immediate updates; username or anonymous; Premium opt-out; anti-cheat; report suspicious results; publish rules. | Global/skill/exercise boards with weekly, monthly and all-time periods; best-score stat; snapshots and movement; opt-in, display name, anonymous option and opt-out; validated `ranked_sessions`; suspicious flags; report target type `leaderboard`; rules shown in UI. | Implemented in Phase 9 code; policy wording update suggested | Policy says free members "remain eligible" and only Premium may opt out. Phase 9 makes participation opt-in for everyone and defaults to off for privacy. Owner and lawyer should approve that wording. Training level is used in scoring and shown on shared cards, not as its own board. |
| 1.10 Community Standards and Moderation | Ban harassment, hate, sexual content, violence, spam, medical misinformation, impersonation, private info, IP infringement and abuse. | Report reasons match these categories. Moderators can remove posts/comments. Three open reports auto-hide content. Rate limits and duplicate checks reduce spam. | Implemented in Phase 9 code; external verification or owner action required | The system does not automatically detect all prohibited text. Moderator review and user reports enforce the rules. |
| 1.11 Moderation Decisions and Appeals | Notify by email when reasonably possible; give reason and appeal path; 30-day appeal window; reply within 30 days. | Moderation action email includes reason and support@wiastro.com appeal path. Action history kept. | Implemented in Phase 9 code; external verification or owner action required | Resend delivery to a real inbox is not verified. Owner must monitor appeals. |
| 1.12 Account Suspension and Termination | Suspend or terminate for violations, cheating, abuse or risk; give notice where appropriate. | Admin `suspend_user` sets `account_status = suspended`, revokes sessions, blocks login and hides public content. Reinstate action exists. | Implemented in Phase 9 code | Suspended users contact support to appeal. |
| 1.13 Account Deletion | In-app deletion with confirmation; retained data per policy. | Account password confirmation exists. Deletion also removes Phase 9 profile, content, follows, blocks, reports, ranked data and badges. | Implemented in Phase 9 code; policy wording update suggested | Subscription cancellation is stronger than the policy. See section 7.5 note. |
| 1.14–1.20 Legal limits, liability, governing law | Educational use only; disclaimers; Idaho law and consumer rights. | Disclaimer page stays public. Content audit checks for unsupported claims. | Already implemented; external verification or owner action required | Lawyer review is still required. |
| 1.21 Changes to Terms | Update effective date; give notice where required. | Policy version `2026-12-25` stored at acceptance. A new version forces re-acceptance. | Implemented in Phase 9 code | Owner must bump version and update policy date when text changes. |
| 1.22 Contact | Support contact details. | Address and email stay on legal pages and support page. | Already implemented | Mailbox monitoring is an owner task. |

### 2. Privacy Policy

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 2.1 Introduction | Adults 18+ in the US and Canada. | Age gate and policy acceptance. | Implemented in Phase 9 code | No independent age check. |
| 2.2 Information We Collect | Account, training, public, transaction and technical data with minimization. | Account and progress data already exist. Phase 9 adds profile identity, posts, comments, reactions, follows, blocks, reports, consent and validation records. No ID documents. | Implemented in Phase 9 code | `rate_limits` stores an IP-based key for abuse control. It expires quickly and the daily cleanup removes expired rows. |
| 2.3 How We Use Information | Operate training, leaderboards, community, billing, support, security, moderation. | Scores feed validated leaderboards. Posts and shared cards support community. Admin moderation handles reports and appeals. | Implemented in Phase 9 code | Marketing use needs separate `marketing_permission`. |
| 2.4 Training Data and Personalization | Rule-based coaching; no third-party generative AI; not a medical record. | Coaching stays rule-based. Phase 9 adds no AI provider. | Already implemented | Content audit checks for medical overclaims. |
| 2.5 Public Information and Leaderboards | Users choose username or anonymous identity; Premium may opt out; free members eligible; no private history exposed. Leaderboard entries show scores, not private records. | Profile opt-in and anonymous flag. Leaderboard opt-in default off for all users. Public board entry shows display name or "Anonymous", avatar, points, sessions, best score, rank and movement. No email, private history or assessment results. | Implemented in Phase 9 code; policy wording update suggested | Policy says free members "remain eligible" and only Premium may opt out. Phase 9 requires opt-in from every member and defaults to off. Approve wording: "All members may opt in or out. Premium members keep viewing access when they opt out." |
| 2.6 User-Generated Content | Ownership follows plan at publication; private data not public; separate permission for identifiable marketing. | `ownership_basis`, `plan_at_publish` and separate `marketing_permission` (default off, timestamped). Shared cards come from the user's chosen server-built share item. | Implemented in Phase 9 code | Public profile and posts are opt-in. |
| 2.7 How We Share Information | Service providers; public sharing; legal requests; business transfer; no sale to advertisers. | Existing Cloudflare, D1, Resend and Stripe use. Phase 9 public data appears only after opt-in. No ad network or data broker added. | Already implemented; external verification or owner action required | Lawyer should confirm subprocessor list wording. |
| 2.8 Cookies and Similar Technologies | Essential cookies only; non-essential analytics and ads off without consent. | Session cookie, auth token in local storage, theme preference and essential app state. No analytics or ad cookies added. | Already implemented | Cookie Policy 5.4 says analytics may exist but standard practice keeps them off. Current product has none. |
| 2.9 Data Retention | Active data while needed; deleted account data within 30 days; backups up to 90 days; financial records up to 7 years; security logs up to 12 months; support up to 24 months. | Deletion removes active rows at once. Daily cleanup removes old rate limits and ops events after 90 days. `moderation_actions` is kept as an opaque safety record. | Partial; external verification or owner action required | Off-site backup schedule is missing. Time Travel window is set by Cloudflare plan. Support mail and moderation-record retention need owner rules. |
| 2.10 Account Deletion | In-app deletion with confirmation; retained data per policy. | In-app password confirmation. Deletes active account data and public content. Legal/safety action log kept without email. | Implemented in Phase 9 code | See section 7. |
| 2.11 Data Security | HTTPS, hashed passwords, admin access control, monitoring, backups, safe payment handling. | HTTPS via Cloudflare. PBKDF2 password hashes. Admin routes require `role = admin`. Session and rate-limit controls. Error logs are sanitized. | Already implemented; external verification or owner action required | Off-site backup and external alerting are still owner tasks. |
| 2.12 US Privacy Rights | Know, access, correct, delete, copy, opt out of sale/targeted ads, appeal. | In-app export and deletion. Profile and account fields can be corrected in settings. No sale or targeted ads. Support handles other requests and appeals. | Partial; external verification or owner action required | Owner needs a request log and response process. |
| 2.13 Canadian Privacy Rights | Access, correction, deletion, withdraw consent, regulator complaint. | Same export, correction, deletion and consent controls. Marketing and reminders have separate opt-outs. | Partial; external verification or owner action required | Support process and legal review needed. |
| 2.14 International Processing | Data may process in the US and provider locations. | Cloudflare, D1, Resend and Stripe locations as before. | Already implemented | Lawyer confirms cross-border wording. |
| 2.15 Children's Privacy | 18+ only; remove known under-18 accounts. | Age gate at registration and existing-account confirmation. Admin can suspend and delete an under-18 account after a report to support. | Implemented in Phase 9 code; external verification or owner action required | Self-report cannot detect every minor. Owner must act on reports sent to support@wiastro.com. |
| 2.16–2.17 Changes and Contact | Update date, notice for material changes, contact details. | Versioned acceptance; legal pages unchanged in Phase 9. | Already implemented | Bump policy version on any future text change. |

### 3. Medical and Cognitive Disclaimer

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 3.1–3.4 General information, not medical advice, scores limited, no clinical diagnosis | Product must not present training as diagnosis or treatment. | Disclaimer page stays public. Leaderboard and shared cards describe scores and levels only. Content wording audit checks unsupported claims. | Already implemented; external verification or owner action required | Professional content review is not complete. |
| 3.5 Coaching | Rule-based recommendations only. | Coach remains rule-based. Phase 9 adds no AI or health advice. | Already implemented | No change. |
| 3.6–3.8 Results vary, seek help, contact | Honest results wording and contact details. | Disclaimer page and support section remain live. | Already implemented | No change. |

### 4. Subscription and Billing Policy

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 4.1 Premium membership and prices | Optional Premium at $7.99/month or $59/year; free version remains. | Existing Stripe integration and Premium gates. Prices are used in checkout config only when payments are enabled. Community and leaderboards remain open to free users. | Already implemented; external verification or owner action required | Live payments are off. Real Stripe test-mode validation is not done. |
| 4.2–4.3 Automatic renewal, disclosures, no free trial | Disclose price, term and cancellation before purchase. | Existing checkout copy and Stripe hosted page. | Already implemented; external verification or owner action required | Confirm disclosures on a real test-mode checkout. |
| 4.4 Cancellation | Cancel any time; access ends at period end; portal where bought directly. | Stripe billing portal route exists. Account page explains cancellation. | Already implemented; external verification or owner action required | Test the real portal in Stripe test mode. |
| 4.5 30-Day Money-Back Guarantee | First-time subscribers may request a refund within 30 days by email or in-app support. | Support by email exists. No automated refund request tool. | External verification or owner action required | Owner must document the refund process. Policy says "or use the available in-app support process". A simple in-app support link or mailto may be enough, but confirm wording with lawyer. |
| 4.6–4.8 Legal refunds, failed payments, price changes | Consumer rights remain; failure may restrict Premium; notice before price changes. | Existing failed-payment webhook handling and plan updates, tested with mocks. Price changes are manual in Stripe. | Already implemented; external verification or owner action required | Test failure and recovery with Stripe test mode. |
| 4.9–4.10 Benefits and contact | Premium benefits described; contact details. | Premium page and support details stay live. | Already implemented | Review benefits with legal. |

### 5. Cookie Policy

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 5.1–5.2 Essential technologies | Auth, session, security, preferences and core functions may use essential storage. | HttpOnly session cookie, bearer token in local storage for cross-site dev, theme and settings in local storage. Phase 9 keeps the same pattern. | Already implemented | No consent banner is needed for essential cookies under the policy. Lawyer should confirm for each market. |
| 5.3–5.4 Preference and analytics | Consent before non-essential preference or analytics tools where required; no tracking by browsing alone. | No third-party analytics or tracking pixels are used. Phase 9 adds none. | Already implemented | If analytics is added later, add consent controls first. |
| 5.5 Advertising technologies | No ad cookies or sale of personal data to advertisers. | No ad code. `marketing_permission` is only for identifiable testimonials and ads contact, not ad tracking. | Implemented in Phase 9 code | Keep ads and trackers off unless policies and consent tools are updated. |
| 5.6–5.8 Local storage, controls, third party | Explain local storage, browser controls and provider tech. | Policy page states these. Cloudflare may process technical data for security. | Already implemented | Review provider cookie use with lawyer. |
| 5.9 Contact | Contact details. | Support details on legal pages. | Already implemented | No change. |

### 6. Children's Privacy Policy

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 6.1 Age restriction | Service is only for adults 18+. Minors may not create accounts or use the service. | Required self-reported 18+ confirmation at registration. Existing accounts must confirm. Under-18 or missing confirmation is rejected. | Implemented in Phase 9 code; external verification or owner action required | Self-attestation is not independent verification. |
| 6.2 Information from minors | Do not knowingly collect from minors; remove if found; limited retention for legal/safety. | Age gate reduces risk. Admin can suspend and delete an account. Deletion keeps only opaque moderation history. | Partial; external verification or owner action required | Owner must handle support reports of minor accounts and delete them. |
| 6.3–6.4 Report a minor's account; no children's version | Provide support contact; no child or parental accounts. | Support email is live on all legal pages. Product has one adult account type. | Already implemented; external verification or owner action required | Owner monitors support@wiastro.com. |
| 6.5 Contact | Contact details. | Contact details on legal pages and support page. | Already implemented | No change. |

### 7. Account Deletion Policy

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 7.1–7.2 Right to delete; how to delete | In-app deletion with confirmation and steps; support path if access fails. | Account page has password-confirmed delete flow. Phase 9 keeps this and adds full removal of social data. | Already implemented; policy wording update suggested | Support path is email. |
| 7.3 What happens after deletion | Delete or de-identify active data within 30 days. | Deletion runs at once for active systems: account, progress, sessions, profile, posts, comments, reactions, follows, blocks, reports, ranked sessions, snapshots and badges. | Implemented in Phase 9 code | Confirm no backup copies remain beyond policy window. |
| 7.4 Information retained | Billing, tax, fraud, security, legal records; financial up to 7 years. | `billing_events`, Stripe records and `moderation_actions` can remain. Moderation action rows hold opaque ids, reason and time, no email or name. | Implemented in Phase 9 code; external verification or owner action required | Lawyer must confirm retention of moderation history and reports. Add retention cleanup if needed. |
| 7.5 Subscriptions and deletion | Deleting account does not necessarily cancel an external recurring payment agreement; user should confirm cancellation. | Product still cancels an active Stripe subscription before delete and stops delete if cancellation fails. | Already implemented; policy wording update suggested | Product behaviour is safer than the policy. Suggested policy wording: "Where you subscribed directly through WiAstro, we cancel the active subscription before deleting the account. Third-party platform subscriptions must be canceled there." Owner and lawyer should approve. |
| 7.6 Published content | Published content may be subject to ownership/licence terms; stop new marketing use after deletion. | Deletion removes the user's posts, comments and reactions from active feeds. `moderation_actions` may retain an opaque target id. | Implemented in Phase 9 code; policy wording update suggested | Policy says public content may remain under ownership terms. Phase 9 removes it. Update policy to say active public content is removed on account deletion, with limited archives/legal records as allowed. |
| 7.7 Backups | Backups may keep data up to 90 days; not used for normal operations. | D1 Time Travel exists. No separate off-site backup schedule. | External verification or owner action required | Owner chooses backup destination and retention. Confirm backup expiry matches 90 days. |
| 7.8–7.9 Confirmation and contact | Confirm when practical; contact details. | Account deletion immediately frees login and returns success. Support details are live. | Already implemented | Email confirmation on delete is not sent. Consider adding or note support path. |

### 8. Accessibility Statement

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| 8.1–8.2 Commitment and goals | Aim for WCAG 2.2 AA where practical: navigation, contrast, keyboard, labels, feedback, responsive layout. | Phase 8 accessibility checks exist. New community, leaderboard, profile, settings, moderation and age pages use existing labels, focus styles, semantic controls, keyboard paths and responsive layouts. | Implemented in Phase 9 code; external verification or owner action required | Automated axe checks are planned. Manual screen-reader and device tests are still missing. |
| 8.3 Known limitations | Some exercises are visual, timed or auditory and may not suit every user. | Statement stays honest. No claim that all WCAG items pass. | Already implemented | Keep limitations current. |
| 8.4–8.5 Feedback and updates | Support email for barriers; update statement as features change. | Support email stays live. New social pages are included in accessibility checks. | Partial; external verification or owner action required | Manual audit and owner feedback process needed. |

### 9. Contact & Support

| Section | Promise or requirement | Phase 9 implementation | Status | Notes |
|---|---|---|---|---|
| Support, privacy, moderation and appeals | Support email handles account, privacy, billing, moderation appeals and accessibility. | Contact page lists all topics, including moderation appeals within 30 days. Moderation emails point to support@wiastro.com. | Already implemented; external verification or owner action required | Owner must monitor the mailbox and record response times. |
| What not to send by email | Never ask for password or full card numbers. | Contact page states this. Moderation email asks for no password. | Already implemented | Keep advice current. |

## Cross-cutting controls

| Control | Implementation in Phase 9 code | Status |
|---|---|---|
| Age gate | `users.age_confirmed`, `age_confirmed_at`, `age_method`; registration checks; `/api/age/confirm`; login redirect to `/age-confirmation` for existing accounts. | Implemented in Phase 9 code |
| Policy consent records | `terms_version`, `terms_accepted_at`, `privacy_version`, `privacy_accepted_at`; version constant `2026-12-25`; re-acceptance when version changes. | Implemented in Phase 9 code |
| Public identity separation | `profiles` holds display name, short bio, preset avatar and privacy switches. Account name and email stay in `users` and are never returned by public APIs. | Implemented in Phase 9 code |
| Leaderboard validation | `ranked_sessions` with server checks on score bounds, accuracy, dates, allowed exercise and duplicate id; suspicious rows excluded. Scoring weights level and accuracy; best session per exercise per day; daily cap. | Implemented in Phase 9 code |
| Ranking history | `leaderboard_snapshots` for daily position movement and history; `leaderboard_badges` for recognition. | Implemented in Phase 9 code |
| Community writes | Rate limits, duplicate checks, block checks, suspension checks, age checks and visibility checks on the server. | Implemented in Phase 9 code |
| Moderation access | `/api/admin/moderation*` requires `role = admin`. Actions logged in `moderation_actions`. | Implemented in Phase 9 code |
| Account deletion | Explicit delete order for all Phase 9 tables, then user row. Active Stripe subscription cancel remains. | Implemented in Phase 9 code |
| Export | Adds consents, profile, own posts, own comments, own reactions, own reports and ranked-session summary to the existing JSON export. | Implemented in Phase 9 code |
| Marketing separation | `profiles.marketing_permission` and `marketing_consent_at`, default off. No posting path sets it. | Implemented in Phase 9 code |
| Admin history privacy | `moderation_actions` omits email, name, IP and tokens. Uses opaque user and content ids. | Implemented in Phase 9 code |
| Payments | Live payments stay disabled. No live keys or `ALLOW_LIVE_PAYMENTS`. | Already implemented; external verification or owner action required |

## Policy changes for owner and lawyer approval

| # | Policy section | Current wording or gap | Product behaviour in Phase 9 | Suggested decision or wording |
|---|---|---|---|---|
| 1 | Terms 1.9, Privacy 2.5 | Free members "remain eligible" for leaderboards; only Premium can opt out. | All members opt in. Default is off for privacy. Premium and free members can opt out. Premium keeps view access. | Approve wording: "All members may choose to join or leave leaderboards at any time. Participation is off by default. Opted-out Premium members can still view rankings." |
| 2 | Terms 1.9, Privacy 2.5 | Lists training levels and completed exercise totals as possible leaderboard data; Privacy 2.5 says members or visitors may see public content. | Boards show points, scored sessions and best score. Level weights scoring. Community needs a signed-in, age-confirmed account. | Approve wording: "Leaderboards may show cumulative points, best scores, skill and exercise rankings and scored session counts. Community features are visible to signed-in members only." |
| 3 | Terms 1.13, Account Deletion 7.5 | Says deletion does not necessarily cancel an external recurring payment agreement. | Product cancels an active Stripe subscription before deletion and blocks deletion if cancel fails. | Approve wording: "Direct WiAstro subscriptions are canceled before account deletion. Third-party platform subscriptions must be canceled there." |
| 4 | Account Deletion 7.6 | Says published content may remain under ownership terms after deletion. | Active posts, comments and reactions are removed on deletion. Opaque moderation history may remain. | Approve wording: "Active public content is removed when the account is deleted. Limited archives and safety records may remain as allowed by law." |
| 5 | Subscription 4.5 | Refund request by email "or use the available in-app support process". | Support is by email and an in-app support link. No automated refund form. | Confirm the email/mailto support path is enough, or ask for a refund request form. Document the manual refund process. |
| 6 | Terms 1.2, Privacy 2.15, Children's 6.1 | Age wording is compatible with self-attestation, but does not say how age is checked. | Self-reported 18+ checkbox, timestamped, `age_method = self_attestation`. No independent verification. | Add: "Age is confirmed by self-attestation. We do not independently verify identity or age unless a separate process says so." If stronger verification is required, owner must approve a provider first. |
| 7 | Terms 1.11, Privacy 2.9 | Moderation notices and appeal records; retention for safety records is not listed by name. | Moderation emails sent when configured. `moderation_actions` kept as opaque safety record. Reports are removed with the target user or kept without reporter id. | Confirm retention period for `moderation_actions` and report records. Add to Privacy 2.9 retention list if needed. |
| 8 | Privacy 2.5, 2.12, Terms 1.7 | Export scope and marketing permission details. | Export includes consents, profile, own community content, own reports and ranked-session summary. Marketing permission is a separate opt-in flag. | Confirm export scope is complete for US/Canada rights. Add wording that identifiable marketing use needs separate opt-in consent. |
| 9 | Privacy 2.9, 2.11, Account Deletion 7.7 | Backups up to 90 days; off-site backup missing; Time Travel window depends on plan. | Active deletion is immediate. Backups and off-site exports are owner tasks. | Confirm backup schedule and retention match the 90-day statement. |
| 10 | Privacy 2.7, Cookie 5.8 | Provider list is generic. | Uses Cloudflare (Pages, Workers, D1), Resend (email) and Stripe (payments when enabled). No analytics or ad vendor. | Confirm whether a named subprocessor list is needed. |

## Age verification note for the owner

Phase 9 uses self-reported confirmation only. It does not collect date of birth, government ID, selfie, credit card or other identity data. The UI and these documents must not say "verified", "age verified" or "identity verified". The owner accepted 18+ self-attestation as the Gate 5 posture on 31 December 2026. Legal review of this posture was not done; the owner accepted this residual risk on 31 December 2026 under Gate 6 (`docs/phase11-evidence/gate6-owner-risk-acceptance.md`). No legal clearance is claimed.

If the owner or a lawyer decides that stronger age assurance is required, choose a provider before adding code. Common options to compare are Stripe Identity, Persona and Yoti. Each needs owner approval, a contract, privacy review and policy updates before integration. Do not add one without that approval.

## Known gaps and limits after Phase 9 code

- Automated test, content audit and production acceptance results are recorded in `docs/PHASE9_FINAL_LAUNCH_REPORT.md` and `DEPLOY.md`. External and independent checks below remain open.
- No qualified lawyer has reviewed the policies, policies against state/provincial law, or this checklist.
- No independent age or identity check exists.
- Real Stripe test-mode checkout, portal and webhook flows are not validated. Live payments stay off.
- Real-mailbox tests for verification, reset, reminders and moderation notices passed 27 December 2026 (Gate 2); see `docs/phase11-evidence/email-matrix.md`.
- External uptime monitoring, error alert destination and scheduled off-site backups are missing.
- Manual screen-reader, physical iOS/Android and Safari/Edge testing are missing.
- Automated moderation does not classify all text. Reports, rate limits and human review carry the policy rules.
- One account per person and ban evasion cannot be fully proven by code. Reports and admin review handle suspected abuse.
- Professional psychology/education review of the 502 content items is not complete.
- Support mailbox operation, appeals within 30 days and refund handling are manual owner processes.

## Related files

- `worker/migrations/0005_phase9.sql` — Phase 9 schema: age/consent columns, profiles, posts, comments, reactions, follows, blocks, reports, moderation actions, ranked sessions, leaderboard snapshots and badges.
- `worker/src/phase9.js` (and router wiring in `worker/src/index.js`) — Phase 9 API routes for age, community, leaderboards and moderation.
- `src/CommunityPages.jsx` — community feed, leaderboards, public profile, community settings, moderation dashboard and guidelines.
- `src/LegalPages.jsx` — nine published policy pages and `LEGAL_LINKS`.
- `LEGAL_REVIEW.md` — open legal review items from Phase 8.
- `docs/PHASE9_EXTERNAL_ACCEPTANCE_CHECKLIST.md` — owner and assistant task list.
- `docs/PHASE8_FINAL_RELEASE_REPORT.md`, `docs/PHASE8_OPERATIONS_AND_ACCEPTANCE.md` — Phase 8 status and payment/email/monitoring gaps.

This document is an engineering checklist, not legal advice.
