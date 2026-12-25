# Batch 2 — Content depth and anti-repetition

Status: **complete as a content, anti-repetition and validation checkpoint**. All five question banks hold 100 or more original items. 114 of 126 exercises use shared anti-repetition history. The remaining 12 are fast continuous-trial attention tasks with no lasting layout or sequence to store.

## 1. Reconciled inventory — 126 exercises, 16 engines

The earlier audit had two counting errors:

- It counted **12 mental-math exercises**. There are **8**. That added 4 phantom question-based exercises.
- It left out all **13 path-planner exercises**. The 68 procedural count was 13 short.
- Net missing count = 13 − 4 = **9**. The correct split is **45 question-based + 81 procedural = 126**.

| Engine | Exercises | Category | Content source | Repetition behaviour |
|---|---:|---|---|---|
| mental-math | 8 | Question-based | 7 generated math families + explanations | History per item key (4 banks) |
| sequence-logic | 17 | Question-based | 8 use `LOGIC_BANK`; 9 use generated sequence families | History per bank / generated prompt |
| word-analogy | 14 | Question-based | 5 vocab, 6 analogy, 1 reading, 2 word-logic | History per bank |
| emotion-recognition | 6 | Question-based | `SOCIAL_BANK` (feeling and response families) | History per bank |
| sequence-recall | 5 | Procedural memory | `SequenceEngine` | Recent round keys (`proc:<slug>`) |
| memory-matrix | 7 | Procedural visual memory | `GridEngine` | Recent grid layout keys |
| n-back | 3 | Procedural working memory | `NBackEngine` | Recent stream keys |
| memory-match | 10 | Procedural memory | `MatchEngine` | Recent deck keys |
| visual-search | 5 | Procedural attention | `SearchEngine` | Recent pair + odd-position keys |
| rule-switch | 11 | Procedural attention | `SwitchEngine` | Recent rule-round keys |
| speed-match | 7 | Procedural attention | `SpeedMatchEngine` | Recent trial-pair keys |
| spatial-rotation | 8 | Procedural spatial | `RotateEngine` | Recent target keys |
| **path-planner** | **13** | **Procedural spatial / planning** | **`PathPlannerEngine` + `makePlannerRound` (maze, ice-slide, key-door, collect-all, ordered-stars)** | **Recent layout keys — this engine was absent from the earlier audit** |
| target-tracker | 5 | Continuous attention | `TrackEngine` | Fresh random motion each trial; no stored key (by design) |
| go-no-go | 5 | Continuous attention | `GoNoGoEngine` | Fresh random signals each trial; no stored key (by design) |
| stroop | 2 | Continuous attention | `StroopEngine` | Fresh random colour/word trials; no stored key (by design) |
| **Total** | **126** | **45 question + 81 procedural** | | **114 with history; 12 continuous-trial random-only** |

### Path-planner exercises (the 13 omitted before)

`route-optimizer`, `pirate-passage`, `tower-planner`, `resource-manager`, `move-minimizer`, `constraint-challenge`, `multi-step-mission`, `strategic-planner`, `spatial-navigation`, `priority-planner`, `working-strategy`, `goal-tracker`, `planning-under-pressure`.

They are procedural spatial-planning exercises, not question-bank exercises. Each round builds a fresh grid with walls, stars, a key or an ice-slide goal. The engine now stores a stable layout key per round and avoids layouts from the recent 30 keys plus the current session.

## 2. Original content — exact counts

| Bank | Source file | Before | Now | Tier counts (1 / 2 / 3 / 4 / 5) |
|---|---|---:|---:|---|
| Vocabulary (5 exercises) | `src/vocabContent.js` | 15 | **100** | 20 / 20 / 20 / 20 / 20 |
| Verbal analogies (6 exercises) | `src/analogyContent.js` | 24 | **100** | 20 / 20 / 20 / 20 / 20 |
| Logic and reasoning (10 exercises) | `src/logicContent.js` | 15 | **100** | 20 / 20 / 20 / 20 / 20 |
| Social scenarios (6 exercises) | `src/socialContent.js` | 10 | **100** | 20 / 20 / 20 / 20 / 20 (50 feeling, 50 response) |
| Reading comprehension (1 exercise) | `src/readingContent.js`, `readingMore.js`, `readingExtraA.js`, `readingExtraB.js` | 10 | **102** | 18 / 23 / 24 / 20 / 17 |
| **Total** | | **74** | **502** | Every tier has 17–24 items |

Each bank item has one clear answer, three plausible wrong answers (four unique options total), a difficulty tier and an explanation. All content is original. No competitor items were copied. Reading passages are over 40 words and 250 characters, and each has a unique title, question and explanation.

