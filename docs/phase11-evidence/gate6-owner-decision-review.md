# WiAstro MindTrainer — Gate 6 owner-decision review

Prepared: 28 December 2026 · Updated: 30 December 2026  
Status: **Decision record. Owner approved D1 Option B on 30 December 2026. Batch 1 and Batch 2 were applied in source; Batches 3–6 are not implemented. Reviewer budget is $0: no lawyer or psychology/education reviewer will be engaged. Residual launch risk is not accepted.**  
Companion documents: `reviewer-pack.md` (reviewer pack), `gate6-reviewer-outreach.md` (draft messages, not sent), `gate6-operator-name-policy-review.md` and `gate6-operator-name-policy.patch` (proposed name edits), `gate6-defaults-implementation-plan.md` (proposed O3–O15 plan).  
Scope limit: This document is not legal advice and is not a professional approval. No reviewer has been engaged. No production, payment or backup setting was changed. Internal checks are build-team checks only and are not professional approval.

> **Important:** All defaults in this document are proposed starting points. The owner or a qualified reviewer must accept, change or reject each one. Nothing here is a lawyer, psychologist, educator or clinician approval.

## Status labels

| Label | Meaning |
|---|---|
| **Owner decision** | Requires the owner's personal choice or facts. |
| **Reviewer decision** | Requires advice from a qualified lawyer or psychology/education reviewer. |
| **Proposed default** | Industry-standard starting point. Not approved, not implemented. |
| **Launch blocker** | Must be settled before a public launch. |
| **Can implement later** | Not needed to open the service; can be fixed in a later batch or gate. |

---

## 1. Prioritized decision list (O1–O15)

### Group 1 — Decisions that genuinely require the owner's personal approval

| ID | Recommended default | Why | Needs owner? | Needs reviewer? | Blocks launch? | Can defer? |
|---|---|---|---|---|---|---|
| O1 | Approve reviewer budget and scope. Engage the lawyer first, then the psychology/education reviewer. | Quotes and scope need the owner's go-ahead. No reviewer can start without it. | **Closed 28 December 2026: owner declined review and set the budget to $0.** | No | Yes, until the owner accepts residual risk or funds review | No |
| O2 | Use **Fitness Boise LLC d/b/a Wiastro** as the operator in policies, with 9169 W St State St, Garden City, ID 83714, United States, and support@wiastro.com. | Policies and contracts must name the right contracting party. | Yes (confirmed by owner) | No (owner-confirmed facts; legal risk remains in section 4) | Yes | No |
| O8 | Remove the optional date of birth and the five self-check answers unless the owner confirms a defined need. Confirm gender, education and source are not collected. | Privacy notice gap and data-minimization risk. The self-check can look like health screening. | Yes (product choice) | Lawyer checks Privacy wording | Yes | No (fix can wait for review) |
| O15 | Start the lawyer now and the psychology/education reviewer next. Hold non-urgent policy and content rewrites until written findings. Fix only critical factual errors sooner. | Avoids rework and stale reviews. Gate 6 is preparation only. | Yes (schedule) | No | No | No (sets the schedule) |
| O13 (language part) | Adopt US spelling and USD for the US/Canada audience. | Quick default for the stated market. | Yes (accept default) | No | No | Can apply later in a content batch |

### Group 2 — Decisions that require a qualified reviewer

