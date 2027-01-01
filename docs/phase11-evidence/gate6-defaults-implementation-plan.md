# WiAstro MindTrainer — Gate 6 defaults implementation plan (O3–O15)

Prepared: 30 December 2026  
Status: **Internal batches applied in source. Owner approved D1 Option B on 30 December 2026 (Batches 1–2), and directed completion of the remaining internal batches on 31 December 2026 (Batches 3–6). Professional legal and psychology/education review stays open. Nothing was deployed.**  
Companion documents: `gate6-owner-decision-review.md`, `gate6-operator-name-policy-review.md`, `gate6-operator-name-policy.patch`, `reviewer-pack.md`, `gate6-reviewer-outreach.md`.  
Scope limit: This plan is internal preparation. It is not legal advice and not a professional approval. No external reviewer has been engaged. No production, payment or backup setting was changed.

> **Internal review is not professional approval.** The checks in this plan are build-team engineering and editorial checks. They do not replace advice from a licensed lawyer or from a qualified psychology/education reviewer.

## 1. Owner constraints and review boundary

| Item | Status |
|---|---|
| Reviewer budget | **$0.** No paid legal or psychology/education reviewer will be engaged. |
| Contact with reviewers | None. Do not request quotes or contact anyone. |
| Legal operator | **Fitness Boise LLC d/b/a Wiastro.** |
| Professional approval | None exists and none may be claimed. |
| Production, payments, backups | Do not change. `BACKUP_ENABLED` stays `false`. `paymentsMode` stays `off`. |
| Publication | No deploy from Gate 6. Apply and deploy only in a later approved gate. |

## 1a. Implementation record — Batch 1 and Batch 2 (30 December 2026)

Owner decision: D1 **Option B**. Batch 1 and Batch 2 were approved. The reviewer budget stays $0. No professional reviewer will be engaged. Residual launch risk is **not** accepted. Legal and psychology/education items stay open launch blockers. Public launch approval is a separate decision.

This record covers source changes only. No production, payment, backup or deploy action was taken. No legal or professional approval is claimed.

| Batch | Applied changes | Files changed |
|---|---|---|
| Batch 1 | O2 operator-name patch applied (20 replacements to **Fitness Boise LLC d/b/a Wiastro**); policy date set to `December 30, 2026`; stored policy version raised to `2026-12-30` so existing users must re-accept after deploy (production had 0 accounts at the last check); tests and internal records updated. O5 90-day backup promise removed; retention wording now says periods are targets and only rate-limit and operational-event cleanup is automated. O7 "$0 forever" and "Stay free" qualified on the landing page; FAQ, hero trust line, pricing card and e2e checks updated. O12 public copy now says "126 exercises across 16 game types". | `src/LegalPages.jsx`, `src/legal.test.js`, `src/LandingPage.jsx`, `src/pages.jsx`, `e2e/landing.spec.js`, `worker/src/phase9.js`, `worker/test/phase9.test.js`, `LEGAL_REVIEW.md`, `docs/PHASE9_POLICY_COMPLIANCE.md` |
| Batch 2 | O8 optional date of birth and the five self-check answers removed. Setup is now 3 steps: name and time zone, goals and minutes, starting level. `birthdate`, `assessmentScore`, `gender`, `education` and `source` are no longer saved by setup. Privacy 2.2 adds time zone and describes in-app check and practice results. Test seeds and setup walkers no longer fill date of birth or the self-check. | `src/extraPages.jsx`, `src/LegalPages.jsx`, `e2e/helpers.js`, `e2e/phase9.spec.js`, `scripts/phase7-sr-acceptance.mjs`, `scripts/phase9-smoke.mjs`, `scripts/phase9-production-acceptance.mjs` |
| Both | Checks: `npm test` passed (API and web) and `npm run build` passed. Grep check found no remaining former operator wording, "$0 forever", 90-day backup promise or removed onboarding fields in the changed source. Internal engineering checks only. | Not deployed. |

## 1b. Implementation record — Batch 3 to Batch 6 (31 December 2026)

