# Phase 6 content quality review

Date: 25 December 2026. Scope: exercise library and question-bank content for all 126 exercises and 16 engines. This is a source and automated review plus targeted spot-sampling, **not** human editorial or professional verification. No readiness percentage is assigned.

## Scope and method

### What was checked automatically
- Ran `npm run test:web -- --run src/contentQuality.test.js src/readingContent.test.js src/gameAudit.test.js`: **3 files, 40 tests passed**.
- Registry checks cover 126 exercises, 16 engines, 58 behaviour families, unique slugs and names, instructions, scoring rules and session formats (`src/gameAudit.js`, `src/gameAudit.test.js`).
- Bank checks cover 100 items each in vocabulary, logic, analogies and social scenarios, and 102 reading items. They check unique ids/prompts/passages/titles, four unique options, one keyed answer, a minimum explanation length, tier coverage, a 60-day no-repeat simulation and corrected logic items (`src/contentQuality.test.js`).
- Reading checks cover the original 10 passages (`src/readingContent.test.js`).
- Scripted scans across all banks for draft/meta markers, "all/none of the above" options, short explanations, duplicate prompts/options, and tier distributions.

### What was checked by reading or spot-sampling
- Read compact prompt/answer/explanation summaries for all 100 vocabulary items, all 100 logic items, all 100 analogy items, all 100 social items and all 102 reading items.
- Read all 10 original reading passages and solutions in full; read passage text for a sample of later reading items and skimmed the rest for answer support.
- Reviewed engine-to-exercise metadata (`src/data.js`, `ENGINE_GROUPS`, `ROTATE_TASK_FOR`, `ANALOGY_PAIR_SLUGS`, `MATCH_POOL_FOR`, `GAME_AUDIT.md`, `docs/EXERCISE_QUALITY.md`).
- Spot-checked the 81 procedural exercises through the registry, generator tests and source descriptions. I did not play all 126 exercises in a browser.
- No independent subject-matter, clinical, legal or accessibility review was done.

### Inventory snapshot
- Question-based exercises: 45 (sequence logic, word analogy, mental math, emotion recognition). Procedural exercises: 81.
- Banks: vocabulary 100 (20 per tier), logic 100 (20 per tier), analogies 100 (20 per tier), social 100 (20 per tier), reading 102 (tiers 18/23/24/20/17 when `READING_BANK` adds the legacy original levels).
- Reading items 1–10 in `READING_ITEMS` have no `level` field until `contentBanks.js` adds `ORIGINAL_LEVELS`; tests use `READING_BANK`, so this is internal metadata only.

## Critical launch blockers

1. **FIXED 25 Dec 2026 during Phase 6: `signals-clock` (Reading Comprehension, `src/readingContent.js`) was incoherent and exposed draft text.** The item was rewritten (clock now runs fast, people subtract five minutes, and option B and the explanation match that habit). The original finding is kept below for audit history.
   - The passage says people "silently added five minutes" to a clock that ran five minutes slow. After repair, it says they were late because they "waited ... for the clock to show five minutes past the hour, as they always had". Those two behaviours point in opposite directions.
   - The keyed answer is "They still added five minutes to the correct time."
   - The explanation visibly self-corrects: "...left earlier than needed, wait—the text says they left when the clock said it was time; the intended inference is..." This is unfinished authoring text shown to learners, and the reasoning does not agree with the passage.
   - Action: rewrite the passage, keyed answer and explanation from scratch, or remove the item from the bank. Add a test that rejects draft markers and self-correction phrases in learner-visible text. **Done:** passage, option B and explanation rewritten; content tests still pass.

## Important pre-launch improvements

1. **Spatial Rotation descriptions in `src/data.js` promise tasks the engine does not run.**
   - `3d-shapes` says "Judge how a three-dimensional shape looks from another side", but `ROTATE_TASK_FOR` maps it to a flat 2D `rotation` task.
   - `cube-rotation` says "Track a cube as it turns and pick the matching face", but it maps to `odd` (pick the 2D option that is *not* a rotation of the reference).
   - `shape-assembly` says "See which pieces combine to make the target shape", but it maps to `odd`.
   - `visual-transformation` says "Apply turns and flips in order", but it maps to a single `mirror` task.
   - `gameCardText()` overrides the card copy in the library and game page, so players may see better copy there, but `data.js` remains inconsistent for any screen or export that uses `game.desc`. Align the descriptions, or rename the exercises. Also reconcile `GAME_AUDIT.md`, which still says Mirror Image asks for a rotation, with `ROTATE_TASK_FOR` where `mirror-image` is a mirror task.
2. **Exercise names overstate content variety for several engines.**
   - `synonym-search` and `antonym-challenge` use the full mixed analogy bank (`ANALOGY_PAIR_SLUGS`), not synonym-only or antonym-only items. Their descriptions admit this, but the names still mislead.
   - `sound-sweeps` has no audio and, per `docs/EXERCISE_QUALITY.md`, is a visual single-symbol pair task. Its `data.js` description ("Pick the odd one out of four symbols before the timer bars drop") also does not match the current `symbol-equality` engine.
   - `name-recall`, `face-recall`, `face-recognition` and `face-facts` use emoji/text cards or text facts, not photos or real faces.
   - `memory-palace`, `image-recall` and `map-memory` share the same recall grid with a larger starting size; many path-planner and rule-switch names share one template.
   - Action: rename or qualify the labels, or add the content the names imply. Keep the honest limits already listed in `docs/EXERCISE_QUALITY.md`.