| ID | Recommended default | Why | Needs owner? | Needs reviewer? | Blocks launch? | Can defer? |
|---|---|---|---|---|---|---|
| O4 | Move to a clear non-exclusive licence for all users, plus separate opt-in marketing consent. | Current free-member ownership assignment is a fairness and consent risk. | Owner accepts change | Lawyer | Yes | No (settle before launch) |
| O3 | Keep self-attested 18+ with clear disclosure. Do not add an age-assurance provider without separate approval and privacy review. | Matches the current flow. Avoids new vendor cost and privacy duties. | Owner accepts cost if provider needed | Lawyer | No, if lawyer accepts self-attestation | Decision can wait for advice; before launch |
| O5 | Set explicit retention periods per data type. Publish only periods the app enforces. Remove the 90-day off-site backup promise until backup is active. Record legal holds. | Current policy does not match the paused backup and inactive cleanup. | Owner confirms business needs | Lawyer | Yes (policy must match controls) | Cleanup automation can wait; wording cannot |
| O9 | Rename or qualify Trail Making, Digit Span and Digit Symbol as in-app practice versions. Remove the unsourced "Most adults..." norm. Use "practice result" language. | Lowers the risk that users read the tasks as clinical or standardized tests. | Owner approves edits | Psychology reviewer; lawyer checks claims | Yes | No (batch after review) |
| O10 | Cite reliable sources for retained claims, soften uncertain claims, remove medical or preventive advice. | Several health, lifespan and learning claims have no citation. | Owner approves final wording | Psychology/education reviewer | Yes | No |
| O11 | Commission review of the 50 feeling items, 50 response items and the Social Cues exercise. Revise single-cue "most likely" items as advised. | Single-cue items can mislead across cultures and neurotypes. | Owner approves cost | Psychology/education reviewer | Yes (content quality) | Edits can wait for findings; start review now |
| O6 | Document the email refund workflow: acknowledge within 2 business days, refund to the original method, first-purchase only, keep statutory rights. Confirm wording with the lawyer. | The published 30-day promise must be operable and lawful. | Owner defines workflow | Lawyer confirms wording | No for a payments-off launch; yes for Gate 8 live payments | Yes until just before Gate 8 |
| O14 | Keep WCAG 2.2 AA "where reasonably practicable", list known limitations, claim no compliance until manual testing is done. | The current statement is a target, not a compliance claim. | Owner approves wording | Lawyer checks wording; developer does testing | No, if the statement is honest | Manual testing can wait for a later gate |
| O13 (tier part) | Commission a teacher/assessment editor for high-risk, high-tier items later. | Teacher review is useful but not urgent. | Owner approves cost | Education reviewer | No | Yes |

### Group 3 — Decisions that can wait; adopt defaults now

| ID | Recommended default | Why | Needs owner? | Needs reviewer? | Blocks launch? | Can defer? |
|---|---|---|---|---|---|---|
| O7 | Keep US$7.99/month and US$59/year as planned USD labels. Confirm tax and checkout disclosures with an accountant before Gate 8. Remove or qualify "free forever". | Live payments are off, so tax and Stripe price setup can wait. "Free forever" could read as a permanent promise now. | Owner and accountant | Lawyer confirms wording | Tax setup: no. "Free forever" wording: fix before launch. | Yes, except the "free forever" wording |
| O12 | Say "126 exercises across 16 game types". Keep counts consistent everywhere. | Avoids implying more independent tasks than exist. | Owner only | No | No | Yes (batch with content edits) |

## 1a. Owner decisions recorded (28 December 2026)

| ID | Owner answer | Status |
|---|---|---|
| O1 | Declined professional review. Budget for the lawyer and the psychology/education reviewer is **$0**. Do not request quotes or contact anyone. | Recorded. No reviewer engaged. Items that need professional sign-off remain launch blockers (section 4). |
| O2 | Confirmed on 28 December 2026: legal entity **Fitness Boise LLC**, DBA **Wiastro**, address 9169 W St State St, Garden City, ID 83714, United States, contact support@wiastro.com. Use "Fitness Boise LLC d/b/a Wiastro" consistently in proposed policy wording. | Recorded. Proposed policy edits are prepared for review in `gate6-operator-name-policy-review.md` and `gate6-operator-name-policy.patch`; not published. |

## 1b. Owner-adopted defaults for O3–O15 (28 December 2026)

These defaults are recorded as the owner's working choice. They are **not** implemented and **not** professionally reviewed.

| ID | Adopted default | Standing |
|---|---|---|
| O3 | Keep self-attested 18+ confirmation with clear disclosure. No age-assurance provider. | Default. Legal adequacy unresolved without review. |
| O4 | Non-exclusive user-content licence for all users, plus separate opt-in marketing consent. | Default. Needs later wording edit; legal validity unresolved. |
| O5 | Publish only retention periods the app enforces. Remove the 90-day off-site backup promise until backup is active. Cleanup automation later. | Default. Policy edit needed before launch. Do not change backup settings now. |
| O6 | Email refund workflow: acknowledge within 2 business days, refund original payment method, first purchase only, keep statutory rights. | Default. Document before Gate 8 live payments. |
| O7 | Keep US$7.99/month and US$59/year as planned USD labels. Remove or qualify "free forever" before launch. Tax advice before Gate 8. | Default. Wording fix before launch; tax and Stripe setup later. |
| O8 | Remove optional date of birth and the five self-check answers. Confirm gender, education and source are not collected. | Default. Privacy edit needed before launch. |
| O9 | Use practice-version naming for Trail Making, Digit Span and Digit Symbol. Remove the "Most adults..." norm. Use "practice result" wording. | Default. Content edit needed before launch; reviewer sign-off unavailable. |
| O10 | Cite reliable sources for retained claims, soften uncertain claims, remove medical or preventive advice. | Default. Content edit needed before launch; reviewer sign-off unavailable. |
| O11 | Revise single-cue "most likely" items and the Social Cues exercise using the internal audit recommendations. No external review. | Default. Content edit needed before launch; reviewer sign-off unavailable. |
| O12 | Say "126 exercises across 16 game types" and keep counts consistent. | Default. Wording edit later. |
| O13 | Use US spelling and USD for the US/Canada audience. Defer teacher/assessment editor review. | Default. Text edit later; no external review budget. |
| O14 | Keep the WCAG 2.2 AA "where reasonably practicable" target and known-limitations wording. Finish manual testing in a later gate. | Default. Manual testing later. |
| O15 | Apply defaults in one later policy/content batch after owner go-ahead. Fix critical factual mismatches sooner. | Recorded. Nothing implemented in Gate 6. |