Owner direction on 31 December 2026 was to finish the remaining internal implementation batches without expanding scope or adding cost. The reviewer budget stays $0. No professional reviewer was engaged. Legal and psychology/education sign-off stays open. No production, payment, backup or deploy action was taken.

| Batch | Applied changes | Files changed |
|---|---|---|
| Batch 3 | O9 practice naming: Trail Making, Digit Span and Digit Symbol pages, nav and report labels now say "in-app practice" / "practice report", with a note that they are not standardized or clinical tests. Removed the unsourced "Most adults hold around seven forwards and five or six backwards" sentence. Landing page, Assessment page and profile navigation now use "in-app practice check", "practice result" and "practice profile". | `src/extraPages.jsx`, `src/LandingPage.jsx`, `src/AssessmentPage.jsx`, `src/pages.jsx` |
| Batch 4 | O10 edited the watchlist claims in `src/data.js`: Brain Notes now labelled general summary/not medical advice; softened or removed claims about stress, sleep, exercise, aging, reading recall, names and habit transfer; "Brain health" and "Staying sharp after sixty" articles reframed as general education with limits and no prevention advice. O13 US spelling fixes applied across `data.js`, reading banks, vocab, logic, social and profile UI. | `src/data.js`, `src/readingExtraA.js`, `src/readingExtraB.js`, `src/readingMore.js`, `src/vocabContent.js`, `src/logicContent.js`, `src/socialContent.js`, `src/landingData.js`, `src/personalization.js`, `src/LandingPage.jsx`, `src/extraPages.jsx` |
| Batch 5 | O11 hedged social feeling items that use "likely": each explanation now says the reading is likely, not certain, and other explanations are possible. No psychologist or counsellor reviewed the items. Item IDs, kinds, tiers and answer keys are unchanged. | `src/socialContent.js` |
| Batch 6 | O4 Terms 1.7 and Privacy 2.6 now give a non-exclusive licence for all members and separate opt-in marketing consent; the free-member ownership assignment was removed. O6 email refund workflow recorded in `docs/phase11-evidence/refund-support-workflow.md`. Policy date and stored acceptance version moved to December 31, 2026 / `2026-12-31`. US spelling fixes in policies and data. | `src/LegalPages.jsx`, `src/legal.test.js`, `worker/src/phase9.js`, `worker/test/phase9.test.js`, `docs/phase11-evidence/refund-support-workflow.md`, `src/data.js`, `src/landingData.js` |
| Checks | `npm run test:api` passed (92 tests, 4 files) after one timeout rerun. `npm run test:web` passed (193 tests, 18 files). `npm run build` passed. Content audit passed (0 errors, 0 warnings; 9,160 generated checks). Greps found no "Most adults", "Cognitive assessments", "brain profile", "genuinely help", "forgotten within a day", "Give them one", "peaks in the twenties", "this habit transfers", "unusually consistent" or "pick sleep timing" in `src`. Internal engineering checks only. | Not deployed. |

Known limits of this pass: the social hedges are a general wording fix, not a line-by-line rewrite of all 100 items; some UK spellings remain in internal identifiers and game-engine strings that were not renamed to avoid breaking keys; `CATALOGUE` remains an analogy answer word. Legal and psychology/education review remains an open launch blocker.

## 2. Operator-name patch review (O2)

Reviewed on 30 December 2026 against `src/LegalPages.jsx` at commit `652f87e`.

### 2.1 Accuracy result

| Check | Result |
|---|---|
| Former operator references in `src/LegalPages.jsx` | 20 (lines 11, 52, 57, 119, 185, 206, 212, 288, 360, 374, 403, 525, 526, 728, 827, 906, 946, 1032, 1043, 1136). All 20 are in the patch. |
| New wording | All 20 replacements use **Fitness Boise LLC d/b/a Wiastro**. No other operator wording is proposed. |
| Patch applies cleanly | Yes. `git apply --check` passes with 20 insertions and 20 deletions in one file. |
| Product names unchanged | Yes. "WiAstro Mind Trainer" and "WiAstro" stay as product and service names. `https://wiastro.com/` is unchanged. |
| Address and email unchanged | Yes. 9169 W State St, Garden City, ID 83714, United States, and support@wiastro.com. |
| Other code or worker files | No former operator reference was found outside `src/LegalPages.jsx`, tests and documentation. |
| Existing legal test | Passes with the patch because `src/legal.test.js` line 63 checks for `Fitness Boise`. |

