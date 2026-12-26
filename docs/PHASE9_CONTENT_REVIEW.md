# Phase 9 final content quality review

Date: 25 December 2026. Scope: all 126 exercises and all 502 bank items, plus the 16 exercise instructions and sampled generated questions. This is an **automated audit plus an editorial spot review by the build team**. It is **not** a professional psychology, counselling, education or clinical review. No readiness percentage is assigned.

## Summary

| Check | Result |
|---|---:|
| Vocabulary / analogy / logic / social / reading items | 100 / 100 / 100 / 100 / 102 = **502** |
| Exercises / engines / cognitive skills | **126 / 16 / 12** |
| Duplicate bank IDs, prompts, passages or titles | **0** |
| Items with invalid answer, wrong option count or duplicate options | **0** |
| Explanations under 45 characters, missing, placeholder or HTML text | **0 / 0 / 0** |
| Generated questions checked and passed | **9,160 / 9,160** |
| Exercise instruction, card, how-to and scoring metadata mismatches | **0** |
| Old misleading exercise names still present | **0** |
| Unsupported medical or cognitive claims found | **0** |
| Bank claim-word hits left for editorial review | **0** (48 hits classified as logic, vocabulary, analogy, social or narrative wording) |
| Remaining hard errors from audit script | **0** |

The audit script is `scripts/phase9-content-audit.mjs`. It writes the full machine-readable result to `e2e-artifacts/phase9-content-audit.json` (build artifact, ignored by Git). It exits non-zero on a hard error. Existing web tests: **193 passed (18 files)** after the content fixes.

## Method

1. **Bank structure and answers.** For every item, the audit checks four distinct non-empty options, a valid answer index (reading) or an answer not repeated in the wrong options (vocab, analogy, logic, social), no duplicate ID or prompt, no duplicate passage or title (reading), explanation length and no draft/placeholder/HTML markers. Analogy prompts are compared on the full A/B/C pair, not on the first word.
2. **Near duplicates and repeated distractor sets.** Prompt-only token similarity (instruction boilerplate removed) flags near duplicates at 0.80 or higher. Identical option sets across different prompts are listed for review. Both checks returned no material duplicate content.
3. **Reading grounding.** Every reading answer was checked against its passage and explanation; all 102 are grounded. Passage lengths are 270–586 characters (average 371). Stored answer positions are uneven (0: 92, 1: 9, 2: 1, 3: 0), but the runtime shuffles options for every attempt, so players never see a fixed position.
4. **Claims scan.** Every bank text was scanned for medical, cognitive and absolute wording (`cure`, `treat`, `prevent`, `diagnose`, `dementia`, `Alzheimer`, `IQ`, `brain age`, `proven`, `guarantee`, `boost`, `always`, `never`). All 48 hits were read in context and classified: 13 formal-logic statements, 3 vocabulary meanings, 3 analogy relationships, 9 social-scenario or distractor lines, and 20 reading-story lines. None is a health or training claim. `src/data.js` was also scanned: 0 strong or unsupported claim patterns and 15 watchlist lines (brain facts, myth-busting cards and research articles). Those lines use caveats such as "the honest promise is sharper specific skills, not a higher IQ" and "no single habit guarantees how memory changes". Several labels cite "research" generally without a specific citation; see residual risks.
5. **Exercises, engines and instructions (SSR audit of the real code).** The script loads `src/games.jsx` and `src/data.js` through the existing Vite dependency and runs the real library audit and instruction helpers. It checks engine-group mapping, display names, descriptions and every instruction/card/how-to/scoring set.
6. **Generated questions.** Using the real generators, the script checks 2,560 mental-math questions across all 8 slugs, 3,400 sequence-logic questions across all 17 slugs, 2,240 word-analogy/vocab/logic/reading questions across all 14 slugs, and 960 social questions across all 6 slugs, at levels 1, 3, 5 and 10. Structure is always checked. Where a rule can be parsed, the answer is recomputed independently (arithmetic, estimation, percentages, probability, equations, ratios, present/absent counts, arithmetic/geometric/alternating/square/growing-gap/interleaved/Fibonacci/multiply-add sequences, letter and symbol sequences). Word and social rounds are checked against their source bank item and answer. **0 failures.**
7. **Editorial review.** The build team read the prompt, answer, options and explanation of all 502 items, followed the reading passages across all tiers, reviewed the 126 exercise names/descriptions and checked the generated template rules. Four clarity/correctness issues were fixed (below). The reading passages are short fictional stories with a stated inference; no real medical advice or factual claim outside the story is made.