3. **Difficulty tiers are not calibrated to reasoning demand.**
   - The logic bank repeats the same contrapositive/conditional pattern across tiers: for example `logic-2` (tier 1, rain/wet ground) is the same structure as `logic-25`/`logic-27`/`logic-52`/`logic-56`/`logic-95` (tiers 3–5) with different wording.
   - `logic-11` (bat-and-ball, a classic misleading-intuition problem) sits in tier 1 with direct deduction items.
   - Reading tiers come from manual labels, not measured difficulty; some tier-5 items are direct retrieval questions and some tier-1 items require inference.
   - Action: run a small human difficulty calibration or relabel tiers. Automated tier coverage tests ensure counts, not difficulty.
4. **Weak vocabulary explanations lower learning value.**
   - Many vocabulary explanations only restate the answer in 20–40 characters: `vocab-1` ("Brief means short..."), `vocab-11` ("Rapid means fast or quick."), `vocab-16` ("To assist is to help."), `vocab-61` ("To begin is to start."), `vocab-69` ("To depart is to leave a place.").
   - They are not factually wrong, but they give no example, contrast or memory hook. Expand the weakest ones, especially tiers 1–2.
5. **Social and emotion items present inferred feelings from limited cues as "most likely".**
   - Examples: `social-feeling-2` (wide eyes and open smile => "Surprise and joy"), `social-feeling-62` (checking phone during a story => "Distracted or uninterested"), `social-feeling-4` (third call => frustration).
   - Tier 5 items are better hedged (`social-feeling-91`, `social-feeling-95`: "may carry", "unclear without more context"). The earlier tiers still risk teaching single-cue mind-reading as fact.
   - Action: soften single-cue items, add "could also be..." reasoning, and have a reviewer check cultural and neurodiversity sensitivity, especially because the app labels this social cognition training.
6. **Some strong cognitive claims in editorial content lack visible sourcing or caveats.**
   - `src/data.js` `real-life-notes`: "Most work reading is forgotten within a day, unless you turn it into something you will use." It is a broad claim with no cited source.
   - `src/data.js` `real-life-names`: "Names fail because they are arbitrary labels with no hooks. Give them one and they stay." The second sentence overpromises.
   - `src/data.js` BRAIN_NOTES: "Switching costs are real: Moving between two tasks always leaves a small residue..." and "Batching similar work saves more time than trying to switch faster." Strong universal wording.
   - `brain-basics-plasticity` says change "follows effort and attention" and that a task you concentrate on "rewires more than" an automatic one. This is a plausible summary but should carry a source or a softer frame.
   - The exercise banks themselves do not claim diagnosis, IQ improvement, cures or medical benefit; disclaimer copy is present. The risk is in editorial/coach claims, not in the logic or arithmetic generators.

## Post-launch enhancements

1. Remove or consolidate the unused legacy `QUIZ_BANK` in `src/data.js` (logic, number, verbal, spatial, social). It duplicates prompts and answers now held in the Phase 5 banks, and nothing imports it. Duplicated banks drift over time.
2. Improve reading-item variety. Most of the 102 items follow the same short-passage + single four-option retrieval/inference format. Add contrast, vocabulary-in-context, author-purpose and multi-step inference items later.
3. Add more distinct generators or media for shared templates, especially path-planner, spatial-rotation, target-tracker, go/no-go, n-back and Stroop, where names currently share behaviour families.
4. Expand analogy and social banks with more tier-4/5 nuanced items so high levels do not recycle the same structures.
5. Add a content lint step to CI that rejects draft markers ("wait—", "TODO", "intended inference"), sentence fragments in explanations and placeholder wording. The current tests check length and uniqueness only.

## Items requiring human editorial or professional review

- `signals-clock` and the surrounding original reading set (rewrite and reading-comprehension accuracy check).
- All 100 social scenarios and 100 emotion items for cultural assumptions, neurodiversity sensitivity, and whether "best response" is truly best for different contexts. A psychologist or counsellor should review the social/emotion bank if the product trains "social cognition".
- The `brain-basics` and "Real life" editorial articles and BRAIN_NOTES for citations, strength of claim, and consistency with current cognitive-science evidence. A subject-matter expert should review before public launch.
- The 3D, audio, face and "memory palace" names and descriptions with product/editorial owners, to decide rename versus add content.
- The logic and reading tier assignments, and a sample of math/ratio/probability word problems, with a teacher or assessment editor. Automated tests cover arithmetic validity but not reading level or ambiguity.
- All content for UK English spelling/currency consistency and plain-language reading level. Several explanations use UK spelling and pounds sterling; that is consistent with the product locale, but should be an explicit editorial decision.

## Limits

- No item-by-item human fact check of all 102 reading passages or all 100 logic items beyond the sampling above.
- No browser playthrough of every procedural exercise in this review; engine validity relies on existing automated tests and prior audits.
- No external sources were checked for the cognitive claims in this review; they are flagged for expert review rather than judged true or false.
- No changes were made to source code or bank content in this review. Only this report was created.