### 2.2 Completeness gaps to close when the patch is applied

The patch is a name-only change. It does not change meaning, and it does not close these items:

1. **Policy date:** `UPDATED` at `src/LegalPages.jsx` line 8 stays `December 26, 2026`. Set it to the publication date when the patch is applied.
2. **Policy version and re-acceptance:** The pages state a policy version and date. Decide whether users must re-accept the Terms and Privacy Policy after the name change. The owner or a later approved change must record this decision.
3. **Legal test:** Change `src/legal.test.js` line 63 from `Fitness Boise` to `Fitness Boise LLC d/b/a Wiastro`.
4. **Internal records:** Update `LEGAL_REVIEW.md` lines 7 and 63, and add a note to `docs/PHASE9_POLICY_COMPLIANCE.md` line 84.
5. **Historical records:** Leave `docs/PHASE8_FINAL_RELEASE_REPORT.md`, `DEPLOY.md` and earlier evidence unchanged.
6. **Substantive terms:** Terms 1.7 (free-member ownership assignment), Privacy 2.6, retention wording and other defaults are **not** in this patch. They are handled in sections 3 and 4 below.

### 2.3 Finding

The patch is accurate and complete for the O2 name change. Apply it only after owner approval and as part of the first implementation batch.

## 3. Implementation batches, in priority order

Each batch is a separate later change. Do not start a batch without owner approval. Keep payments off and backups paused in every batch.

### Batch 1 — Factual corrections (highest priority)

These statements do not match current facts or controls. Fix them first.

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O2 | Apply `gate6-operator-name-policy.patch`. | `src/LegalPages.jsx` (20 lines), then `src/legal.test.js` line 63, `LEGAL_REVIEW.md`, `docs/PHASE9_POLICY_COMPLIANCE.md`. | Close the gaps in section 2.2. Set the new date. |
| O5 | Remove the 90-day protected-backup promise until an off-site backup is active. | `src/LegalPages.jsx`: Privacy 2.9 line 576; Account Deletion 7.7 line 1019. Also check related backup wording at lines 606–607. | Current fact: D1 Time Travel is 7 days and off-site backup is paused. Do not change backup settings. State only what exists or say backup copies are limited and time-bound without a number. |
| O5 | Make retention wording match enforced controls. | `src/LegalPages.jsx` Privacy 2.9 lines 571–582 and Account Deletion 7.x. | Active: daily cleanup of expired rate limits and operational events older than 90 days; account deletion is implemented (30-day target). Not active: automatic cleanup for moderation, reports, billing and Stripe events. Keep the 30-day, seven-year, 12-month and 24-month targets only as clearly labelled targets, or mark unenforced periods as owner decisions. Do not promise deletion that does not run. |
| O7 | Remove or qualify "$0 forever" while payments are off. | `src/LandingPage.jsx` lines 86, 871, 980; update matching checks at `e2e/landing.spec.js` lines 12 and 149. | Use a plain fact such as "Free core training is available now. No credit card is required." Keep "planned price is $7.99/mo or $59/yr" wording. |
| O12 | Use "126 exercises across 16 game types". | `src/LandingPage.jsx` lines 26, 982; `src/AuthPages.jsx` line 21; `src/entitlements.js` line 24; `src/pages.jsx` line 632 as needed. | Keep 126, 16, 12 and 5 tier counts consistent. Do not imply 126 independent tests. |

Checks for Batch 1: run `npm run test:web` (or at minimum `legal.test.js`, `science.test.js`, `contentQuality.test.js`, `gameAudit.test.js`), `npm run build`, and grep the public pages for the old backup promise and "forever". Do not change production, payments or backups.