## Coverage by bank

| Bank | Items | Tier 1–5 counts | Duplicate prompts | Weak explanations | Claim-word hits (classified) |
|---|---:|---|---:|---:|---:|
| Vocabulary (`src/vocabContent.js`) | 100 | 20 / 20 / 20 / 20 / 20 | 0 | 0 | 3 |
| Analogies (`src/analogyContent.js`) | 100 | 20 / 20 / 20 / 20 / 20 | 0 | 0 | 3 |
| Logic (`src/logicContent.js`) | 100 | 20 / 20 / 20 / 20 / 20 | 0 | 0 | 13 |
| Social (`src/socialContent.js`) | 100 | 20 / 20 / 20 / 20 / 20 | 0 | 0 | 9 |
| Reading (`src/readingContent.js`) | 102 | 18 / 23 / 24 / 20 / 17 | 0 | 0 | 20 |

- **Social bank balance:** 50 feeling/intention items and 50 response items, preserved after the fixes.
- **Tier coverage:** all five tiers have at least 15 items in every bank. Higher logic tiers are longer and use more conditional/universal wording (covered by existing `src/antiRepetition.test.js`).
- **Phase 7 duplicate-prompt note:** the Phase 7 script used the first analogy word (`item.a`) as the prompt, which reported 2 false duplicate prompts. The Phase 9 script uses the full analogy pair and reports **0** real duplicate prompts.
- **Shared distractors:** one unrelated logic pair (`logic-10` Fibonacci 13 and `logic-88` 48 − 35 = 13) shares the wrong options 11, 12 and 14. Prompts and answers differ; this is not a duplicate item.
- **Shared exercise descriptions (known templates):** 5 description pairs cover 10 exercises from the same engine: Memory Matrix / Pattern Recall, Object Tracking / Target Tracker, Memory Match / Name Recall, Go No-Go / Distraction Control, Visual Search / Focus Finder. These are real shared engines; their names do not promise a different task. They are reported as known repetition, not as separate content. More variety here is a post-launch improvement, not a launch blocker.

## Fixes made (IDs, slugs and levels preserved)

| Item | Problem found | Fix |
|---|---|---|
| `logic-25` | "All members who travel by train arrive by noon. Priya arrived at 1 pm." The conclusion "Priya did not travel by train" did not follow for a non-member. Existing test expects that answer. | Prompt now says "Priya is a member who arrived at 1 pm." Explanation now gives the contrapositive and says the facts do not show how she travelled. Answer and options unchanged. |
| `social-feeling-44` | The item asked "It is safest to:" (an action) but sits in the feeling/intention pool used by Emotion Recognition, Social Cues, Perspective Taking, Context Interpretation and Expression Recognition. | Rewritten as a feeling/intention question ("Their quietness most likely means…") with matching options and explanation. ID, kind and level unchanged. |
| `social-feeling-94` | The item asked "The most useful response is:" (a response) but sat in the feeling/intention pool. | Rewritten as a meaning question ("The opening most likely means…") with matching options and explanation. ID, kind and level unchanged. |
| `social-feeling-75` | The scenario says the friend was envious after your good news; the explanation said "after their own setback", which was not in the scenario. | Explanation now says "Short replies after you shared news they had also wanted can signal quiet envy or disappointment." |

No answer keys, item IDs, exercise slugs or exercise names were changed. The 50/50 social split and all tier counts remain unchanged. User progress and anti-repetition history are preserved.

## Exercise names and instructions (126 exercises, 16 engines, 12 skills)

