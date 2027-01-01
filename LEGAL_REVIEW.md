# Legal pages — review notes before paid public launch

## Status update 31 December 2026 (Gate 6 internal corrections)

Internal Gate 6 corrections are applied in source and are not deployed. The operator is **Fitness Boise LLC d/b/a Wiastro**. The policy date and stored version are December 31, 2026 / `2026-12-31`. Terms 1.7 and Privacy 2.6 now use a non-exclusive licence for all members and separate opt-in marketing consent. The refund support workflow is recorded in `docs/phase11-evidence/refund-support-workflow.md`.

**Owner risk acceptance (31 December 2026):** the owner accepted the documented risks of launching without professional legal or psychology/education review. Gate 6 is closed by owner acceptance. No lawyer or professional reviewer has approved the text, and this is **not** legal clearance. Do not say or imply that the policies were lawyer-reviewed or legally approved. Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`. If these changes are deployed, production currently has 1 account (the owner admin), so the owner will accept the new policy version at next sign-in.

## Status after 25 December 2026

The owner supplied and adopted the full WIASTRO MIND TRAINER legal policies on 25 December 2026:

- Operated by Fitness Boise LLC d/b/a Wiastro.
- Business address: 9169 W State St, Garden City, ID 83714, United States.
- Website: https://wiastro.com/ · Support: support@wiastro.com.
- Effective date and last updated: December 25, 2026.

The pages in `src/LegalPages.jsx` now render the supplied policies. They are not legal
advice, and no lawyer approval has been obtained. A qualified lawyer should still review
them before WIASTRO takes paid sign-ups or markets publicly. The old "Launch draft"
banner was removed because the owner adopted the policy text.

## Pages and routes

| Policy | Route | Component |
|---|---|---|
| Terms of Service | `/terms` | `TermsPage` |
| Privacy Policy | `/privacy` | `PrivacyPolicyPage` |
| Medical and Cognitive Disclaimer | `/disclaimer` | `DisclaimerPage` |
| Subscription and Billing Policy | `/subscription-policy` | `SubscriptionPolicyPage` |
| Cookie Policy | `/cookies` | `CookiePolicyPage` |
| Children's Privacy Policy | `/childrens-privacy` | `ChildrensPrivacyPage` |
| Account Deletion Policy | `/data-requests` | `DataRequestsPage` |
| Accessibility Statement | `/accessibility` | `AccessibilityPage` |
| Contact & Support | `/contact` | `ContactPage` |

All nine are public routes in `src/App.jsx` and linked under the sign-up and login form
(`AuthPages.jsx`) and at the bottom of every legal page.

## Policy text that does not match the product today

These items are written in the adopted policies but are not built or differ in the app.
The owner and a lawyer must decide whether to qualify the wording, build the feature, or
leave the policies as future-facing.

1. **Leaderboards and scores (Terms 1.9, Privacy 2.5).** The policies describe
   leaderboards, anonymous display names, Premium opt-out, score flagging and in-app
   reporting. The app does not have leaderboards today.
2. **Public sharing and user-generated content (Terms 1.7, 1.8, 1.10, 1.11; Privacy 2.6).**
   The policies describe public posts, free-member ownership assignment, Premium
   content licences, moderation and appeals. The app has no member posts, messaging,
   community feed or moderation queue today.
3. **Age limit (Terms 1.2, Privacy 2.15, Children's Privacy Policy 6.1).** The policies
   state 18+ in the United States and Canada. The app's sign-up form does not enforce an
   age check; confirm whether an age confirmation step is needed.
4. **Account deletion and subscriptions (Terms 1.13, Account Deletion 7.5).** The policy
   says deleting an account does not necessarily cancel an external recurring payment
   agreement. The app currently tries to cancel an active Stripe subscription before
   deletion. Align the wording or the behaviour before payments open.
5. **30-day money-back guarantee (Subscription 4.5).** The app has no in-app refund
   request flow. Support handles refunds by email. Confirm the operational process.
6. **App-specific facts from the old draft.** Provider names (Cloudflare, Resend,
   Stripe), password hashing, localStorage, export, and the rule-based coach are described
   in the product and Privacy Policy. Confirm that the adopted policy's "Service
   providers" wording is enough for the lawyer, or add a named subprocessor list.

## Items that still need professional legal review

1. Operator identity and business registration details. The owner confirmed Fitness Boise
   LLC d/b/a Wiastro and the address. A lawyer should still confirm registration details
   and any company number.
2. Liability limits, indemnification and consumer rights in the United States and Canada.
3. Subscription, renewal, cancellation, refund and money-back wording against Stripe's
   configuration and applicable law.
4. Privacy law bases, notices, rights and complaint routes for the states and provinces
   where WIASTRO sells.
5. Data retention periods against the actual Cloudflare, Resend and Stripe settings.
6. Cookies and browser storage: confirm the essential-only approach and whether a consent
   banner is needed in any market.
7. Accessibility statement: confirm the WCAG 2.2 Level AA target and known limitations.
8. Taxes, currency and price display. Check that $7.99 monthly and $59 annual match the
   live Stripe prices before payments are switched on.
9. Trademark and ownership of the WIASTRO name, logo, exercise text, lessons and articles.

## Before switching on paid sign-ups

- [ ] Business identity and registration details are confirmed and added if needed.
- [ ] Lawyer has reviewed all nine pages and approved the final wording.
- [ ] Product wording matches the implemented leaderboards, community and age confirmation. Remaining wording changes from the Phase 9 update below need owner and lawyer approval.
- [ ] Stripe live prices and tax settings match the published prices.
- [ ] Stripe webhook, billing portal and cancellation flow are tested in test mode.
- [ ] Account deletion and subscription cancellation wording matches the app.
- [ ] Refund and money-back guarantee process is documented for support.
- [ ] Privacy Policy retention periods match Cloudflare, Resend and Stripe settings.
- [ ] `LEGAL_REVIEW.md` is removed or updated after review.

## Phase 9 update (26 December 2026)

Phase 9 builds the features that the Phase 8 review listed as missing: opt-in server-validated leaderboards (global, weekly, monthly, all-time, skill and exercise boards), a signed-in community (posts, branded share cards, reactions, comments, replies, following, blocking, reporting), a moderation dashboard with action history, and 18+ self-attested age confirmation with Terms/Privacy acceptance versions and timestamps. Existing accounts without current acceptance are routed to `/age-confirmation`. No identity documents are collected and the UI does not claim independent age or identity verification.

Policy wording and owner decisions still needed before paid sign-ups or public launch:

1. **Leaderboard participation (Terms/Premium/Privacy leaderboard sections).** The published wording describes free members remaining eligible by default and Premium members being able to opt out. The product is privacy-first: leaderboard participation is opt-in for everyone and off by default. Owner and lawyer should update the policy wording to match the opt-in default, or explicitly approve a different default.
2. **Community audience (Privacy Policy "visitors" wording).** Community, public profiles, following, reactions and comments require a signed-in account; public posts and profiles can be viewed by signed-in members. Update "visitors" wording where it implies anonymous public browsing, or add anonymous read-only access deliberately.
3. **What leaderboard data is public.** The product shows an opt-in display name or "Anonymous Trainer", preset avatar, points, sessions, best score, percentile, rank and movement. It never shows email, account name, assessment answers or private training history. Confirm the policy's list of leaderboard data matches.
4. **Account deletion (Account Deletion Policy 7.6).** Deletion removes active community content, profile, leaderboard entries, placements and badges; moderation action history is retained with opaque identifiers and no live account link. Align the deletion wording with active removal versus audit retention.
5. **Moderation records and reports retention.** Owner and lawyer must set a retention period for `moderation_actions`, `reports` and `ops_events` and state how appeal notes are handled.
6. **Age and identity wording.** The product uses self-reported 18+ confirmation (`age_method = self_attestation`) with no identity verification. Policies must not imply independent verification. The owner accepted 18+ self-attestation as the Gate 5 posture on 31 December 2026. A lawyer should still confirm this is adequate for the US/Canada launch. If stronger assurance is later required, choose a provider (for example Stripe Identity, Persona or Yoti), get owner/lawyer approval and update the Privacy Policy before integration.
7. **30-day money-back guarantee and support process (Subscription 4.5).** Refunds remain a manual support process; there is still no in-app refund request flow. Confirm the process or approve adding one.
8. **One account per person and ban evasion (Terms 1.3/1.5).** Automated checks reduce score manipulation and rate abuse; human moderation handles reports and suspensions. Code cannot prove one account per person. Confirm the policy wording and operational process.

No live payments were enabled. No lawyer review or professional content review is claimed.