## 1c. Next Gate 6 step — consolidated plan and owner decision (30 December 2026)

The consolidated plan for O3–O15 is in `gate6-defaults-implementation-plan.md`. It is a proposal only. It is not implemented and not professionally approved.

**Patch review result (O2):** The operator-name patch is accurate and complete for the name change. All 20 former operator references in `src/LegalPages.jsx` are covered and the patch applies cleanly. Gaps to close at apply time are listed in `gate6-operator-name-policy-review.md` section 2a. The patch changes names only. It does not change Terms 1.7 ownership, retention or other terms.

**Priority order in the plan:**

1. **Factual corrections (Batch 1):** operator-name patch; remove the 90-day backup promise; align retention wording with enforced controls; remove or qualify "$0 forever"; use "126 exercises across 16 game types".
2. **Privacy gaps (Batch 2):** remove optional date of birth and the five self-check answers; confirm gender, education and source are not collected; update Privacy 2.2.
3. **Misleading assessment language (Batch 3):** practice-version naming for Trail Making, Digit Span and Digit Symbol; remove the "Most adults..." norm; use practice-result wording.
4. **Unsupported claims and health advice (Batch 4):** add sources, soften uncertain claims, remove medical or preventive advice; use US spelling and USD.
5. **Social and emotion content (Batch 5):** revise single-cue "most likely" items and the Social Cues exercise using the internal audit recommendation. No external review.
6. **Policy terms, billing workflow and accessibility (Batch 6):** non-exclusive user-content licence plus separate opt-in marketing consent; email refund workflow; keep USD price labels; keep 18+ self-attestation; keep WCAG target and known-limitations wording.

**Internal review vs professional approval:** All findings and checks in these documents are internal build-team work. No lawyer, psychologist, educator or clinician has reviewed anything. No item is legally cleared or professionally approved. The approval tracking table in `reviewer-pack.md` stays empty.

**Risks that corrections alone cannot remove:** legal validity and enforceability of the policies and terms; user-content ownership and consent wording; independent psychology/education validity of assessments, claims and social/emotion content; whether self-attested 18+ is adequate; tax and payment disclosures before Gate 8; backup and cleanup controls (Gate 4, paused); manual accessibility testing; policy versioning and re-acceptance.

**Next decision requiring owner approval (D1):**

- **Option A (recommended):** Approve Batch 1 and Batch 2 for a later approved change, and accept the residual launch risk from no professional review in writing. Then approve later batches one at a time.
- **Option B:** Approve the batches but do not accept residual risk. Legal and psychology/education items then stay open launch blockers until a later funded review.
- **Option C:** Change the reviewer budget and fund a review before launch. This reverses O1.

## 1d. D1 owner answer and Batch 1–2 record (30 December 2026)

| Item | Record |
|---|---|
| D1 answer | **Option B.** Owner approved Batch 1 and Batch 2. Owner did not accept residual launch risk. Reviewer budget stays $0; no professional reviewer will be engaged. |
| Batch 1 | Applied in source: operator-name patch, policy date `December 30, 2026`, stored policy version `2026-12-30`, 90-day backup promise removed, retention wording aligned with enforced controls, "$0 forever" qualified, "126 exercises across 16 game types" wording. |
| Batch 2 | Applied in source: optional date of birth and the five self-check answers removed; setup is now 3 steps; `birthdate`, `assessmentScore`, `gender`, `education` and `source` are no longer saved by setup; Privacy 2.2 updated with time zone and in-app check and practice results. |
| Re-acceptance | Stored Terms and Privacy versions move to `2026-12-30`. Existing users would be asked to accept again after deploy. Production had 0 accounts at the last check. |
| Checks | `npm test` passed and `npm run build` passed. Grep checks passed. These are internal engineering checks only. |
| Not done | No deploy. No change to production, payments or backups. `BACKUP_ENABLED` stays `false` and `paymentsMode` stays `off`. Batches 3–6 are not started. |
| Launch blockers | Legal validity and psychology/education sign-off remain open launch blockers because Option B did not accept residual risk. |