- **Names and IDs:** 126 unique names and 126 unique slugs; every skill has 8–12 exercises (all 12 skills covered); every engine has 2–17 exercises and all 16 engines are used.
- **Phase 8 renames stay correct:** 9/9 renamed slugs show the expected display name; 0 old misleading names or descriptions remain. All engine groupings in `ENGINE_GROUPS` match `GAMES` (126/126).
- **Instructions and how-to-play:** `instructionFor`, `gameCardText`, `howFor` and `scoringFor` return real exercise-specific or engine-specific copy for all 126 exercises; 0 fall back to the short catalog description, 0 have fewer than 3 how-to steps or fewer than 2 scoring lines, and 0 have missing engine metadata. Included engines: sequence-logic, word-analogy, path-planner, rule-switch, memory-match, mental-math, spatial-rotation, memory-matrix, speed-match, emotion-recognition, go-no-go, sequence-recall, target-tracker, visual-search, n-back and stroop. Sample instruction text is stored in the audit JSON.
- **Instruction claims/drafts:** 0 draft markers and 0 strong medical/cognitive claims in instruction, card, how-to or scoring copy.
- **Duration mix:** 55 exercises listed at 2 minutes and 71 at 3 minutes; level progression is handled by the adaptive level system (1–10), not by separate difficulty versions of each exercise.

## Generated exercises and templates

| Generator | Items checked | Passed | What was checked |
|---|---:|---:|---|
| Mental math (8 slugs × 4 levels) | 2,560 | 2,560 | 4 unique options, answer index, explanation; independently recomputed sum/difference/product, estimate, fraction, percentage, linear equation, ratio and present/absent count |
| Sequence logic (17 slugs × 4 levels) | 3,400 | 3,400 | Bank items for the 8 logic-problem slugs use the logic bank; generated number/letter/symbol rounds independently checked for rule and next value |
| Word (14 slugs × 4 levels) | 2,240 | 2,240 | Round key exists in the correct bank (vocab, logic, analogy or reading); options include the exact source answer; explanation matches source |
| Social (6 slugs × 4 levels) | 960 | 960 | Correct 50-item feeling or response pool by slug; source answer and explanation match |

Total generated checks: **9,160**, failures **0**. This covers the sample size the script runs; it is not an exhaustive proof over every random combination.

## Reading passages

- 102 original passages, each 270–586 characters; unique IDs, titles, passages and questions; all five tiers covered.
- Every item asks for an explicit or inference answer that is supported by its passage and explanation. Story-level factual details were checked for internal consistency (for example, the fog delaying the ferry, the library card from thirty years earlier, the seed experiment's single-bean caveat, the clock repaired after habit had formed, the archive damaged by heat and condensation rather than fire).
- The 2 "prevent/treated" narrative uses (a dry sock helping a blister; a helper misreading a pause) are ordinary story language, not medical advice or treatment claims.
- No reading item is duplicated or near-duplicated.

## What still needs human or professional sign-off

- **Psychology / counselling review** of the 50 social feeling/intention items and 50 response items, including cultural assumptions about eye contact, quietness, gifts, authority and directness. These are general social-reasoning scenarios, not clinical assessments or diagnoses.
- **Teacher / assessment-editor review** of difficulty labels across vocab, logic, reading and math tiers, and of the adaptive level mapping.
- **Editorial / science review** of the brain facts, myth-busting cards and research articles in `src/data.js` and the Brain Notes. They are written in a careful, caveated style with no cure, diagnosis, IQ or guaranteed-outcome claim, but several cite "research" generally without a specific citation or date. Add citations or soften wording if the owner wants a fully referenced library.
- **Line-by-line human proofread** by a second editor for tone and regional English (US/Canada audience); this pass focused on correctness, clarity and consistency.
- **No professional validation is claimed.** No psychologist, counsellor, physician, teacher or certified assessor has reviewed this content. No clinical, diagnostic or brain-training efficacy claim should be made in marketing without independent evidence and review.

## Reproduce

```sh
node scripts/phase9-content-audit.mjs
npm run test:web -- --run
```

Expected: audit summary with 502 bank items, 126 exercises, 16 engines, 12 skills, 9,160 generated checks and 0 errors; 193 web tests passing.
