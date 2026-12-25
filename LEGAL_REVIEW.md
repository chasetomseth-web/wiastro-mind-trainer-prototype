# Legal pages — review notes before paid public launch

## Status after 25 December 2026

The owner supplied and adopted the full WIASTRO MIND TRAINER legal policies on 25 December 2026:

- Operated by Fitness Boise, doing business as WiAstro Mind Trainer.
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

1. Operator identity and business registration details. Address and DBA are now stated;
   confirm the legal entity name and any company number.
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
- [ ] Product wording is aligned with unbuilt features (leaderboards, community, age check).
- [ ] Stripe live prices and tax settings match the published prices.
- [ ] Stripe webhook, billing portal and cancellation flow are tested in test mode.
- [ ] Account deletion and subscription cancellation wording matches the app.
- [ ] Refund and money-back guarantee process is documented for support.
- [ ] Privacy Policy retention periods match Cloudflare, Resend and Stripe settings.
- [ ] `LEGAL_REVIEW.md` is removed or updated after review.