### Batch 2 — Privacy gaps

These items collect or promise more than the Privacy Policy explains or the product needs.

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O8 | Remove the optional date of birth field and the five self-check answers. | `src/extraPages.jsx`: `ASSESSMENT` lines 74–80; `ageFromBirthdate` lines 90–97; form state lines 106 and 112; age use at line 120; `assessmentScore` calculation and save at lines 126–139; UI at lines 164, 169 and 177. | Remove the inputs and stop saving `birthdate` and `assessmentScore`. Check `src/store.jsx`, `src/merge.js` and any readers of `assessmentScore` or `birthdate` before removing saved keys. Update test seeds that include `birthdate` (`e2e/helpers.js` line 104, `e2e/phase9.spec.js` line 40, `scripts/phase9-*.mjs`). |
| O8 | Confirm `gender`, `education` and `source` are not collected. | `src/extraPages.jsx` lines 82–84 and 136–138. | The setup review found no visible inputs for these keys. Remove the empty saved keys too. If any input exists in another step, disclose it in Privacy 2.2 or remove it. |
| O8 | Update Privacy 2.2 to match the final data fields. | `src/LegalPages.jsx` Privacy 2.2. | After removal, confirm the listed categories cover what is actually saved: name, time zone, goals, preferences, training data, technical data. Do not list fields that were removed. |
| O5 | Complete retention disclosure after controls are known. | `src/LegalPages.jsx` Privacy 2.9, Terms 1.10–1.11 and Account Deletion. | Add moderation actions, reports and billing retention only as owner-confirmed periods. Mark unenforced retention as later work, not as active. |

Checks for Batch 2: run the setup/onboarding tests and web tests that cover `extraPages.jsx`, plus `npm run build`. Confirm no route asks for date of birth or self-check answers. Confirm the Privacy Policy matches saved setup keys.

### Batch 3 — Misleading assessment language

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O9 | Use practice-version naming for Trail Making, Digit Span and Digit Symbol. | `src/extraPages.jsx` lines 899–901, 914, 993, 1167, 1248 and report labels at 1305–1309; `src/LandingPage.jsx` lines 688–690, 703; `src/LegalPages.jsx` where timeds tasks are named. | For example, "Trail Making practice (in-app version)" or add a clear label that these are in-app practice tasks, not standardized or clinical tests. Keep existing disclaimers. |
| O9 | Remove the unsourced "Most adults hold around seven forwards and five or six backwards" statement. | `src/extraPages.jsx` line 1167. | Replace with a statement about the user's own practice result. Do not add a norm without a reliable source. |
| O9 | Use "practice result" wording. | `src/extraPages.jsx` results and reports; `src/AssessmentPage.jsx`; `src/LandingPage.jsx` "Cognitive assessments" and "Actual performance, not a guess". | Prefer "in-app practice result", "practice profile" or "in-app performance". Qualify "strengths and weaknesses" and "brain profile" as in-app practice comparisons. |

Checks for Batch 3: run web tests that cover Landing, assessment and timed test pages; `npm run build`; grep for "Most adults", "cognitive assessments" and "brain profile" to confirm consistent wording. This is an editorial check only, not psychology approval.

### Batch 4 — Unsupported claims and health advice

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O10 | Review and revise the 15 watchlist lines and similar claims. | `src/data.js`: `BRAIN_NOTES`, `ARTICLES`, courses and lessons. Watchlist is recorded in `docs/PHASE9_CONTENT_REVIEW.md`. | Examples: generic source labels ("Stress and working memory research"), "genuinely help", "Most work reading is forgotten within a day", "Give them one and they stay", "Aerobic activity has the most consistent effect on cognition", "pick sleep timing. It improves nearly everything else on the list", processing speed "peaks in the twenties and declines steadily after", "this habit transfers", "the findings are unusually consistent". |
| O10 | Keep a claim, add a source, or remove it. | Same files. | Cite a specific reliable source for each retained scientific or health claim. Soften uncertain claims. Remove medical or preventive advice. Do not give advice about preventing dementia, memory loss or cognitive decline. |
| O10 | Review "brain health", "staying sharp after sixty" and "how thinking changes across the decades" articles. | `src/data.js`. | Reframe as general education with limits and sources, or remove unsupported statements. |
| O13 | Use US spelling and USD. | `src/data.js`, content bank files and UI copy with UK forms. | Found examples: colour, favourite, centre, practised, realise, organiser, and UK-style currency where present. Change to US spelling for the US/Canada audience. Do not change item IDs, slugs or answers. |

