# Legal pages — review checklist before paid public launch

The pages in `src/LegalPages.jsx` are plain-English launch drafts. They describe the
service as it is built today. They are not legal advice. A qualified lawyer should
review them before WIASTRO takes paid sign-ups or markets to the public.

## Pages and routes

| Page | Route | Source |
|---|---|---|
| Privacy Policy | `/privacy` | `PrivacyPolicyPage` |
| Terms of Service | `/terms` | `TermsPage` |
| Subscription & Cancellation Policy | `/subscription-policy` | `SubscriptionPolicyPage` |
| Brain-training Disclaimer | `/disclaimer` | `DisclaimerPage` |
| Contact & Support | `/contact` | `ContactPage` |
| Account Deletion & Data Requests | `/data-requests` | `DataRequestsPage` |

All six are public routes in `src/App.jsx` and linked under the sign-up and login
form (`AuthPages.jsx`) and at the bottom of every legal page.

## Facts the pages rely on (keep in sync with the app)

- Operator name: WIASTRO Mind Trainer. Contact: `support@wiastro.com`. No company
  number, street address or jurisdiction is stated because none is set up in the app.
- Hosting: Cloudflare Pages, Workers and D1. Email: Resend from `support@wiastro.com`.
  Payments: Stripe hosted Checkout and billing portal when payments open. Card
  payments are disabled today; no card data is collected now.
- Account data: name, email, password hash (PBKDF2), optional birthdate, setup answers,
  training progress JSON, plan, session metadata, rate-limit entries (action + IP +
  reset time), short operational logs.
- No advertising trackers or third-party analytics are loaded today.
- Deletion in Account removes the user row plus sessions, email tokens, progress data
  and the stored subscription link. Email delivery logs (Resend), backups and logs
  (Cloudflare) and billing/tax records (Stripe) can remain under those providers'
  rules.
- Ages: 13 and older; under-18 users need permission from a parent or guardian.
- Premium feature list used in the Subscription Policy: all 12 programs instead of
  2 starter programs, workouts longer than 10 minutes, advanced analytics and skill
  breakdown, and the rule-based coach. The coach is not AI.

## Items that need professional legal review

1. **Operator identity and address.** Add the registered business name, legal form,
   registered address and company number when the business is set up. Update every
   legal page and the contact page.
2. **Governing law and jurisdiction.** The Terms and Privacy Policy do not name a
   country, state or court. A lawyer must choose these and add the dispute-resolution
   wording that applies.
3. **Liability limits and consumer rights.** The limitation-of-liability and “as is”
   clauses must be checked against consumer law in the countries where WIASTRO sells.
   Some countries do not allow these limits.
4. **Refund and cancellation rights.** The Subscription Policy says no refunds for a
   started period except where the law requires. Statutory cooling-off periods and
   withdrawal rights (for example in the EU/UK) may require different wording and a
   model cancellation form.
5. **Privacy law basis and notices.** Confirm the legal bases, the full rights list,
   complaint route, and whether a local privacy policy addendum, representative or
   registration is required where users live.
6. **International data transfers.** Cloudflare, Resend and Stripe process data in
   several countries. Confirm the transfer mechanism and add the required wording.
7. **Retention periods.** The pages say “limited time” for backups and logs. Replace
   this with the actual retention periods from Cloudflare, Resend and Stripe.
8. **Children's age limit.** The pages say 13. Confirm the age limit for each market
   and whether parental consent rules apply (for example under 16 in some countries
   or under 13 in the US with COPPA).
9. **Cookies and browser storage.** The pages describe the session token and
   localStorage. If analytics, advertising or chat tools are added later, a consent
   banner and cookie policy will be needed.
10. **Data processing agreements and subprocessors.** Sign or confirm the DPAs with
    Cloudflare, Resend and Stripe, and check whether a public subprocessor list is
    required.
11. **Accessibility statement.** If WIASTRO sells in a market with accessibility
    rules (for example the European Accessibility Act), add an accessibility statement
    with a contact route and known limits.
12. **Taxes and pricing.** Confirm currency, tax-inclusive or exclusive display, and
    renewal notices for the countries where subscriptions are sold. Check that the
    $7.99 and $59 prices in the Subscription Policy match the live Stripe prices
    before payments are switched on.
13. **Email marketing and reminders.** If training reminder emails are added, confirm
    consent wording, unsubscribe rules and sender identity in the Privacy Policy and
    Terms.
14. **Trademark and content ownership.** Check the WIASTRO name and logo, and the
    source or licence of all exercise text, lessons and articles.

## Before switching on paid sign-ups

- [ ] Business identity, address and company number are registered and added.
- [ ] Lawyer has reviewed all six pages and approved the final wording.
- [ ] Stripe live prices and tax settings match the published prices.
- [ ] Stripe webhook, billing portal and cancellation flow are tested in test mode.
- [ ] Refund, failed-payment and renewal wording matches the Stripe configuration.
- [ ] Privacy Policy retention periods match Cloudflare, Resend and Stripe settings.
- [ ] `LEGAL_REVIEW.md` is removed or updated after review.
- [ ] The “Launch draft” note in `src/LegalPages.jsx` is removed only after review.

## Update after Phase 3 (24 December 2026)

- Optional daily training reminders and sanitized operational error events are now implemented. The Privacy Policy includes both. Confirm the lawful basis for reminders (consent) and the retention period for `ops_events` / `billing_events` with the reviewer.
- Account deletion does not cancel an active Stripe subscription. The Subscription Policy and Account page tell users to cancel in Manage billing before deleting. Counsel should confirm whether automatic cancellation is required in any target market.
- Card payments are still closed. Review the Subscription & Cancellation Policy again before enabling Stripe.


## Update after Phase 4 (24 December 2026)

- **Account deletion now cancels an active Stripe subscription first.** If Stripe confirms the cancellation, the account and its data are removed. If Stripe cannot confirm (network error, missing key for a linked subscription, 5xx), deletion stops with an error, the account is kept, and a sanitized ops/billing event is logged. The Terms, Subscription Policy, Privacy Policy, Data Requests page and Account screen were updated to describe this behaviour. This closes the earlier Phase 3 gap.
- **Draft status unchanged.** No lawyer has reviewed the pages. All six pages still show the launch-draft note. The 14 open items above and the pre-launch checklist still apply.
- **Analytics and personalisation disclosures.** The app now shows a training calendar, weekly/monthly summaries, response-time trends and explainable recommendations calculated in the browser from the user's own saved sessions. No new personal data is collected and no third-party analytics were added. The Privacy Policy's list of stored data still matches. If a lawyer wants the local processing described explicitly, add one sentence under "How we use your data".
- **Baseline check interval.** Analytics suggests retaking the baseline check after 14 days as a practice suggestion only. Copy says it is not an IQ test, diagnosis or brain-age measure. Confirm this wording with the reviewer.
- **Card payments remain closed.** Stripe test-mode and live flows still need credentials and approval.


## Update after Phase 5 (24 December 2026)

- **Reading comprehension content:** 10 original passages and questions were written for WIASTRO. No third-party text is used. Confirm ownership wording with the reviewer when trademark/content ownership is reviewed.
- **Beta feedback:** Account has a plain email link to `support@wiastro.com` with a subject prefix. It stores no data in the app. Beta tester emails and feedback responses are handled by the owner outside the product; the beta plan requires deleting that list when the beta closes.
- **Analytics and assessments:** no new personal data categories are collected. Existing disclosures still match the implementation.
- **Draft status unchanged.** No legal approval has been obtained. The six pages remain launch drafts and the 14 open items still apply.
