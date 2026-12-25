# Batch 2 — Content depth and anti-repetition

Status: implemented and tested checkpoint. The 100–300 items per applicable question-based exercise target is **not fully met**. Counts below are exact.

## 1. Audit of the 126 exercises and 16 engines

| Engine | Exercises | Content source before Batch 2 | Weakness found |
|---|---|---|---|
| word-analogy (vocabulary) | 5 | 15 shared `QUIZ_BANK.verbal` items, no levels | All 5 exercises shared 15 items. No explanations. Immediate repeats common. |
| word-analogy (analogies) | 6 | 24 `ANALOGIES` pairs, no levels | 24 items, no explanations, repeats within a few sessions. |
| word-analogy (reading) | 1 | 10 original passages from Phase 5 | Only 10 passages, no levels. |
| word-analogy (logic word) | 2 | shared 15 `QUIZ_BANK.logic` items | Same 15 items as sequence logic; no explanations or levels. |
| sequence-logic (logic bank) | 8 | shared 15 logic items | Same weakness as above. |
| sequence-logic (generated) | 9 | 6 sequence kinds, flat random difficulty | Same kinds at all levels; symbols/letter options sometimes gave only 3 unique choices. |
| mental-math | 12 | procedural generator, 7 question families | No explanations; option positions sometimes predictable; no anti-repeat. |
| emotion-recognition | 6 | 10 social items split 5/5 by hard-coded indices | Only 5 items per family; repeats every session. |
| memory-matrix, memory-match, sequence-recall, n-back, go/no-go, target-tracker, visual-search, speed-match, rule-switch, stroop, spatial-rotation, path-planner | 68 | Procedural round generators | Not question banks. Randomised each round; anti-repetition history was not added to these engines in this batch (see limits). |

## 2. Original content added (exact counts)

| Category | Before | After | Added (new original items) | Difficulty tiers | Notes |
|---|---:|---:|---:|---|---|
| Vocabulary (`src/vocabContent.js`) | 15 | 60 | 45 net (60-item bank, replaces the 15 legacy items; all have new/expanded explanations) | 12 per tier × 5 | Plausible wrong answers and explanation on all 60. |
| Verbal analogies (`src/analogyContent.js`) | 24 | 60 | 36 | 12 per tier × 5 | Relationship types: opposite, function, degree, part-whole, cause-effect, product, abstract. |
| Logic and deductive reasoning (`src/logicContent.js`) | 15 | 60 | 45 | 12 per tier × 5 | Used by 8 sequence-logic logic games and 2 word-logic games. |
| Reading comprehension (`src/readingMore.js` added to `READING_ITEMS`) | 10 | 37 | 27 new passages | 5–10 passages per tier | Every passage 40+ words, four options, explanation. |
| Social scenarios (`src/socialContent.js`) | 10 | 50 | 40 | 10 per tier × 5; 25 feeling + 25 response | Replaces hard-coded index split with explicit `kind`. |
| **Total bank items** | **74** | **267** | **193 net new** | All cover tiers 1–5 | 267 unique items with answer, three distractors, explanation. |

Procedural expansion (not counted as bank items):

- Pattern recognition generator: added 5 genuinely harder sequence families (consecutive squares, growing gaps, interleaved two sequences, Fibonacci-style, multiply-then-add). Levels 1–3 use the original 6 families; level 4+ adds squares, growing gaps and interleaved; level 7+ adds Fibonacci-style and multiply-then-add.
- Answer options: every generated sequence question now guarantees 4 unique options. Letters and symbols previously could produce 3.
- Math: explanations added to all 7 math question families (mental math, estimation, probability, percentages, equations, ratio, quantitative reasoning).
- Explanations are shown after answering in mental math, sequence logic, word analogy, reading comprehension, social scenarios and emotion recognition engines.

Target check: 100–300 items per applicable question-based exercise is **not met**. Banks hold 37–60 items per subject family, shared across exercises. The gap is documented in the checklist. No competitor content was copied; all items are original.

