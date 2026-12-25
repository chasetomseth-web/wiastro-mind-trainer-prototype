# Phase 7 content quality review

Date: 25 December 2026. Scope: all 126 exercises and all 502 bank items (100 vocabulary, 100 analogies, 100 logic, 100 social, 102 reading). This pass is an automated scan plus targeted reading. It is **not** a complete human line edit or professional review. No readiness percentage is assigned.

## Automated audit (all items and all exercises)

Script: `scripts/phase7-content-audit.mjs`. Full machine output: `e2e-artifacts/phase7-content-audit.json` (regenerate with `node scripts/phase7-content-audit.mjs`).

| Bank | Items | Tier counts | Duplicate ids | Wrong option count / duplicates | Draft markers | "All/None of the above" | Explanation under 45 chars |
|---|---:|---|---:|---:|---:|---:|---:|
| Vocabulary | 100 | 20 per tier 1–5 | 0 | 0 | 0 | 0 | 17 |
| Analogies | 100 | 20 per tier 1–5 | 0 | 0 | 0 | 0 | 4 |
| Logic | 100 | 20 per tier 1–5 | 0 | 0 | 0 | 0 | 10 |
| Social | 100 | 20 per tier 1–5 | 0 | 0 | 0 | 0 | 0 |
| Reading | 102 | 18 / 23 / 24 / 20 / 17 | 0 | 0 | 0 | 0 | 0 |
| **Total** | **502** | — | **0** | **0** | **0** | **0** | **31** |

- Exercises: 126 in 16 engines. No draft markers or absolute medical/claim words in exercise descriptions. 9 exercise names need editorial decisions (below).
- Reading: the Phase 6 fix to `signals-clock` is present and passes content tests. No draft/self-correction text remains in the bank.
- Analogy "duplicate prompt" scan flagged `analogy-30`/`analogy-80` (same stem DROUGHT/FLOOD, different pairs and answers) and `analogy-44`/`analogy-95` (same word EPHEMERAL, different pairs). These are not duplicate questions; leave as variety or reword later.
- Claim-word scan hits (2 vocabulary, 13 logic, 7 social, 17 reading) were reviewed: they are ordinary uses of "always", "never", "prove" or "cure" in prompts and explanations. They are not treatment, IQ or diagnosis claims. The automated word list is a review prompt, not proof of a problem.

## Findings by priority

### Blocker for paid public launch: human editorial and professional sign-off

These items cannot be closed by automation. Approval is needed before paid public launch.

1. **Social and emotion bank (200 items plus social-response items):** many items present a single cue ("wide eyes and open smile", "third call") as the "most likely" feeling or best response. A counsellor or psychologist should review cultural assumptions and neurodiversity sensitivity. Two social-feeling items use the exact phrase "most likely feeling"; more use similar wording with other phrases.
2. **Reading and logic tier labels:** tiers are assigned by hand and are not measured difficulty. Some tier-5 reading items are direct retrieval; some low-tier logic items use the same conditional structure as high-tier ones. A teacher or assessment editor should calibrate or relabel.
3. **Exercise names that promise more than the engine delivers:** `face-recall`, `face-recognition`, `face-facts` (text/emoji cards, not photos), `memory-palace` (shared recall grid), `sound-sweeps` (no audio), `3d-shapes` and `cube-rotation` (2D rotation tasks), `synonym-search` and `antonym-challenge` (mixed analogy bank). Decide: rename, qualify, or add content.
4. **Editorial cognitive claims:** `real-life-notes`, `real-life-names`, `BRAIN_NOTES` and the `brain-basics-plasticity` lesson use strong wording without visible sources. A subject-matter expert should review before public launch. The brain-training disclaimer and `science.test.js` guard remain in place.

### Recommended pre-launch content improvements

- 17 vocabulary explanations are very short (for example `vocab-1`, `vocab-11`, `vocab-16`, `vocab-61`, `vocab-69`). They are not wrong, but give no example, contrast or memory hook. Expand the weakest tier 1–2 items.
- Four analogy and ten logic explanations are short one-line answers. Add a short "why" where it helps learning.
- British spelling and currency are used in places. Confirm that as an intentional editorial standard or normalise.
- Add a content lint step to CI that rejects draft markers and self-correction phrases (draft marker check now exists in the new audit script; it is not yet part of `npm test`).

## What was checked in this phase

- Ran existing content tests: `src/contentQuality.test.js`, `src/readingContent.test.js`, `src/gameAudit.test.js` (40 tests) as part of `npm run test:web`.
- Scanned every one of the 502 bank items with the new audit script.
- Checked every one of the 126 exercise registry rows (name, engine, description) for name/engine mismatches and claim words.
- Reviewed the exact items flagged by the scan and the Phase 6 findings.

## What was not done

- No complete line-by-line human reading of all 502 items in this phase; the Phase 6 sampling and this automated scan do not replace it.
- No external fact-check or sourced review of cognitive claims.
- No professional clinical, psychological, accessibility or legal review.
- No changes to bank content in Phase 7.

## Required approvals

- Psychology/counsellor sign-off for social and emotion content.
- Teacher/assessment editor sign-off for logic, math and reading difficulty and ambiguity.
- Product owner decision on renaming or expanding the flagged exercise names.
- Subject-matter review of editorial brain claims and their sources.
