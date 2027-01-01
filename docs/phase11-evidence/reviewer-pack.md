# WiAstro MindTrainer — Gate 6 reviewer pack

Prepared: 28 December 2026 · Updated: 30 December 2026  
Status: **Preparation document for external review, kept as an internal reference. The owner set the reviewer budget to $0 and declined external review on 28 December 2026. No legal or professional review has been completed.**  
Scope: Legal review of the public policies and related product wording; psychology and education review of exercise, cognitive-training, assessment, personalization and progress language.  
Operator: Fitness Boise LLC, doing business as Wiastro. 9169 W State St, Garden City, ID 83714, United States. Contact: support@wiastro.com. (Confirmed by the owner on 28 December 2026. Existing public policy pages still use the former operator wording; proposed corrections are prepared for review in `gate6-operator-name-policy-review.md` and are not published.)  
Internal work only: All checks, findings and proposed defaults in this pack are build-team work. They are not lawyer, psychology or education review and do not approve or clear any item.
Public site: `https://wiastro.com/` · App: `https://app.wiastro.com` · Support: `support@wiastro.com`

> **Important:** This pack is not legal advice and is not a professional approval. It prepares questions and materials for qualified reviewers. Nothing in this document should be quoted as a lawyer, psychologist, educator or clinician approval.

## Status labels used in this pack

| Label | Meaning |
|---|---|
| **Completed work (build team)** | Implemented, tested or documented by the build team. This is not independent professional approval. |
| **Finding (observed)** | A fact observed in the current product copy, code, policies or internal documentation. Findings are not legal or professional conclusions. |
| **Pending review** | Requires a qualified external reviewer. It is not approved, not cleared and not legally reviewed. |
| **Recommendation (proposed)** | A proposed action or industry-standard default for the owner or reviewer to accept, change or reject. It is not implemented. |
| **Owner decision** | Requires a decision from the owner, normally with reviewer advice. |

## 1. Project overview

### What WiAstro MindTrainer does

WiAstro MindTrainer is a web application for a daily brain-training habit. It offers:

- **126 exercises** across **16 game engines (game types)**, grouped into **12 skill areas** and **5 content tiers / 10 difficulty levels**. The documented split is 45 question-based exercises and 81 procedural exercises, with 58 behaviour families; many exercises share an engine or template.
- **Daily workouts** (five drills and one lesson in the daily plan), adaptive starting levels, a rule-based training coach, programs, and a 12-skill in-app performance check (short 12-drill or extended 24-drill mode).
- **Timed in-app tasks**: Trail Making A and B, Digit Span Forward and Backward, and Digit Symbol Coding, plus a three-game baseline fit test.
- **Learning content**: five courses with 15 lessons and 24 educational articles across 12 topics, plus built-in and custom flashcard decks with a spaced-repetition-style schedule.
- **Progress features**: streaks, personal bests, trophies, challenges, player levels, analytics, skill profiles and recommendations.
- **Community features** for signed-in members: opt-in leaderboards (including an anonymous display option), posts, comments, reactions, following, blocking, reporting and moderation with appeals.
- **Accounts**: registration requires an 18+ self-reported confirmation and acceptance of the Terms of Service and Privacy Policy. Account export and account deletion are available in the app.
- **Optional Premium**: free core training is available now. Premium is planned at **US$7.99 per month** or **US$59 per year**, with a 30-day money-back guarantee for first-time subscribers. **Live payments are disabled** (`paymentsEnabled:false`, mode `off`); Premium features and billing were tested in Stripe test mode only.

### Who it is intended for

- Adults aged **18 or older** in the **United States and Canada**. Registration says the age confirmation is self-reported and is not an identity check. No identity documents are collected for age confirmation.
- People seeking general practice, educational content and entertainment around memory, attention, reasoning and related exercises. WiAstro states that it is **not** a healthcare provider, medical service, psychological service or clinical assessment platform.

### Current product and operational context relevant to reviewers

- Documented production snapshot (27 December 2026): production has 0 users; payments are off; monitoring is active (UptimeRobot and Cloudflare alerts to the business mailbox).
- **Backups:** D1 Time Travel has a 7-day window. Off-site encrypted backups are **active** since 31 December 2026 (Gate 4): daily Borg backup at 08:00 UTC, monthly restore test, Option A 90-day limit. The first production backup and restore test passed (evidence: `docs/phase11-evidence/backup-restore-drill.md`). Privacy Policy sections 2.9 and 7.7 describe backups of up to 90 days. Automated cleanup for retention tables is still not active; this is listed for legal review.
- **Deletion and retention:** account deletion is implemented and tested. A daily scheduled task deletes expired rate-limit rows and operational events older than 90 days. Retention periods for moderation actions, reports, billing events and Stripe event records are documented as provisional owner decisions only; automatic deletion for those tables is not active.
- **Automated content audits:** the build team has automated checks for content structure, answer validity, duplicate items, banned claim words and claim guards. These are internal engineering checks, not independent scientific, legal or educational review.

## 2. Explicit review boundaries

### What this review is

- This is a **preparation document** for two independent reviews: (1) legal review of the policies and related consumer-facing wording; (2) psychology/education review of exercise, cognitive-training, assessment, personalization, progress and learning-content claims.
- **Owner decision (28 December 2026):** The reviewer budget is **$0**. No paid lawyer or psychology/education reviewer will be engaged, and no one has been contacted. This pack is now an **internal reference only**. It can support a later funded review if the owner changes the budget. No professional approval exists.
- It collects the current materials, identifies observed findings and proposes questions and default actions. It does **not** decide whether any statement is legally compliant, scientifically valid or educationally sound. That is for the engaged reviewers.

### What this review is not

- **Not legal advice.** No attorney has reviewed this pack, the policies or the product. No lawyer-client relationship exists from this document. Legal review must be performed by a qualified lawyer engaged for the relevant US and Canadian jurisdictions.
- **Not a professional psychology, education or clinical review.** No psychologist, counsellor, educator, psychometrician or clinician has reviewed the exercises, claims, assessments or content. This pack does not claim clinical validation, diagnostic accuracy, educational certification or scientific consensus.
- **Not approval or sign-off.** No item is approved. The approval tracking table is blank until a named reviewer provides written scope, findings and approval.
- **Not a full line edit.** A reviewer may review representative samples and all high-risk sections unless a separate scope covers every item. Reviewers should state what they reviewed, what they sampled and what they did not review.
- **Not an audit of security, tax, accounting, employment, accessibility engineering or non-US/Canada law.** It covers the listed legal policies and product-claim areas for the current US/Canada, 18+ product. A launch in other markets or a new service (for example, third-party age verification, new AI features, advertising or live payments with new tax obligations) needs separate review.
- **Not permission to change production.** This pack does not authorize live payments, backup changes, production edits or public launch. Reviewers should not be given production credentials or customer data.

### Materials and evidence boundaries

- Sources are the repository files and internal documentation listed in section 11, plus the public legal pages and copy described in this pack. The review is current as of 28 December 2026; copy, pricing copy, policies and code can change.
- No customer data or secrets are included. The production snapshot has 0 users. Any future reviewer test account should be arranged separately by the owner.
- **Findings** in this pack are observations only. They are not conclusions that a statement is false, misleading or unlawful. **Recommendations** are proposals and proposed industry-standard defaults; they are not approved, implemented or legally required unless a reviewer or owner confirms them.
- Internal build-team tests, automated scans and editorial spot reviews are listed as **completed work**. They do not replace external professional review.

## 3. Materials reviewed and completed work (build team)

### Documents and product sources reviewed for this pack