## 3. Anti-repetition

Module: `src/antiRepetition.js`.

- Keys: one key per bank item (`item.id`), stored newest first in `data.antiRepetition[bank]`.
- Recent window: last 30 keys per bank (`RECENT_LIMIT`). Selecting a question avoids any key in that window.
- Exhaustion: when every item in the current and neighbouring tiers was seen recently, `pickFresh` picks among the least recently seen items and never the single immediate last item when another exists.
- Difficulty widening: `pickFromBank` looks in the current tier (level 1–2 → tier 1, 3–4 → tier 2, …, 9–10 → tier 5). If that tier has no unseen item, it widens to the nearest tier, then to exhausted behaviour. This is why the second vocabulary session at level 3 moved from 12 tier-2 items to 12 tier-3 items (24 unique items across two sessions in the browser test).
- Option positions: shuffled for every question (`shuffle` / `shuffleWithRng`), including right after shuffling on every retry.
- Persistence: `noteRecentItem(bank, key)` in `src/store.jsx` saves `data.antiRepetition` with progress (debounced cloud save).
- Sync/merge: `mergeAntiRepetition` joins local, remote and base lists per bank, removes duplicates, caps at 40. Called from `mergeProgress`.
- Engines wired: mental math (12 exercises), sequence logic (17), word analogy (14 including reading and logic), emotion recognition (6). Passing `recent={data.antiRepetition}` and `onRecent={noteRecentItem}` from GamePage, workout sessions, FitTest and the 12-skill assessment.
- Assessment compatibility: assessment drills use the same engines and same recent history, so repeat exposure is reduced there too. No assessment scoring change.
- Personalization compatibility: no change to `skillProfile`, `recommendDifficulty`, or session rows. Anti-repetition history is a separate top-level field.
- Deliberate review: flashcards keep their spaced-repetition schedule (`cards`, SM-2 style) and are not touched by this system.

## 4. Tests

- `src/antiRepetition.test.js`: 14 tests — record/cap, fresh selection, exhausted bank, tier mapping, tier widening, sync merge, option building; bank validity for vocabulary, logic, analogy and social (≥40 items, unique ids and questions, ≥8 per tier, 4 unique options, explanation, answer present); reading bank (37 unique passages, all tiers); harder logic tiers; social 25/25 split.
- `src/gameAudit.test.js`: updated bank expectations plus 4 new tests — fresh 12 analogy items, no repeats for logic/reading/social, level 1 vs 10 items and generated explanation/4 options, exhausted bank still returns a valid question.
- `src/merge.test.js`: new test for anti-repetition merge, dedupe and cap.
- `e2e/antiRepeat.spec.js`: desktop browser test. Plays a full Vocabulary Builder session, checks the explanation appears, checks 12 unique keys in the cloud export, reloads, checks history is restored, plays a second session and checks 12 more unique keys (24 total). Passed locally.
- Focused browser run of changed engines (`mental-math`, `sequence-logic`, `word-analogy`, `emotion-recognition`): 4 passed.
- Web tests: 177 passed. API tests: 71 passed. Production build passes.
- Full Playwright suite: runs in GitHub Actions; the full two-check assessment browser test and all engine tests run there.

## 5. Limits and remaining work

- Bank sizes are 37–60 per subject family, below the requested 100–300 per applicable exercise. Add more items in a later batch to reach that target; the architecture and tests support any bank size.
- Procedural visual, memory, attention and spatial engines (68 exercises) are randomised each round but do not yet record per-round history in `data.antiRepetition`. They do not use fixed question banks.
- `QUIZ_BANK` in `src/data.js` is still used by other parts of the app (coach starters etc.) but no longer by the question engines. The old constants add dead weight; removal can be a later cleanup.
- No human editorial review has checked every new item beyond the automated validity tests and the author's review. A second reader should check levels 4–5 vocabulary, analogy and logic wording.
- Answer positions are shuffled but there is no analysis of position bias over time.