Checks for Batch 4: `src/science.test.js`, `src/contentQuality.test.js`, `npm run build`, and the claim-word scan (`scripts/phase9-content-audit.mjs` if available). Internal claim scans are engineering checks only.

### Batch 5 — Social and emotion content

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O11 | Revise single-cue "most likely" items using the internal audit recommendations. | `src/socialContent.js` (50 feeling and 50 response items, plus generated social items); `src/games.jsx` Social Cues copy. | Internal recommendation from `docs/PHASE6_CONTENT_REVIEW.md` lines 56–59: soften single-cue items, add "could also be..." reasoning, and use hedged language where context is limited. Keep item IDs, kinds, tiers and answer keys valid. |
| O11 | Record coverage and limits. | This folder. | Record which items were edited and that no psychologist or counsellor reviewed them. The "Social Cues" and "Social Cognition" labels stay, with clear practice framing. |

Checks for Batch 5: `src/contentQuality.test.js`, `src/science.test.js`, the social bank tests and `npm run build`.

### Batch 6 — Policy terms, billing workflow and accessibility

| ID | Change | Files and targets | Notes |
|---|---|---|---|
| O4 | Move to a non-exclusive licence for all users, plus separate opt-in marketing consent. | `src/LegalPages.jsx` Terms 1.7 (lines 201–215), Privacy 2.6 (lines 520–530). | Replace the free-member ownership assignment with a non-exclusive licence. Keep marketing use separate and opt-in. Check any in-app consent wording. Legal validity is unresolved without a lawyer. |
| O6 | Document the email refund workflow. | Internal runbook or support document, linked from `docs/phase11-evidence/`. | Acknowledge within 2 business days, refund to the original payment method, first purchase only, keep statutory rights. Do not change Stripe, prices or payment settings. Keep payments off. |
| O7 | Keep US$7.99/month and US$59/year as planned USD labels. | `src/LegalPages.jsx` Subscription Policy; `src/LandingPage.jsx`. | Get accountant advice before Gate 8. Do not enable live prices or taxes now. |
| O3 | Keep self-attested 18+ with clear disclosure. | `src/AuthPages.jsx`; Terms and Privacy. | Keep the wording that age is self-reported and not independently verified. No age-assurance vendor. |
| O14 | Keep WCAG 2.2 AA target and known-limitations wording. | `src/LegalPages.jsx` Accessibility Statement. | Finish manual testing in a later gate. Do not claim compliance before tests finish. |
| O13 | Use US spelling and USD in policies. | `src/LegalPages.jsx`. | Same language standard as Batch 4. |

Checks for Batch 6: `src/legal.test.js`, `src/entitlements.test.js`, `npm run build`. Confirm `paymentsMode` is still `off` and `BACKUP_ENABLED` is still `false`. Do not deploy.

## 4. Risks that corrections alone cannot remove

These items stay open after every batch above. A correction can lower risk. It cannot give the assurance that only a qualified professional or a completed control can give.