- Public legal and support pages: `src/LegalPages.jsx` (Terms, Privacy, Medical & Cognitive Disclaimer, Subscription & Billing, Cookie Policy, Children's Privacy, Account Deletion, Accessibility Statement, Contact) — last updated 26 December 2026.
- Public copy and onboarding: `src/LandingPage.jsx`, `src/landingData.js`, `src/AuthPages.jsx`, `src/extraPages.jsx` (welcome/setup, goals, self-check, baseline fit test, timed tests), `src/data.js` (`BRAIN_NOTES`, `ARTICLES`, courses, exercises, challenges).
- Policy and content documentation: `LEGAL_REVIEW.md`, `docs/LEGAL_REVIEW.md`, `docs/PHASE9_POLICY_COMPLIANCE.md`, `docs/PHASE9_CONTENT_REVIEW.md`, `docs/PHASE6_CONTENT_REVIEW.md`, `docs/PHASE7_CONTENT_REVIEW.md`, `docs/PHASE8_CONTENT_REVIEW.md`, `docs/ASSESSMENT.md`, `docs/PERSONALIZATION.md`, `SCORING.md`, `docs/EXERCISE_QUALITY.md`, `docs/CONTENT_AND_ANTI_REPETITION.md`, `docs/LANDING_PAGE.md`, `docs/PHASE9_FINAL_LAUNCH_REPORT.md`, `docs/PHASE11_OWNER_CHECKLIST.md`.
- Automated checks: `src/legal.test.js`, `src/science.test.js`, `src/contentQuality.test.js`, `src/gameAudit.test.js`, `scripts/phase7-content-audit.mjs` and the Phase 9 acceptance evidence in this folder.

### Completed by the build team

- Nine legal/support pages are written and routed, with effective/updated date 26 December 2026 and policy version `2026-12-26`. Legal-page tests check required facts, routes, support email, pricing and banned-claim language.
- Phase 9 added 18+ self-attestation, Terms/Privacy acceptance, leaderboards, community and moderation features, account export/deletion and cancellation of active subscriptions during account deletion. These were tested in Stripe test mode; live payments remain off.
- Content audit covers 126 exercises, 16 engines, 502 original bank items (100 each vocabulary, analogy, logic and social; 102 reading), 5 tiers, 60-day no-repeat simulation and rule checks. The Phase 8 pass expanded 31 thin explanations and renamed 9 exercises whose display names overstated their engines.
- The 12-skill in-app performance check, fit test, timed tests, personalization and progress reporting are implemented and documented with explicit non-clinical limits.
- Automated claim scans found no diagnosis, IQ, brain-age, cure or treatment claims in exercise descriptions or legal pages. A small watchlist of soft brain-training language is documented in `docs/PHASE9_CONTENT_REVIEW.md`.
- **Review status (31 December 2026):** independent legal and psychology/education review was not done. The owner accepted the documented risks in writing and closed Gate 6 without professional clearance (`docs/phase11-evidence/gate6-owner-risk-acceptance.md`). No lawyer or content reviewer approved this material. Remaining owner decisions in section 10 stay open unless the risk acceptance record says otherwise. Gate 7 testing and Gate 8 launch approval remain open.

## 4. Legal review checklist

Reviewer role: qualified lawyer with US and Canadian consumer-protection, privacy, subscription and accessibility experience. Review item IDs match the approval tracking table in section 9. The bullets below state **observed provisions and facts for the lawyer to review**; they are not legal conclusions.

### L1 — Terms of Service

Observed provisions:
- Operator is Fitness Boise LLC, doing business as Wiastro, Garden City, Idaho. Current public policy pages use the former operator wording; proposed corrections are prepared for review. Service is for adults 18+ in the US and Canada; one account per person; accurate account information; account security.
- Acceptable-use rules cover unlawful use, scraping, abuse, cheating, spam, malware and interference. Free accounts can use core training; Premium is optional and subject to the Subscription Policy. No free trial is currently offered.
- Leaderboards and community are opt-in; public display names must be unique; anonymous leaderboard entries use an anonymous label. Community features have one-account and ban-evasion rules; the Terms say creating a new account to evade a ban is not allowed.
- **User content ownership (1.7):** free members assign and transfer ownership of their public content to Fitness Boise; Premium members keep ownership and grant a broad licence. Owned content may be used to operate, display, promote and improve the service; public content may be used in marketing. Identifiable testimonials need explicit permission and marketing permission is separate from posting. Ownership basis is fixed at publication.
- **Moderation and appeals (1.10–1.11):** the operator may remove content, restrict features, suspend or terminate accounts; notice is required when reasonably possible; 30-day appeal window; final decision says Fitness Boise.
- **Disclaimers and liability (1.14–1.20):** not a medical provider; no guarantee of outcomes or scores predicting real-world performance; service provided "as is" and "as available"; liability cap is the greater of 12 months of payments or US$100, with carve-outs; user indemnity; **Idaho law and Boise courts**, no mandatory arbitration; consumer rights that cannot be waived are preserved; severability and change process.

Review focus:
- Entity identity, authority to contract, address and contact details; whether registration details or business identifiers should be added.
- Enforceability and fairness of free-versus-Premium ownership assignment, the content licence, marketing use and publicity/privacy consent; whether separate consent or a simpler licence model is needed for US/Canada consumers.
- Liability cap, indemnity, governing law and venue, and preservation of non-waivable consumer rights, including in Canadian provinces. Check the moderation/appeal and suspension wording for fairness and required notice.
- Consistency with the Privacy Policy, Subscription Policy, Account Deletion Policy and actual product behaviour. Confirm how updated Terms are accepted and versioned.

### L2 — Privacy Policy

Observed provisions:
- Data categories listed include account/contact/auth data, profile/community content, training/performance data, selected goals and preferences, transaction data, technical data (IP, device, browser, logs) and communications. Payment card details are processed by the payment processor and "should" not be stored by WiAstro.
- Uses include account operation, training features, personalization, progress, leaderboards/community, subscriptions, anti-cheat/security, support, legal compliance and service improvement. Public profile/leaderboard/community information is visible to others; other users cannot see email, account name or private training/assessment data.
- Rule-based coaching is used; the policy states WiAstro "does not currently rely on third-party generative AI" for coaching, scoring, moderation or advertising, and that "non-essential analytics or tracking tools should remain disabled until required consent is obtained."
- Sharing categories include service providers, legal/safety needs, business transfers and public/community content. Providers named in product documentation include Cloudflare (hosting), Resend (email) and Stripe (payments, test mode only); the policy uses provider categories rather than a named list.
- **Retention (2.9):** deletion targets 30 days; protected backups up to 90 days; financial records up to 7 years; security records up to 12 months; support communications up to 24 months. Legal holds may extend retention.
- **Rights (2.12–2.13):** US state privacy rights and Canadian access/correction/deletion/withdrawal rights, with contact `support@wiastro.com`; no sale of personal information for money; targeted-advertising opt-out and appeal language included where applicable. Data may be processed in the US and other provider locations.
- **Cookies (2.6):** essential cookies/local storage and session storage; no advertising or analytics cookies enabled by default; no consent banner shown unless non-essential cookies are enabled later.

Review focus:
- Whether the listed data categories and purposes cover **optional date of birth, self-check answers, goal selections, time zone and error diagnostics**; whether the notice and data minimization are adequate.
- Retention periods against actual controls (see L7 and section 6); whether "should" statements in 2.2, 2.6 and 2.10 are appropriate commitments or should be rewritten; correct provider categories and any subprocessor list requirement.
- US state and Canadian privacy rights, consent/withdrawal, verification of requests, deletion in backups, international transfers and processor contracts. Confirm whether the cookie policy and disabled analytics state meet current consent rules.

### L3 — Medical and Cognitive Disclaimer

Observed provisions:
- WiAstro is a general practice and educational tool, not a medical device, psychological test or treatment, and not a substitute for professional advice.
- Exercises are for practice and enjoyment. In-app scores describe performance on those exercises; they do not measure IQ, intelligence, brain age, dementia, ADHD or other conditions and do not predict real-world performance.
- Users should not delay professional advice because of app content; if they suspect a medical or psychological condition, they should consult a qualified professional; in an emergency, contact local emergency services.

Review focus:
- Whether this disclaimer is prominent and specific enough alongside public claims such as "Train your brain," "cognitive strengths and weaknesses" and "cognitive assessments."
- Whether the disclaimer is consistent with the Landing page, FAQ, onboarding and assessment copy, and whether regulatory or advertising-substantiation issues arise under US FTC and Canadian competition/advertising law.

### L4 — Subscription and Billing Policy

Observed provisions:
- Current prices: **US$7.99 per month** or **US$59 per year** (USD); no free trial currently; price shown at checkout is said to control if pricing or tax changes and total cost and renewal terms are said to be disclosed before purchase.
- Auto-renews until cancelled; cancel anytime in Account or Stripe billing portal; cancellation stops future renewals and access continues to the end of the paid period unless law requires otherwise. Deleting an account cancels the active subscription before deletion.
- **30-day money-back guarantee** is for first-time subscribers only, excludes renewals, and is handled manually through `support@wiastro.com`. Legal refund rights are preserved; statutory cancellation rights may apply; refunds are returned to the original payment method. Price changes require notice and apply only to future periods.

Review focus:
- US state auto-renewal/cancellation/consent rules and Canadian consumer-protection rules; adequacy of pre-purchase disclosure, affirmative consent, cancellation flow and confirmation.
- Whether the 30-day first-time-only limitation, manual support process, renewal exclusion and refund timing are clear and enforceable; what happens on failed payments and downgrades; taxes, currency and fee display.
- Note current payment state: Stripe test mode only, live prices/taxes not configured, payments disabled. Review should cover planned live wording and checkout disclosure before Gate 8.

### L5 — Cookie Policy

Observed provisions:
- Essential cookies/local storage keep users signed in, remember preferences and support security; preference storage may remember display settings; no advertising cookies; analytics disabled until consent is obtained. Users can manage cookies in browser settings.

Review focus:
- Whether current essential-only practices match the policy and whether future analytics would need a consent banner or opt-out in the US/Canada; local-storage and email-link tracking disclosures.

### L6 — Children's Privacy Policy and age assurance

Observed provisions:
- Service is for adults 18+; registration requires an explicit 18+ checkbox and Terms/Privacy acceptance; under-18 registration is rejected; age is self-attested and not independently verified.
- The policy says WiAstro does not knowingly collect personal information from children under 13 and does not direct the service to children; if it learns an account belongs to a child, it may suspend or terminate it and delete data, subject to legal obligations. Existing accounts without current confirmation are asked to confirm age before community/leaderboard use.

Review focus:
- Adequacy of self-attestation for an 18+ product; children's privacy obligations (COPPA and Canadian equivalents); what happens if a user later reports being under 18; whether any age-assurance provider is required or advisable before launch.

### L7 — Account Deletion Policy and retention controls

Observed provisions:
- Account deletion is in the app. It removes live profile, progress, active posts, comments, reactions, follows, blocks, reports targeting the account, ranked sessions, snapshots, badges and progress; backup copies may remain up to 90 days; financial records may remain up to 7 years; security records up to 12 months; support records up to 24 months; legal holds may apply.
- Moderation action history is retained without live account links. Subscription deletion cancels active subscription first. Policy describes `support@wiastro.com` as deletion contact and describes export.

Review focus:
- Match between policy and implementation, including backup reality (D1 Time Travel 7 days; off-site backup paused), retained moderation/report history, billing events and Stripe events; required deletion/export timelines and exceptions under US/Canada law; how deletion requests are verified and how legal holds work.

### L8 — Accessibility Statement

Observed provisions:
- Target is **WCAG 2.2 Level AA where reasonably practicable**; the statement says WiAstro does not claim full compliance. Automated axe-core checks on public and signed-in pages with 0 critical/serious violations; keyboard-only checks on core flows passed; manual screen-reader, Safari/Edge and physical-device testing remains to be completed.
- Known limitations are listed on the statement; support contact is `support@wiastro.com`.

Review focus:
- Whether the target, known-limitations wording, feedback/response commitment and contact route are appropriate for the US and Canada; whether any accessibility legal obligations apply before launch.

### L9 — Contact, support, moderation notices and appeals

Observed provisions:
- Support route is `support@wiastro.com`; response target is stated; Contact page covers general, privacy, billing, deletion and legal contacts.
- Moderation decisions can be appealed within 30 days; suspension notice says email is sent when reasonably possible; appeal decisions say they are final.

Review focus:
- Whether notice, appeal and "final decision" wording is fair and consistent with consumer law; whether contact details are sufficient for legal notices; data-protection contact requirements.

### L10 — Consumer-protection and advertising review (cross-cutting)

Observed provisions:
- Public copy includes "Train your brain. Play every day," "fun 10-minute brain-training habit," "Discover your starting point" and "personalized snapshot of your cognitive strengths and weaknesses," "Train 12 cognitive skills," and the FAQ statement that WiAstro is not a medical product and makes no claims about diagnosing, treating or preventing any condition.
- Free-plan copy includes "Start free. Stay free" and "core daily brain training is $0 forever" (payments off). Planned Premium is described as optional.

Review focus:
- Whether advertising and pricing claims are substantiated, clear and consistent with disclaimers; whether "free forever," "planned price," "cognitive assessments" and brain-training claims create consumer-protection or contract risk; required disclosures near claims and before purchase.

## 5. Psychology and education review checklist

Reviewer roles: a qualified psychologist or counsellor for psychological claims, social/emotion content and assessment interpretation; a qualified educator, assessment editor or learning-science reviewer for educational claims, difficulty calibration, reading/language level and learning content. One reviewer may cover both areas if appropriately qualified, but the scope must be stated. Review item IDs match section 9.

### P1 — Exercise claims, names, skill categories and variety

Observed facts:
- Product copy describes 126 exercises across 16 engines, 12 skills, 58 behaviour families, 5 tiers/10 levels, and "45 question-based and 81 procedural exercises." Some exercises share engines, generators or templates (for example, shared recall grids and path/rule-switch structures). The Phase 7/8 reviews renamed nine exercises so display names match engines: Symbol Recall, Symbol Pairs, Social Cues, Pathway Grid, Symbol Sweeps, Grid Shape Rotation, Mirror Finder, Word Relation, Pair Relation.
- Skill areas include Working Memory, Long-Term Memory, Attention, Social Cognition, Mental Flexibility, Language, Reasoning, Number Skills, Problem Solving and Thinking Speed. Exercise descriptions and skill blurbs use claims such as "Train your working memory," "Remember more of what you see, read and hear," "Hold more in mind while you work with it," "Filter out noise and stay on one thing" and "Work with numbers in your head, calmly."
- Automated scans found no diagnosis, IQ, brain-age, cure or treatment claims in exercise descriptions; 16 representative browser sessions were checked, not all 126 exercises in a browser.

Review focus:
- Are the skill labels and descriptions accurate for the tasks actually measured? Do any labels imply broader cognitive abilities, real-world transfer or clinical constructs? Are renamed exercises now honest, and how should the 126/16/58 structure be described to users and in marketing?
- Review a representative sample of procedural and question-based exercises, including N-back, Stroop, Trail Making, Digit Span, memory-match, social cues and problem-solving engines, for construct validity and age/cultural appropriateness.

### P2 — Cognitive-training and transfer claims

Observed facts:
- Public copy includes "Train your brain. Play every day," "fun 10-minute brain-training habit," "Challenge your mind," "See your growth," "Train sharper. Every day" and "Your daily brain ritual." The Landing page description is "Free Daily Brain Training for Focus & Memory" and mentions "126 memory, focus and reasoning exercises."
- FAQ: "No. WiAstro MindTrainer offers exercises for practice and enjoyment. It is not a medical product and makes no claims about diagnosing, treating or preventing any condition." Footer: general practice/education tool, not a medical device, psychological test or treatment.
- Onboarding goals include "Improve memory," "Improve focus and attention," "Improve processing speed," "Improve mental flexibility," "Improve reasoning and problem solving," "Improve cognition overall" and other goals. The onboarding copy says answers are not a diagnosis and "Wiastro is a training tool, not a diagnosis."
- An article titled "Do brain games make you smarter?" says near transfer is common and far transfer is small and inconsistent, and asks what specifically the user is practising. `docs/PHASE9_CONTENT_REVIEW.md` flags several soft brain-training lines, including "Brain training trains what it measures," "practice transfers to similar tasks" and "practice can support everyday performance," as watchlist items that need professional/editorial judgement. `SCORING.md` says there is no claim that scores predict intelligence, clinical status or real-world performance.

Review focus:
- Do marketing, onboarding and in-app copy imply general cognitive enhancement or real-world transfer beyond the exercises? What wording is defensible given current evidence? Should disclaimers appear closer to claims (not only footer/FAQ)? Are "Improve…" goals framed as practice goals or outcome promises?
- Does the "brain training" framing itself need qualification on the Landing page and auth pages? Document any claim that lacks adequate support or should be softened.

### P3 — Scientific evidence, sources and educational content

Observed facts:
- `BRAIN_NOTES` contains four short notes with generic source labels, not specific citations: "Stress narrows attention" (source: "Stress and working memory research"), "Sleep is when memory consolidates" ("Sleep and memory consolidation research"), "Focus is a place, not a feeling" ("Attention and habit research") and "Novelty, not comfort" ("Learning and plasticity research"). They use strong wording such as "genuinely help" and "what counts." A Phase 6 note recorded different earlier wording; the current file uses the wording above.
- Articles include "The cost of switching tasks," "Focus is a place, not a feeling," "Your brain rewires itself, but only with effort," "The brain is expensive to run," "What actually moves the needle," "How thinking changes across the decades," "Staying sharp after sixty," "Why your memory likes a little struggle," "The forgetting curve, and how to bend it," "Switching rules without losing the thread," "Set shifting in everyday life," "You do not use ten percent of your brain," "Do brain games make you smarter?," "Remembering what you read at work," "Why names escape you at the worst moment," "Argue with yourself, gently," "Numbers are arguments too," "How to read a cognitive training study," "What sleep studies actually measure," "Speed comes from recognition, not rushing" and "Reaction time is a whole-body measure."
- Several articles make broad or strong claims without specific citations, for example: "Most work reading is forgotten within a day" (`real-life-notes`); "Give them one and they stay" (`real-life-names`); "Aerobic activity has the most consistent effect on cognition"; "pick sleep timing. It improves nearly everything else on the list"; processing speed "peaks in the twenties and declines steadily after"; "this habit transfers" (`argue-with-yourself`); and "the findings are unusually consistent" (`research-sleep-studies`).
- `docs/PHASE9_CONTENT_REVIEW.md` says 0 hard prohibited medical, diagnosis, cure, IQ or brain-age claims, but 15 watchlist lines in `src/data.js` use soft brain-training or health-outcome language. It states: "These are not proof of a problem, but they should be reviewed by a genuine psychology/education professional because they sit near the line between practice and real-life benefit." Its remaining open item says scientific claims are based on product-user copy and general knowledge, not a review of primary sources; an independent psychology/education reviewer must review the educational articles (the current `src/data.js` count is 24).
- Courses and lessons cover brain basics, attention, memory, reasoning, language and related topics; spaced repetition uses a simplified SM-2-style algorithm, described internally as not a validated learning algorithm.

Review focus:
- Check accuracy, strength and consistency of scientific claims in `BRAIN_NOTES`, articles, courses, lessons, myth/fact content and onboarding. Identify claims needing citations, softer wording or removal, and provide correct sources where possible.
- Review "brain health" advice and lifespan claims for medical/health-advice risk and for representativeness of evidence. Review the generic "source" labels and whether they are misleading or insufficient.
- Review the spaced-repetition feature and learning-strategy articles for educational soundness and accurate claims.

### P4 — Assessment language and instruments

Observed facts:
- `docs/ASSESSMENT.md` defines the 12-skill assessment as an **in-app performance check**, not a clinical test, IQ test, diagnostic tool, brain-age estimate or cognitive-ability certification. Short mode is 12 drills, extended mode 24 drills; starts at level 3; 28-day recheck suggested; scores and sessional accuracy are used. No normative sample, age/population norms or test-retest reliability study exists. The results report says results show performance on in-app tasks, not clinical or diagnostic status.
- The baseline fit test has three games (memory, flexibility, number skills) and presents a "starting point," "brain profile," strongest/weakest areas and a suggested plan. The timed-test page includes Trail Making A/B (20 targets each), Digit Span Forward/Backward (3–10 digits) and Digit Symbol Coding (20 digits, 9 symbols), with disclaimers that these are in-app practice versions, not standardized/clinical tests. It also states: "Most adults hold around seven forwards and five or six backwards."
- Landing page labels include "Cognitive assessments" and list Trail Making A/B, Digit Span and Digit Symbol Coding alongside "Actual performance, not a guess." A public claim says "Discover your starting point — Get a personalized snapshot of your cognitive strengths and weaknesses."
- Personalization docs say the "brain profile" aggregates the latest session per skill, ranks areas by average accuracy, labels top two as strongest and bottom two as weakest, and uses a weighted-r recommendation score. `SCORING.md` says fit-test percentages are not validated scores and must not be presented as clinical or population percentiles.

Review focus:
- Are the use of classic test names (Trail Making, Digit Span, Digit Symbol Coding), the "most adults" norm statement and "cognitive assessments" / "strengths and weaknesses" labels misleading given the absence of norms, standardization, reliability and clinical validity? Recommend whether to rename, qualify or remove.
- Is the "in-app performance check" framing sufficient on the Landing page, assessment page, baseline results and progress reports? Does the app avoid percentile/clinical interpretation? Are the 28-day recheck and session comparisons educationally defensible? Check practice effects, fatigue/sleep/device effects and accessibility fairness.

### P5 — Social, emotion and social-cognition content

Observed facts:
- The social bank has 100 items; documentation separately describes 50 "feeling" items and 50 "response" items (with item families such as `social-feeling-*`). The app also has a Social Cues exercise and a Social Cognition skill area.
- Phase 6/7 reviews flagged many earlier-tier items that present a single cue (for example, wide eyes and open smile; checking a phone during a story; a third call) as the "most likely" feeling or best response. Higher-tier items use more hedging, but early tiers risk teaching single-cue mind-reading as fact. Phase 9 says the bank was edited for length checks, not fully rewritten; a psychologist/counsellor review remains open.

Review focus:
- Review all feeling and response items (or an agreed representative sample) for cultural assumptions, neurodiversity sensitivity, gender/age/authority assumptions, ambiguity, and whether "most likely" language is justified. Should items offer multiple plausible interpretations or context caveats? Review the "Social Cues" exercise and "Social Cognition" label as well.

### P6 — Difficulty, item quality and educational calibration

Observed facts:
- Tiers are hand-assigned labels, not measured difficulty. The Phase 6 review found logic items repeating the same contrapositive/conditional structure across tiers and some reading tiers misaligned with reasoning demand (some tier-5 reading items are direct retrieval; some tier-1 items require inference). 31 weak explanations and 9 name/engine mismatches were fixed in Phase 8; automated audit now reports 0 weak explanations and 0 name flags.
- The 502 bank items are original content generated/edited by the build team. Automated tests check structure, unique ids/options, one keyed answer, minimum explanation length, tier counts and 60-day no-repeat simulation. No teacher or assessment-editor review of logic, math, reading level, ambiguity or tier calibration has been done.
- Some content uses UK spelling and currency in places; the product locale is not explicitly decided. Reading passages include original items and later reading items; math/ratio/probability word problems are generated.

Review focus:
- Review item quality, correctness and ambiguity in logic, reading, math, social and vocabulary/analogy banks, with priority on high tiers and flagged structures. Review whether tiers and levels are educationally meaningful or should be relabelled; check reading level and plain language for adults; decide UK vs US spelling/currency.

### P7 — Personalization, progress reporting and labels

Observed facts:
- Personalization is documented as rule-based and hand-tuned: no machine learning or generative AI; it uses saved exercises, accuracy, goals, starting level, inactivity, training load and fatigue signals, with weights set by product design. It says it does not predict intelligence, dementia, ADHD, brain age or clinical status, and has no medical expert involvement.
- Progress UI includes streaks, daily minutes, personal bests, trophies, player level/title, accuracy, workout completion, before/after comparisons, programs and skill profile. Leaderboards opt in; ranks and percentiles are among participating members only; fit-test/assessment rows are excluded from rankings; suspicious sessions are filtered server-side. Play time assumes about 8 seconds per question; durations are estimates.
- Program taglines include "Remember more of what you see, read and hear," "Hold more in mind while you work with it," "Filter out noise and stay on one thing," "Picture shapes, turns and positions in your mind," "Use words, meaning and links with precision" and "Work with numbers in your head, calmly."

Review focus:
- Are "fatigue," "training load," "cognitive skill profile," "strongest/weakest," player levels/titles and percentile/rank displays appropriate and clearly in-app? Do they imply validated ability, clinical state or real-world improvement? Is the difference between practice scores and real-world outcomes clear?
- Review before/after and program comparisons for educational validity (practice effects, item exposure, session variability, device/accessibility differences). Review whether leaderboard and streak mechanics create harmful pressure or fairness issues.

### P8 — Education and learning claims

Observed facts:
- Courses and lessons include spaced retrieval, memory techniques, attention, reasoning, language and brain-basics material. Flashcards offer built-in and custom decks with a simplified SM-2-style schedule.
- The Landing page says the coach is rule-based and "not a human coach and not a generative AI system." It markets "Train 12 cognitive skills with 126 engaging brain exercises" and "Structured programs where each workout follows a curriculum."

Review focus:
- Are the course/lesson learning objectives, explanations, reading level and spaced-repetition claims educationally sound? Does the product explain the limits of the simplified scheduler and the difference between practice and proven learning outcomes? Recommend wording and content changes.

## 6. Findings (observed, not professional conclusions)

This section is separate from the recommendations in section 7. Each finding is an observation from the current product or documents. A reviewer must decide whether it needs a change.

| ID | Finding (observed) | Source | Why it needs review attention |
|---|---|---|---|
| F1 | **Marketing and onboarding use improvement/cognitive-ability framing.** Examples: "Train your brain," "Train sharper," "Train 12 cognitive skills," "personalized snapshot of your cognitive strengths and weaknesses," and goals such as "Improve cognition overall," "Improve memory," "Improve processing speed" and "Improve mental flexibility." The FAQ/footer say the product is for practice and not medical, and the brain-games article says far transfer is small and inconsistent. | `src/LandingPage.jsx`, `src/landingData.js`, `src/AuthPages.jsx`, `src/extraPages.jsx`, `src/LegalPages.jsx`, `src/data.js` article `myths-brain-games` | Possible tension between marketing/goal wording and disclaimers; possible implied general cognitive enhancement or real-world benefit. Legal and psychology/education reviewers must judge whether wording is misleading or adequately qualified. |
| F2 | **Assessment wording uses clinical-style test names and an unsourced norm statement.** The Landing page says "Cognitive assessments" and lists Trail Making A/B, Digit Span and Digit Symbol Coding. The timed-test page says, "Most adults hold around seven forwards and five or six backwards." The 12-skill check and fit test have no normative sample, age/population norms, reliability study or clinical validation; internal docs call them in-app performance checks. "Strengths and weaknesses" and "brain profile" derive from in-app accuracy. | `src/LandingPage.jsx`, `src/LegalPages.jsx`, `src/extraPages.jsx`, `docs/ASSESSMENT.md`, `SCORING.md`, `docs/PERSONALIZATION.md` | Risk that users read in-app results as standardized, clinical or population-normed. Test names, norm statement and "assessment" labels need reviewer judgement. |
| F3 | **Several scientific, health and learning claims lack specific citations or use strong wording.** `BRAIN_NOTES` uses generic source labels such as "Stress and working memory research" and wording such as "genuinely help." Articles and lessons include broad claims: "Most work reading is forgotten within a day"; "Give them one and they stay"; "Aerobic activity has the most consistent effect on cognition"; "pick sleep timing. It improves nearly everything else on the list"; processing speed "peaks in the twenties and declines steadily after"; "this habit transfers"; and "the findings are unusually consistent." Internal Phase 9 review lists 15 watchlist lines in `src/data.js`; no primary-source check has been done. | `src/data.js` (`BRAIN_NOTES`, `ARTICLES`, courses), `docs/PHASE6_CONTENT_REVIEW.md`, `docs/PHASE9_CONTENT_REVIEW.md` | Possible unsupported health/learning claims, overstatement or missing sourcing. Psychology/education reviewer should judge accuracy and whether citations, softer wording or removal are needed. |
| F4 | **Social/emotion bank may present single-cue interpretations as "most likely."** The social bank has 100 items (50 feeling and 50 response items per docs); earlier reviews flagged items inferring feelings/responses from limited cues and risks around cultural assumptions and neurodiversity. Some items were added in later phases; full professional review is pending. | `docs/PHASE6_CONTENT_REVIEW.md`, `docs/PHASE7_CONTENT_REVIEW.md`, `docs/PHASE9_CONTENT_REVIEW.md`, social bank source files | A psychologist/counsellor should review sensitivity, ambiguity and whether the app is teaching single-cue mind-reading under "social cognition" or "Social Cues." |
| F5 | **"126 exercises" means 126 named exercises across 16 engines and 58 behaviour families, with shared templates.** Some exercises share generators or grids. Nine display names were corrected in Phase 8 to match engine behaviour; automated audit now reports 0 name flags. Not all 126 exercises were played in a browser (16 representative sessions were checked). | `src/data.js`, `docs/EXERCISE_QUALITY.md`, `docs/PHASE7_CONTENT_REVIEW.md`, `docs/PHASE8_CONTENT_REVIEW.md`, `docs/PHASE9_FINAL_LAUNCH_REPORT.md` | The count is accurate as named exercises, but reviewers should decide how to describe variety, templates and coverage honestly in marketing and product copy. |
| F6 | **Onboarding collects optional date of birth and self-check answers, but the Privacy Policy does not name them explicitly.** The setup form has an optional date-of-birth input saved in setup data. A five-question self-check about everyday focus/memory is saved as `assessmentScore`; copy says it is not a diagnosis. Code state also includes `gender`, `education` and `source` keys, but no visible inputs for them appear in the setup steps reviewed; they are saved as empty strings. Age confirmation says no date of birth is collected for age verification. | `src/extraPages.jsx` lines around 100–240, `src/LegalPages.jsx` Privacy 2.2, `docs/PHASE9_FINAL_LAUNCH_REPORT.md` | Privacy notice completeness and data minimization; self-check answers may look like health information. Confirm whether optional DOB/self-check data should be kept, removed or explicitly disclosed. |
| F7 | **Billing/refund process is manual and future-facing.** Prices are US$7.99/month or US$59/year; auto-renewal; no free trial; 30-day money-back is first-time only, excludes renewals and is handled by emailing support. There is no in-app refund flow. Live payments are disabled; Stripe live prices and tax settings are not configured. "Free forever" and "planned price" wording is public while payments are off. | `src/LegalPages.jsx` Subscription 4.1–4.8, `src/LandingPage.jsx`, `docs/phase11-evidence/stripe-test-matrix.md`, current production health/ops docs | Consumer-protection, auto-renewal and refund clarity; need an owner-defined support workflow and confirmation of checkout disclosures, taxes and currency before live payments. |
| F8 | **User-content ownership and moderation terms need legal review.** Free members assign ownership of public content to Fitness Boise; Premium members keep ownership and grant a broad licence. Owned content may be used to promote the service; identifiable testimonials need explicit permission and marketing permission is separate from posting. Moderation appeals have a 30-day window and say the operator's decision is final. Retention of moderation history is provisional and not in the Privacy Policy retention list. | `src/LegalPages.jsx` Terms 1.7, 1.9–1.11; `LEGAL_REVIEW.md`; `docs/PHASE9_FINAL_LAUNCH_REPORT.md` | Fairness and enforceability of the free-member assignment, licence scope, marketing/publicity use, moderation/appeal wording and retention transparency. |
| F9 | **Retention statements do not fully match current automated controls.** Privacy 2.9 and Account Deletion 7.7 describe protected backups up to 90 days and backups/recovery; off-site encrypted backups are active since 31 December 2026 (Gate 4, daily backup, maximum 90 days by manual maintenance, evidence `docs/phase11-evidence/backup-restore-drill.md`), and D1 Time Travel is 7 days. Daily cleanup removes expired rate limits and operational events older than 90 days; automated cleanup for moderation actions, reports, billing events and Stripe events is not active, and archive prune/compact is manual. Several policy provisions use "should" rather than "will" (for example payment card handling, provider data limits, analytics disabled). | `src/LegalPages.jsx` Privacy 2.2, 2.6, 2.9, 2.10; `docs/PHASE11_OWNER_CHECKLIST.md`; `LEGAL_REVIEW.md`; `RUNBOOK.md`, `LAUNCH_READINESS.md`; Gate 4 evidence | Policy may overpromise or be ambiguous compared with current operations. Lawyer should decide whether to align wording now or require controls before launch; owner must confirm retention decisions. |
| F10 | **Age assurance is self-attestation only.** Registration requires an 18+ checkbox and rejects under-18 self-reporting; the UI says age is not independently verified; no identity documents, date of birth or selfies are collected for age confirmation. Self-attestation is the current policy; no third-party verification provider is integrated. | `src/AuthPages.jsx`, `src/LegalPages.jsx` Terms/Privacy/Children's Privacy, `docs/PHASE9_FINAL_LAUNCH_REPORT.md` | Lawyer and owner should confirm whether self-attestation is acceptable for the 18+ US/Canada launch or whether age assurance changes are needed. |
| F11 | **Accessibility statement is a target, not a claim of compliance, with manual testing pending.** Target is WCAG 2.2 AA "where reasonably practicable"; automated axe-core checks report 0 critical/serious violations; keyboard-only checks passed core flows; manual screen-reader, Safari/Edge and physical-device tests are outstanding. | `src/LegalPages.jsx` Accessibility Statement; `docs/PHASE11_OWNER_CHECKLIST.md` / Gate 7 items | Legal review of commitments and known limitations; finalize statement after manual testing. Also relevant to assessment fairness and timed tests. |
| F12 | **Progress and personalization labels may imply more than practice performance.** The app uses "fatigue," "training load," "cognitive skill profile," "strongest/weakest," player levels/titles, leaderboard ranks/percentiles and before/after comparisons. Internal docs say the system is rule-based, with hand-tuned weights and no validated prediction or clinical use. Leaderboard ranks/percentiles cover participating members only. | `docs/PERSONALIZATION.md`, `SCORING.md`, `docs/ASSESSMENT.md`, `src/extraPages.jsx`, Phase 9 final report | Review whether labels, rankings and comparison screens imply validated ability, clinical state or real-world improvement; check fairness and pressure from streaks/leaderboards. |

## 7. Recommendations (proposed, not approved)

These are proposed actions and industry-standard defaults for the owner and reviewers to accept, change or reject. **None of these recommendations is implemented, approved, legally required or professionally endorsed.** Item IDs in brackets refer to findings in section 6 and review items in sections 4, 5 and 9.

| ID | Proposed recommendation | Proposed default where a decision is needed | Decision needed from |
|---|---|---|---|
| R1 | Complete independent legal review of all nine legal/support pages and the related public claims before paid public launch. Record the reviewed version and scope. Update policy acceptance versions only if wording changes. | Do not describe the product or policies as "legally reviewed" until written reviewer sign-off is received. Keep payments off until Gate 8. | Owner + lawyer [L1–L10] |
| R2 | Have the psychology/education reviewer propose approved wording for cognitive-training, improvement and transfer claims across Landing, auth, onboarding and in-app pages. Move relevant disclaimers closer to those claims. | Prefer plain practice framing (for example, "practice exercises for memory, attention and reasoning") over broad improvement promises; avoid claiming general cognitive enhancement or real-world benefit unless substantiated. | Owner + psychology/education reviewer [F1, P2] |
| R3 | Ask the reviewer whether to rename or qualify clinical-style test names (Trail Making, Digit Span, Digit Symbol Coding), remove or source the "most adults" norm statement, and avoid "cognitive assessments" / "strengths and weaknesses" outside a clearly in-app context. | Label timed tests as in-app practice versions, not standardized or clinical tests; remove population-norm comparisons unless properly sourced and explained; use "in-app result" or "practice profile" wording where appropriate. | Owner + psychology/education reviewer [F2, P4] |
| R4 | Review and revise scientific, health and learning claims in `BRAIN_NOTES`, articles, courses, lessons and myth/fact copy. Add specific citations where claims are retained, or soften/remove them. Review generic source labels. | For any retained scientific or health statement, cite a reliable source and note where evidence is limited or mixed; avoid medical or preventive health advice; remove unsupported broad claims. | Owner + psychology/education reviewer [F3, P3, P8] |
| R5 | Have a psychologist/counsellor review all social/emotion feeling and response items and the Social Cues exercise for cultural assumptions, neurodiversity and ambiguity. Revise single-cue "most likely" items as advised. | Use hedged language and multiple plausible interpretations where context is limited; record coverage (all items or agreed sample) and date. | Owner + psychology/counsellor reviewer [F4, P5] |
| R6 | Have a teacher/assessment editor review tiers, item difficulty, ambiguity and reading level, with priority on flagged logic/reading structures and math/ratio/probability items. Decide UK vs US spelling/currency. | Treat tiers as product difficulty labels, not measured ability levels; confirm or relabel after review. | Owner + education/assessment reviewer [F5, P6] |
| R7 | Align onboarding data with the Privacy Policy and data minimization. Decide whether optional date of birth and self-check answers are needed; remove them if not, or explicitly disclose purpose, optional nature and retention if kept. Confirm gender/education/source are not collected. | Default: do not collect optional DOB or self-check answers unless there is a defined product or legal need; if kept, add them to Privacy 2.2 and retention wording. | Owner + lawyer [F6, L2] |
| R8 | Review the user-content ownership/assignment, licence, marketing-use and moderation/appeal provisions with the lawyer. Decide retention periods for moderation/reports and implement cleanup or clear retention wording after legal review. | Default for consumer fairness and clarity: use a clear non-exclusive licence rather than an ownership assignment for free-member content unless there is a specific reason; keep marketing use separate and opt-in. | Owner + lawyer [F8, L1, L7] |
| R9 | Define the 30-day money-back support process and make it consistent with published policy and law: who handles it, response target, eligibility, refund method and record-keeping. Re-review auto-renewal, cancellation, price, tax and currency wording before live payments. | Default: documented email support workflow with prompt acknowledgement and refund to the original payment method; keep payments off until live prices, taxes and checkout disclosures are approved. | Owner + lawyer [F7, L4] |
| R10 | Align retention and backup statements with actual controls before launch. Decide whether to activate off-site backup later or adjust policy wording; confirm legal holds and replace ambiguous "should" statements with clear commitments or current facts. | Default: do not promise a 90-day backup retention period until the control exists; state actual retention and obtain lawyer review of all retention periods. Do not change backup configuration during Gate 6. | Owner + lawyer [F9, L2, L7] |
| R11 | Confirm the legal entity name, registration/business details and whether they belong in the policies/contact page. Decide and document age-assurance posture. | Default: use the verified legal entity name and registered details in policies; keep 18+ self-attestation clearly disclosed unless a lawyer advises that additional assurance is required. | Owner + lawyer [F10, L1, L6] |
| R12 | Finish manual accessibility checks (screen reader, Safari/Edge, physical devices), confirm the WCAG 2.2 AA target and update the Accessibility Statement with real results and known limitations. Have the lawyer review the commitment and contact route. | Default: keep "target, not full compliance" wording and publish known limitations only after testing; offer a support contact for accessibility requests. | Owner + lawyer; accessibility checks in later gate [F11, L8] |
| R13 | Clarify in product and marketing copy that 126 exercises are delivered through 16 engines/58 behaviour families, with shared templates where applicable. Confirm the current article and course counts before external use. | Default: describe "126 exercises across 16 game types" and avoid implying 126 independent tests; keep counts consistent across Landing, docs and marketing. | Owner + psychology/education reviewer [F5, P1] |
| R14 | Review personalization/progress labels and comparisons ("fatigue," "cognitive skill profile," "strongest/weakest," player levels, percentiles, before/after) with the psychology/education reviewer. Adjust labels or explanatory copy where they imply validated ability or clinical state. | Default: use in-app practice language, explain that ranks/percentiles are among participating members only, and avoid health or ability interpretations. | Owner + psychology/education reviewer [F12, P7] |

### Proposed industry-standard defaults for the whole pack

Unless a reviewer advises otherwise, the owner may use these as starting defaults for discussion:

- An 18+ US/Canada launch, with clear education/practice framing and no medical, clinical, IQ, brain-age, diagnostic or treatment claims anywhere.
- All legal pages reviewed by a qualified lawyer before paid public launch; all high-risk psychology/education content reviewed by a qualified professional before public launch; written scope and approval records stored with this pack.
- Payments remain off until Gate 8; no legal or launch claims are made from internal tests alone.
- Data minimization: collect only what the product and legal obligations need; describe retention accurately; do not promise controls that are not active.
- Accessibility target remains WCAG 2.2 AA where reasonably practicable, with honest known limitations and a feedback route.
- Review findings are handled through the approval tracking table; requested changes are recorded, closed and rechecked before final approval.

## 8. Reviewer questions

### Questions for the lawyer (US and Canada)

1. **Entity and contract formation:** Are the operator name, address and contact details sufficient for the Terms, Privacy Policy and Contact page? Do we need to add a registered business number, state/provincial registration details or a separate privacy officer/contact? Is the 18+ US/Canada eligibility restriction clear and enforceable?
2. **User content and ownership:** Is the free-member assignment of ownership of public content in Terms 1.7, and the Premium licence, fair and enforceable for US/Canada consumers? Is the marketing-use permission clear, and do we need separate consent for using public content or identifiable testimonials? Would a non-exclusive licence for all members be safer or simpler?
3. **Moderation, suspension and appeals:** Are the moderation, content-removal, suspension and 30-day appeal provisions in Terms 1.10–1.11 fair and clear? Is "final decision" wording acceptable? What notice, reasons and records should we keep?
4. **Liability, indemnity and disputes:** Are the "as is" disclaimers, liability cap (greater of 12 months' payments or US$100), user indemnity, Idaho law and Boise venue provisions enforceable in US and Canadian consumer contracts? Do the consumer-rights carve-outs sufficiently preserve non-waivable rights? Is omitting mandatory arbitration acceptable for both markets?
5. **Subscriptions, renewals and refunds:** Do the Subscription Policy (US$7.99/month, US$59/year, auto-renewal, cancel anytime, access to end of paid period, 30-day first-time-only money-back refund, manual email support, renewal exclusion and price-change terms) comply with US state automatic-renewal rules and Canadian consumer-protection rules? What pre-purchase disclosures, consent, cancellation confirmation and refund timelines are required? How should taxes, currency and failed payments be described?
6. **Privacy notice and data categories:** Are the data categories and purposes in Privacy 2.2–2.5 complete for optional date of birth, self-check answers, goal selections, time zone and error/technical data? Is any of this sensitive or health information? What changes are needed to the notice, consent and data-minimization approach?
7. **Retention, deletion and backups:** Are the retention periods in Privacy 2.9 and Account Deletion 7.7, and the exclusions/legal holds, adequate and accurate? The off-site backup is paused and D1 Time Travel is 7 days, while the policy describes backups up to 90 days. Should we change the policy now or require backup activation before launch? What retention should apply to moderation actions, reports, billing events and Stripe events, and how should deletion/export requests be verified?
8. **Privacy rights and international transfers:** Are the US state privacy rights and Canadian access/correction/deletion/withdrawal rights, verification process, targeted-advertising opt-out and appeal mechanisms sufficient for the current US/Canada audience? Are processor contracts, cross-border transfer safeguards and provider categories (Cloudflare, Resend, Stripe) adequate, or is a named subprocessor list required?
9. **Cookies and analytics:** Does the Cookie Policy match current essential-only practices? If analytics or similar tools are enabled later, what consent banner/opt-out is required in the US and Canada? How should local storage and email-link tracking be disclosed?
10. **Children and age assurance:** Is self-attested 18+ confirmation acceptable for this product, or do COPPA/Canadian children's privacy rules or platform expectations require additional age assurance? What should happen if an account is later reported to belong to a minor?
11. **Disclaimers, advertising and consumer protection:** Do the Medical & Cognitive Disclaimer, FAQ and footer adequately qualify claims such as "Train your brain," "Train 12 cognitive skills," "cognitive strengths and weaknesses," "cognitive assessments" and "free forever"? What substantiation and disclosure should we keep for advertised claims, prices and testimonials?
12. **Accessibility and support:** Is the Accessibility Statement's WCAG 2.2 AA "where reasonably practicable" target, known-limitations list and feedback route sufficient for US/Canada accessibility obligations? Are support contact and response expectations adequate for privacy, billing, deletion and legal notices?

### Questions for the psychology and education reviewer

1. **Exercise and skill claims:** Do the 12 skill-area names, exercise names/descriptions and program taglines accurately describe the tasks? Which labels imply broader cognitive abilities, real-world transfer or clinical constructs? How should we describe 126 exercises across 16 engines and 58 behaviour families honestly?
2. **Cognitive-training evidence:** Given current evidence on near and far transfer, what claims can be supported for "Train your brain," "Train sharper," "Improve memory," "Improve cognition overall," "cognitive strengths and weaknesses" and "brain training"? What wording should be removed, softened or qualified, and where should disclaimers appear?
3. **Assessments and norm statements:** Is it appropriate to offer a 12-skill "assessment," fit test and timed Trail Making/Digit Span/Digit Symbol Coding tasks? Should classic clinical test names be changed or qualified? What should we do with "Most adults hold around seven forwards and five or six backwards" and other comparison/norm statements given there are no norms or reliability studies? Is the 28-day recheck defensible?
4. **Assessment interpretation and fairness:** Do the results screens, "brain profile," strongest/weakest labels, before/after comparisons and session reports avoid clinical or ability overinterpretation? What practice-effect, fatigue, device, accessibility or cultural fairness caveats should users see?
5. **Social and emotion content:** For the 50 feeling and 50 response items and the Social Cues exercise, which items present single-cue interpretations as "most likely"? What cultural, neurodiversity, age, gender or authority assumptions need correction? Should items present multiple plausible meanings or add context caveats? What review coverage do you recommend?
6. **Scientific sourcing:** Which claims in `BRAIN_NOTES`, the articles, courses and lessons are accurate, which need citations, and which should be softened or removed? Please advise on the generic source labels (for example, "Stress and working memory research") and on stronger statements about stress, sleep, plasticity, brain health, lifespan peaks, reading retention and naming.
7. **Health-advice and lifespan content:** Are the "brain health," "staying sharp after sixty" and "how thinking changes across the decades" articles appropriate as general educational content, or do they need reframing/citations to avoid medical advice or overstatement? Is the "What actually moves the needle" list adequately supported?
8. **Difficulty and item quality:** Are tiers/levels educationally meaningful and calibrated for logic, reading, math, social and vocabulary/analogy items? Which flagged structures or high-tier items need revision? Is the reading level, plain language and UK/US spelling/currency suitable for an adult US/Canada audience?
9. **Personalization and progress labels:** Are "fatigue," "training load," "cognitive skill profile," "strongest/weakest," player levels/titles, streaks, rankings/percentiles and program recommendations appropriate? Do they imply validated ability or create fairness/pressure concerns? What user-facing explanations should accompany them?
10. **Learning content and spaced repetition:** Are the course/lesson objectives, memory strategies, myth/fact content and explanations educationally sound? Is the simplified SM-2-style flashcard scheduler described honestly, and what learning-outcome claims (if any) are defensible?
11. **Onboarding self-check and goals:** Does the five-question everyday focus/memory self-check read like a health screen? Is "not a diagnosis" enough? How should goal wording such as "Improve cognition overall" be framed, and should the self-check be kept, changed or removed?
12. **Scope and sampling:** Given the size of the library, what must be reviewed in full versus sampled, and what qualifications, coverage records and written conclusions should accompany your review? What are the highest-risk items to review first?

## 9. Approval tracking

**All statuses are pending and no reviewer is assigned.** The owner set the reviewer budget to $0 on 28 December 2026. No reviewer will be engaged under the current decision, and no status may change without written reviewer scope, findings and approval. Record the reviewer's name and qualifications, date, version/commit reviewed, requested changes, and the final approval scope. Internal tests and this pack are not approvals.

| ID | Review item | Reviewer (name, role, qualifications) | Status | Requested changes (reviewer) | Final approval (scope, date) |
|---|---|---|---|---|---|
| L1 | Terms of Service | Unassigned — lawyer (US/Canada consumer, contracts, privacy) | Pending — not started | | Not approved |
| L2 | Privacy Policy | Unassigned — lawyer (US/Canada privacy) | Pending — not started | | Not approved |
| L3 | Medical & Cognitive Disclaimer | Unassigned — lawyer + psychology reviewer | Pending — not started | | Not approved |
| L4 | Subscription & Billing Policy | Unassigned — lawyer (consumer, auto-renewal, refunds) | Pending — not started | | Not approved |
| L5 | Cookie Policy | Unassigned — lawyer (privacy/cookies) | Pending — not started | | Not approved |
| L6 | Children's Privacy Policy & age assurance | Unassigned — lawyer (children's privacy/age assurance) | Pending — not started | | Not approved |
| L7 | Account Deletion Policy & retention controls | Unassigned — lawyer + owner for retention facts | Pending — not started | | Not approved |
| L8 | Accessibility Statement | Unassigned — lawyer; manual accessibility testing in later gate | Pending — not started | | Not approved |
| L9 | Contact, support, moderation notices and appeals | Unassigned — lawyer | Pending — not started | | Not approved |
| L10 | Consumer-protection and advertising review | Unassigned — lawyer (US/Canada advertising/consumer law) | Pending — not started | | Not approved |
| P1 | Exercise claims, names, skill categories and variety | Unassigned — psychology/education reviewer | Pending — not started | | Not approved |
| P2 | Cognitive-training and transfer claims | Unassigned — psychology/education reviewer | Pending — not started | | Not approved |
| P3 | Scientific evidence, sources and educational content | Unassigned — psychology/education reviewer | Pending — not started | | Not approved |
| P4 | Assessment language and instruments | Unassigned — psychology/assessment reviewer | Pending — not started | | Not approved |
| P5 | Social, emotion and social-cognition content | Unassigned — psychologist/counsellor | Pending — not started | | Not approved |
| P6 | Difficulty, item quality and educational calibration | Unassigned — teacher/assessment editor | Pending — not started | | Not approved |
| P7 | Personalization, progress reporting and labels | Unassigned — psychology/education reviewer | Pending — not started | | Not approved |
| P8 | Education and learning claims (courses, lessons, spaced repetition) | Unassigned — education/learning reviewer | Pending — not started | | Not approved |

### Tracking rules

- Keep one row per review item. Link each requested change to a file, line or screenshot and to the finding/recommendation ID where useful.
- Distinguish **must change before launch**, **should change**, and **consider**. Record owner acceptance and implementation date for each requested change.
- Final approval must state exactly what was reviewed (version, files/sections, full or sampled coverage, date) and any conditions. A reviewer approving one item does not approve other items.
- If a reviewer is unqualified for part of an item, split or refer that part to another qualified reviewer. If policy wording changes, re-version the policy and confirm whether users must re-accept.
- Do not publish reviewer names, qualifications or approval claims externally without consent; keep approval records with this pack.

## 10. Outstanding decisions requiring owner input

**Owner answers recorded on 28 December 2026:** O1 is closed (review declined, budget $0, no one contacted). O2 is confirmed (Fitness Boise LLC d/b/a Wiastro, 9169 W St State St, Garden City, ID 83714, United States, support@wiastro.com). Defaults for O3–O15 were adopted as working choices. See `gate6-owner-decision-review.md` for the decision record and `gate6-defaults-implementation-plan.md` for the proposed implementation plan. The rows below are kept as the original question list. They are not implemented and not professionally approved.

| ID | Decision needed | Why it is needed | Proposed default for discussion |
|---|---|---|---|
| O1 | **Appoint reviewers and confirm scope.** Select a qualified US/Canada lawyer and a qualified psychology/education reviewer (or separate psychology and education reviewers). Confirm scope, fees, availability and whether full or sampled content review is commissioned. | No external review can start without named reviewers and an agreed scope. | Lawyer first for policies and claims; psychology/education reviewer for high-risk claims and content. Record scope in the tracking table. |
| O2 | **Confirm operator legal identity and registration details.** Verify the exact legal entity name, DBA, address, tax/registration details and whether any business identifiers or privacy officer details belong in the policies and Contact page. | Policies and contracts must identify the contracting party correctly. | **Confirmed by the owner:** Fitness Boise LLC, DBA Wiastro, 9169 W St State St, Garden City, ID 83714, United States, support@wiastro.com. Use "Fitness Boise LLC d/b/a Wiastro" consistently in proposed policy wording. Proposed corrections are in `gate6-operator-name-policy-review.md`; existing policy pages still use the former wording and are not yet updated. |
| O3 | **Age assurance posture.** Decide whether to keep self-attested 18+ confirmation or explore a third-party age-assurance provider before launch. | Affects Children's Privacy Policy, registration flow, vendor contracts, privacy notice and cost. | Keep self-attestation with clear disclosure unless the lawyer says additional assurance is required. Do not integrate a provider without separate approval and privacy review. |
| O4 | **User-content ownership and marketing use.** Decide whether to keep free-member assignment / Premium licence and current marketing-use wording, or move to a non-exclusive licence for all users / separate marketing consent. | Key fairness, consumer-protection and consent issue in Terms 1.7 and Privacy Policy. | Ask the lawyer; default for simplicity/fairness is a clear non-exclusive licence with separate opt-in marketing permission. |
| O5 | **Retention periods and cleanup.** Confirm retention for moderation actions, reports, billing events, Stripe events, operational/security logs, support records, backups and legal holds; decide policy wording and whether to implement automatic cleanup. | Current Privacy Policy does not list moderation/reports; provisional owner retention exists but automated cleanup is not active; backup statement conflicts with paused off-site backup. | Set explicit periods with the lawyer; align policy with actual controls before launch; do not promise 90-day backups until active. Do not change backup configuration in Gate 6. |
| O6 | **30-day money-back and refund support process.** Define the email support workflow: eligibility checks, first-time-only renewal exclusion, refund method, response target, record-keeping and how statutory rights are handled. | The manual email process must be operable and consistent with the published policy and US/Canada consumer law. | Documented support workflow with prompt acknowledgement and refund to original payment method; lawyer to confirm wording. |
| O7 | **Pricing, tax and currency wording.** Confirm US$7.99/month and US$59/year, USD currency, tax display/settings and Stripe live-price setup for a later gate; decide whether to keep "free forever" and "planned price" wording. | Prices, auto-renewal and taxes must be accurate and clearly disclosed before live payments. | Keep current prices as planned labels; confirm tax and checkout disclosures with lawyer/accountant before Gate 8; remove or qualify "free forever" if it could be read as a permanent promise. |
| O8 | **Onboarding data.** Decide whether to keep or remove optional date of birth and the five self-check answers; confirm gender/education/source fields are not collected. | Potential privacy notice gap and data minimization issue; self-check may read as health screening. | Remove optional DOB and self-check answers unless there is a defined need; if kept, disclose them clearly in Privacy 2.2 and explain purpose and retention. |
| O9 | **Assessment/test naming and norm statement.** Decide whether to rename Trail Making/Digit Span/Digit Symbol, remove/qualify "Most adults…" and adjust "cognitive assessments," "strengths and weaknesses" and "brain profile" labels based on reviewer advice. | Reduces risk of users treating in-app tasks as standardized or clinical tests. | Qualify as in-app practice versions; remove unsourced norm comparison unless properly sourced; use practice-result language. |
| O10 | **Scientific and health claims.** Decide whether to add citations, soften or remove uncited claims in Brain Notes, articles, courses/lessons and source labels. | Several statements make health, lifespan, learning or brain-training claims without specific citations; reviewer sign-off is pending. | Cite reliable sources for retained claims, soften uncertain claims and remove medical/preventive advice; ask reviewer to approve final wording. |
| O11 | **Social/emotion content edits.** Decide whether to accept the psychologist/counsellor recommendations for the 50 feeling and 50 response items and Social Cues exercise, and what review coverage to commission. | Potential cultural, neurodiversity and single-cue interpretation issues; professional review is pending. | Commission full review of the social/emotion bank; revise single-cue "most likely" items as advised. |
| O12 | **Exercise-variety and count wording.** Decide how to describe 126 exercises, 16 engines, 58 behaviour families, 12 skills and shared templates in public copy, and confirm the current article/course counts. | Avoid implying more independent tasks or articles than exist. | Say "126 exercises across 16 game types" and keep counts consistent across Landing, docs and marketing. |
| O13 | **Difficulty/tier and language standard.** Decide whether to commission a teacher/assessment editor for tier calibration, item ambiguity and reading level, and whether to use UK or US spelling/currency. | Tiers are hand-assigned labels; no teacher review has been done; some content uses UK spelling/currency for a US/Canada audience. | Commission targeted review of high-risk/high-tier items; adopt US spelling/currency for the US/Canada audience unless there is a reason to keep UK style. |
| O14 | **Accessibility statement and target.** Confirm WCAG 2.2 AA "where reasonably practicable" target, finish manual testing in a later gate, and approve known limitations wording with lawyer review. | Current statement is a target, not a compliance claim; manual testing is incomplete. | Keep target/known-limitations approach; update statement after manual testing; provide support feedback route. |
| O15 | **Next gate sequencing.** Decide when to begin reviewer engagement and whether any policy/content changes should wait for reviewer findings before further build work. | Avoid rework and stale reviews; Gate 6 is preparation only. | Engage lawyer and psychology/education reviewer with this pack; hold non-urgent policy/content rewrites until written findings, except critical factual corrections. |

## 11. Source index for reviewers

### Public policies and routes (as of 26 December 2026)

- `src/LegalPages.jsx` — Terms of Service, Privacy Policy, Medical & Cognitive Disclaimer, Subscription & Billing Policy, Cookie Policy, Children's Privacy Policy, Account Deletion Policy, Accessibility Statement, Contact.
- Public routes: `/terms`, `/privacy`, `/disclaimer`, `/subscription-policy`, `/cookies`, `/childrens-privacy`, `/data-requests` (Account Deletion Policy), `/accessibility`, `/contact`.

### Public claims and onboarding sources

- `src/LandingPage.jsx` — hero, skill blurbs, programs, assessments, pricing, FAQ.
- `src/landingData.js` — landing page structured data.
- `src/AuthPages.jsx` — sign-in/registration, 18+ confirmation and policy acceptance wording.
- `src/extraPages.jsx` — welcome/setup, goals, self-check, baseline fit test, timed tests, progress and personalization UI.
- `src/data.js` — exercise registry, `BRAIN_NOTES`, `ARTICLES`, courses, programs, challenges.
- `src/vocabContent.js`, `src/analogyContent.js`, `src/logicContent.js`, `src/socialContent.js`, `src/readingContent.js` — question-bank content.
- `src/games.jsx` — exercise instructions and in-app screens (as needed for sampled review).

### Internal analysis, limits and audit records

- `LEGAL_REVIEW.md`, `docs/LEGAL_REVIEW.md`, `docs/PHASE9_POLICY_COMPLIANCE.md` — legal open items and policy-to-product matrix.
- `docs/PHASE9_CONTENT_REVIEW.md`, `docs/PHASE6_CONTENT_REVIEW.md`, `docs/PHASE7_CONTENT_REVIEW.md`, `docs/PHASE8_CONTENT_REVIEW.md` — content audits, claim scans and open human-review items.
- `docs/ASSESSMENT.md`, `SCORING.md`, `docs/PERSONALIZATION.md`, `docs/EXERCISE_QUALITY.md`, `docs/CONTENT_AND_ANTI_REPETITION.md`, `docs/LANDING_PAGE.md` — assessment, scoring, personalization and exercise documentation.
- `docs/PHASE9_FINAL_LAUNCH_REPORT.md` — implemented/verified features and remaining open items; `docs/PHASE11_OWNER_CHECKLIST.md` — Gate 6 requirements and later gates.
- `docs/phase11-evidence/` — `stripe-test-matrix.md`, `stripe-audit.md`, `email-matrix.md`, `monitoring.md` (Gate 1–3 evidence); this reviewer pack; `gate6-owner-decision-review.md`; `gate6-reviewer-outreach.md` (not sent); `gate6-operator-name-policy-review.md` and `gate6-operator-name-policy.patch` (proposed, not applied); `gate6-defaults-implementation-plan.md` (proposed O3–O15 plan, not implemented).
- `RUNBOOK.md`, `LAUNCH_READINESS.md` — operational status, backup pause and launch gates.

### Internal check limitations (not approvals)

- Legal tests and claim scans are engineering guards, not legal advice or scientific proof.
- Automated content checks validate structure and rules, not factual accuracy, cultural sensitivity, clinical validity or educational quality.
- No external professional has reviewed any policy, exercise claim, assessment, article, course or social/emotion item. All approval-tracking rows remain pending.

---

**End of reviewer pack.** Prepared by the Freebuff build agent on 28 December 2026. Updated on 30 December 2026 to record the $0 reviewer budget and the internal-review boundary. No live application, production, payment or backup settings were changed. No professional approval is claimed or implied.