---

## 2. O1 plan — obtain fixed-fee quotes

Status: **Closed on 28 December 2026. The owner set the reviewer budget to $0 and declined to request quotes. Do not use this plan or contact anyone.** Kept for reference only.

### 2.1 Goal

Get two written fixed-fee quotes with the same clear scope, so the owner can compare price against the same work. Keep the first review narrow and focused on launch risk. Use a second phase only if the findings justify it.

### 2.2 Who to ask

**US/Canada technology and privacy lawyer**

- Ask 3 to 5 candidates. Find them through a state bar or provincial law society referral service, a technology/privacy law practice group, or a known consumer-app practice. Prefer a lawyer licensed in Idaho or another US state, and a Canadian lawyer only if Canada-specific consumer and privacy advice is needed.
- Check: active licence, experience with consumer web apps or subscription services, privacy policy review, and US/Canada consumer protection. Ask for a short written quote.

**Psychology/education reviewer**

- Ask 2 to 3 candidates. Find them through a university psychology or education department, a professional body directory, or a practice with cognitive assessment and instructional design experience. Prefer a licensed psychologist with psychometrics/assessment training, or an education specialist with assessment and reading-level experience. Use two people only if one cannot cover both areas.
- Check: relevant qualifications and licence, experience with cognitive-training claims or educational content, and willingness to give a scoped written review. Confirm the reviewer is independent of the product.

### 2.3 Information to send with the quote request

Send the link to `docs/phase11-evidence/reviewer-pack.md`, the draft outreach message in `gate6-reviewer-outreach.md`, and these facts: adult (18+) US/Canada audience, pre-launch, payments off, off-site backup paused, production has 0 users. State clearly that no approval is sought yet; this is a quote request.

### 2.4 Recommended initial scope — lawyer

**Phase 1 fixed-fee scope (recommended first purchase)**

1. Desk review of the existing public policy pages: Terms of Service, Privacy Policy, Medical & Cognitive Disclaimer, Subscription & Billing Policy, Cookie Policy, Children's Privacy Policy, Account Deletion Policy, Accessibility Statement and Contact page.
2. Review of the highest-risk issues flagged in the pack:
   - user-content ownership, licence and marketing-use consent (O4);
   - assessment, test-naming and health-claim wording, and the disclaimer limit (O9, O10);
   - retention periods and the mismatch with the paused backup statement (O5);
   - refund and auto-renewal disclosures (O6, O7);
   - age assurance and self-attestation (O3);
   - accessibility statement wording (O14).
3. Deliverable: a written memo with prioritized findings, risk level, and suggested wording changes. Redlines are welcome but not required in Phase 1.

**Out of scope for the initial quote (ask for a separate price)**

- Full rewrite or drafting of all policies.
- Entity formation, tax advice, trademark or patent work.
- Vendor contracts, age-assurance procurement, payment-provider contracts.
- Marketing, social-media or EU/UK/other-market review.
- Ongoing monitoring or legal representation.

**Cost control rule:** Ask for a fixed fee with a stated deliverable and a set number of revision rounds. Ask the lawyer to price Phase 2 (policy redraft after findings) as a separate optional line.

### 2.5 Recommended initial scope — psychology/education reviewer

**Phase 1 fixed-fee scope (recommended first purchase)**

1. Test and assessment naming: Trail Making A/B, Digit Span Forward/Backward, Digit Symbol Coding, plus "cognitive assessments", "strengths and weaknesses" and "brain profile" labels. Review the "Most adults..." norm statement.
2. Scientific and health claims: review the flagged claim list in the pack (Brain Notes, key article and course claims), not every article line by line. Check citations, wording and limits.
3. Social/emotion content: review a sample of the feeling/response items and the Social Cues exercise first. Ask for a fixed price for full review of all 100 items as a separate line.
4. Difficulty and reading level: review a sample of high-tier items for clarity, ambiguity and US/Canada reading level. Ask for a separate price for full tier calibration.

**Out of scope for the initial quote (ask for a separate price)**

- Review of all 126 exercises or all 24 articles and 15 lessons.
- Line editing of the whole content bank.
- Clinical validation, norming, or any claim of diagnostic accuracy.
- Counseling or therapy advice.

**Deliverable:** written memo with findings by severity, suggested wording, and a clear list of items the reviewer did not cover.

### 2.6 Quote request checklist

Ask each candidate for all of these in writing:

- Fixed fee and currency, including taxes.
- Exact scope: what is included and what is excluded.
- Deliverable format: memo, redlines, or call.
- Number of revision rounds included.
- Turnaround time and start date.
- Fee for Phase 2 or optional add-on items.
- Whether the reviewer will state in writing what they reviewed and what they did not cover.
- Confirmation that the review is independent advice, not an approval or certification.

### 2.7 Comparison and next step

Record quotes in a small table in the approval-tracking section of the pack. Pick the lowest combined cost that covers the Phase 1 scope with a qualified, independent reviewer. Do not commit to fees or book work until the owner approves. Do not claim any approval from a quote or an engagement.

---

## 3. Remaining owner input and sequencing

All owner decisions O1–O15 now have an answer or an adopted default. O2 is closed: the owner confirmed **Fitness Boise LLC d/b/a Wiastro**, 9169 W St State St, Garden City, ID 83714, United States, support@wiastro.com.

Sequencing (O15, revised): no reviewer findings will arrive. Apply the adopted defaults in one later policy/content batch after owner go-ahead. The operator-name corrections are prepared for review in `gate6-operator-name-policy-review.md` and `gate6-operator-name-policy.patch`. Fix critical factual mismatches sooner, such as the backup promise and the user-content licence wording. Do not implement anything in Gate 6.

## 4. Genuine launch blockers that cannot be resolved without professional review

With a $0 reviewer budget, these items cannot get a professional sign-off. Industry-standard defaults can lower the risk, but they do not replace legal or psychology/education review. The owner must either accept this residual risk in writing or fund a later review before launch.

| ID | Item | Why a default is not enough | Blocking? |
|---|---|---|---|
| Legal | Final legal validity of the public policies and contract terms: Terms (including the user-content licence), Privacy, Disclaimer, Billing/Refunds and US/Canada consumer-law disclosures. | Only a licensed lawyer can give legal advice and confirm enforceability and compliance. The operator identity is confirmed, but no lawyer has reviewed the wording. | Yes, until the owner accepts residual risk or funds review. |
| O4 | User-content ownership assignment and marketing consent in Terms 1.7 and Privacy. | The default (non-exclusive licence plus separate opt-in consent) is fairer, but enforceability and consent wording are legal questions. | Yes, as part of the legal item. |
| O9, O10 | Test naming, norm statement and scientific/health claims. | Defaults can remove the unsourced norm and soften claims. Only a qualified reviewer can confirm the remaining wording is not misleading. | Yes, as part of the content item. |
| O11 | Social/emotion items and the Social Cues exercise. | Single-cue items can mislead across cultures and neurotypes. Defaults can revise flagged items, but qualified review is needed to confirm. | Yes, as part of the content item. |
| Content | Independent psychology/education sign-off on assessments, claims and social/emotion content. | No qualified reviewer will see the material. Defaults reduce risk but do not validate it. | Yes, until the owner accepts residual risk or funds review. |

Items that do **not** need professional review to fix before launch, using the adopted defaults:

- Remove or qualify "free forever" (O7).
- Remove the optional date of birth and the five self-check answers, or disclose them clearly (O8).
- Remove the 90-day off-site backup promise until backup is active (O5). Do not change backup configuration now.
- Align retention wording with actual controls (O5).
- Draft a simple refund support workflow for the published 30-day promise (O6).
- Keep the 18+ self-attested flow with clear disclosure (O3).
- Keep the accessibility target and known-limitations wording; finish manual testing later (O14).
- Use "126 exercises across 16 game types" (O12).
- Use US spelling and USD for the US/Canada audience (O13).
- Keep US$7.99/month and US$59/year as planned USD labels until live payments; get accountant advice before Gate 8 (O7).
- Move to a non-exclusive user-content licence with separate opt-in marketing consent (O4), subject to the legal risk above.

Tax and Stripe live-price setup before Gate 8 need accountant advice, not a lawyer or psychology reviewer. They are not a launch blocker while payments are off.

---

## 5. Open limits

- Operator-name policy corrections and Batches 1–2 are applied in source only. They are not deployed or published.
- Batches 3–6 are not implemented.
- No reviewer has been contacted, engaged or paid. The reviewer budget is $0.
- No quote has been requested.
- No production, payment or backup change was made. No deploy was run.
- `BACKUP_ENABLED` remains `false` and `paymentsMode` remains `off`.
- No professional approval exists for any item. Internal checks and the patch review are not lawyer or psychology/education review.
- Residual launch risk is not accepted. Legal and psychology/education items stay open launch blockers.
- Next decision: owner approval for Batch 3 and Batch 4 (D2). Public launch remains a separate decision.

**End of Gate 6 owner-decision review.**