| Risk | Why corrections are not enough | Current status |
|---|---|---|
| Legal validity of the Terms, Privacy Policy, Disclaimer, Billing/Refunds and consumer disclosures | Only a licensed US/Canada lawyer can advise on enforceability and compliance. | **Accepted by owner in writing 31 Dec 2026** (Gate 6 closed without professional clearance). Evidence: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`. |
| Free-versus-Premium content ownership and marketing consent (O4) | The non-exclusive licence is simpler, but enforceability and consent wording are legal questions. | **Accepted by owner 31 Dec 2026** without legal review. |
| Independent psychology/education sign-off on assessments, claims and social/emotion content (O9–O11) | Softening claims and hedging items lowers risk. It does not confirm that the remaining wording is accurate, not misleading, or educationally sound. | **Accepted by owner in writing 31 Dec 2026** (Gate 6 closed without professional clearance). |
| Age assurance adequacy (O3) | Self-attestation with clear disclosure is the current posture. A lawyer must say whether it is enough for the US/Canada and children's-privacy rules. | **Accepted by owner 31 Dec 2026** as a residual risk; no lawyer review. |
| Tax and payment disclosures before live payments (O6, O7) | Corrections cannot replace accountant and tax advice. | **Not a launch blocker while payments are off.** Must close before Gate 8. |
| Backup and retention controls (O5) | Wording can be corrected now. Restoring a real off-site backup is done (Gate 4, 31 December 2026). Automatic cleanup for moderation, reports and billing still needs separate owner approval. | **Gate 4 complete 31 December 2026:** `BACKUP_ENABLED=true`, daily backup 08:00 UTC, evidence `docs/phase11-evidence/backup-restore-drill.md`. |
| Manual accessibility testing (O14) | Wording can stay honest. Screen-reader, Safari/Edge and physical-device tests are still needed. | **Later gate.** |
| Policy versioning and user re-acceptance (O2, O4, O5) | A name or term change needs a publication date and a decision on re-acceptance. | **Owner decision at apply time.** |
| Non-US/Canada markets, advertising, new AI features, age-assurance vendors | Out of scope for this pack. They need separate review. | **Not planned now.** |
| Internal review limits | Automated tests and editorial reads check structure, known words and consistency. They do not validate science, culture, law or clinical safety. | **Standing limit.** |

## 5. Recommended order and owner gates

1. **Now (Gate 6):** Keep this plan as a proposal only. No change to app, policies, production, payments or backups.
2. **Gate 6 next decision:** Owner approves or changes the batches in section 3 and gives a written answer on residual launch risk (section 4).
3. **Later approved change:** Apply Batch 1 and Batch 2 together. The operator-name patch and the critical factual/privacy fixes belong in the same change so public policy text, tests and internal records stay consistent.
4. **Later approved change:** Apply Batch 3, Batch 4 and Batch 5 as content corrections. Run the listed checks.
5. **Later approved change:** Apply Batch 6 terms and workflow edits, plus the policy date and version.
6. **Gate 8 and later gates:** Live payments need accountant/tax advice and an approved refund workflow. Backup activation needs Gate 4 approval. Manual accessibility testing needs its own gate.
7. **Deploy only in a later approved gate.**

Every batch must keep this record: files changed, tests run, results, and the note that no professional approval exists.

## 6. D1 owner answer and next decision (30 December 2026)

**D1 answer: Option B.** The owner approved Batch 1 and Batch 2 and did **not** accept residual launch risk. The reviewer budget stays $0. No professional reviewer will be engaged. Legal and psychology/education items stay open launch blockers.

Batch 1 and Batch 2 are applied in source as recorded in section 1a. They are not deployed.

**Next decision (D2):** Approve Batch 3 (misleading assessment language) and Batch 4 (unsupported claims and health advice), or one of them, for a later source change. Batches 5 and 6 follow. Public launch approval and any deploy remain a separate later decision. No professional approval is claimed or implied.

---

## 7. D2 owner risk acceptance (31 December 2026)

The owner accepted the documented residual risks in writing and closed Gate 6 without professional review or clearance. The reviewer budget remains $0. No lawyer or psychology/education reviewer reviewed the policies or content. This acceptance does not cover live payments, Gate 7 testing or Gate 8 public launch approval. Full record: `docs/phase11-evidence/gate6-owner-risk-acceptance.md`.

---

**End of implementation plan.** Prepared internally on 30 December 2026; D2 record added 31 December 2026. No live application, production, payment or backup setting was changed by Gate 6. No professional approval is claimed or implied.