Procedural additions from the earlier checkpoint remain: 5 harder sequence families, four unique options for every generated sequence, and math explanations for all 7 families.

## 3. Logic soundness audit and fixes

All 60 earlier logic items were checked for valid inference. The following items were corrected or rewritten:

- **L1** — the original answer depended on a vague "may"; replaced with a sound two-step "all" chain.
- **L21** — replaced a trivial/odd lamp premise with a clean "all cups on the shelf" deduction.
- **L25** — answer changed to "Priya did not travel by train" and wording clarified (1 pm arrival is after noon).
- **L28** — now asks about the specific fictional book Ravi read; answer "It is not a biography".
- **L31** — the old answer was a tautology; now states that the team has cyclists and asks for the entailed result.
- **L35** — added Mina as a club poet so the correct answer follows directly.
- **L40** — "divisible by 2 and 3" wording made explicit.
- **L41** — "lost contract" wording clarified; no lost document is valid.
- **L42** — **answer changed from Eve to Gus**. With Hal and Fran at the ends, Eve sits beside Fran and Gus must sit in the middle.
- **L45** — replaced with a sound contrapositive chain about invoices.
- **L46** — removed the unsupported "four sides" option; now a clean contrapositive chain.
- **L48** — added explicit premises: every door opens with exactly one key, and K and J are different keys. The answer now follows.
- **L52** — replaced an unsound inference with a valid contrapositive.
- **L58** — **answer changed from 3 to 1**. A valid case has one member reading mystery+history, one mystery+poetry, one history+poetry, and two single-genre readers. Zero is impossible because poetry has only 2 readers.
- **L60** — "one party refused to agree" wording tightened to remove scope ambiguity.

Items L61–L100 were added after this audit. L1–L60 and L61–L100 all have 4 unique options and explanations. No open logic soundness bug is known. Human editorial review of higher-tier items is still a launch limitation.

## 4. Anti-repetition

Module: `src/antiRepetition.js`. History: `data.antiRepetition[bank]`, newest first.

- **Question banks:** last 30 keys per bank. Picker uses the current tier, widens to the nearest tier when it is exhausted, then uses the least recently seen item. It never picks the single immediate last item when another exists.
- **Procedural rounds (69 exercises across 9 engines):** `pickFreshGenerated` generates a round until its key is not in the recent 30. A local session set also stops repeats between consecutive rounds. Wired engines: sequence-recall, memory-matrix, n-back, memory-match, visual-search, path-planner, spatial-rotation, rule-switch, speed-match. Each bank is `proc:<slug>`.
- **Random-only by design (12 exercises):** target-tracker (5), go-no-go (5), stroop (2). These are fast trial-by-trial tasks. Positions and signals change on every trial, so a stored layout key would not prevent any recognisable repeat.
- **Cloud save batching:** `noteRecentItem` updates memory and schedules one batched cloud save every 5 seconds, instead of saving on every answer. A drill's 12 keys go up together or with the end-of-session save. The batch timer is cleared on flush, logout and page-hide.
- **Sync/merge:** `mergeAntiRepetition` joins local, remote and base lists, removes duplicates and caps each bank at 40 items.
- **Assessment and spaced repetition:** assessment scoring, levels and personalization are unchanged. Flashcards keep their own spaced-repetition schedule and are not touched.

## 5. Automated validation

- `src/contentQuality.test.js` (8 tests): inventory 45 + 81 = 126; every bank ≥100; every tier ≥15; unique ids/prompts/passages/titles; four unique non-empty options; answer not in wrong answers; explanation present; corrected logic answers; no immediate repeat; **60-day simulation** (24 questions per day, levels 1–10, 1,440 draws per bank) with **no repeat inside the 30-item window** and full bank coverage; procedural helper checks.
- `src/readingContent.test.js`: ≥100 passages, unique text, answer index valid, explanation length, word count.
- `src/antiRepetition.test.js`: bank validity and tier coverage updated to 100 items and ≥15 per tier; social 50/50 split.
- `src/gameAudit.test.js`: all 126 exercises, 16 engines, four unique options and generator audits.
- `e2e/antiRepeat.spec.js`: full vocabulary drill, batched cloud saves counted (at most 4 `PUT /api/data` calls for 12 answers), cloud history restored after reload, second drill uses 12 new items.

## 6. Remaining limitations

- No audio, face-photo, speech or 3D content.
- Human editorial review of every higher-tier item is still recommended.
- Full validity of future procedural rounds cannot be proven by a unit test; generators keep their existing solvability checks.
- The attached landing-page HTML is implemented in the next batch (`docs/LANDING_PAGE.md`). The authenticated-app visual redesign is still separate follow-up work.
