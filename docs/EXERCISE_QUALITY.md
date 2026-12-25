# Exercise quality report — Phase 4

Date: 24 December 2026. Scope: all 126 exercises and 16 engines after the Phase 4
template work. This is an honest status report, not a claim that every exercise
was clicked through manually in a browser.

## What was checked automatically

- **Registry audit** (`src/gameAudit.test.js`, 23 tests): 126 exercises, 16 engines,
  no duplicate slugs or names, every exercise has an engine, an instruction, a
  card line, how-to-play steps, scoring rules and a session format. Instruction
  and card text are not repeated across engines. Exercise names match
  `ENGINE_GROUPS`. 58 distinct behaviour families exist today (up from 40).
- **Generator checks** (`src/gameAudit.test.js`): many generated rounds per level
  for every math exercise (unique options, valid answer, whole-number people),
  speed-match pair flags, logic-bank selection, analogy/vocabulary/logic bank
  selection, planner/rotation/grid/match round validity and uniqueness.
- **Phase 4 variant checks** (8 tests in `src/gameAudit.test.js`): planner
  variants are solvable, mirror/odd-one-out distractors are valid, Stroop answers
  follow the rule, Go/No-Go outcomes match the mode, tracker configs and still
  mode target logic, N-back match logic, and copy matches the new rules.
- **Web unit suite**: 137 tests passed in 13 files.
- **Build**: production build passed.
- **Browser engines**: Playwright plays one real session on each of the 16 engines
  and checks cloud saving (`e2e/games.spec.js`, 16 passed). This covers engine
  loading, controls, completion and saving for one representative per engine.

## What was checked in a browser in Phase 4

- 16 representative engine sessions (one per engine) passed on desktop.
- The default Playwright suite includes accounts, progress, training, workouts,
  programs, free/Premium gates, legal links, reminders, layout and 10
  accessibility cases on desktop and mobile.
- The tracker still mode, dual/colour N-back, reversed Go/No-Go, and planner
  variants other than Route Optimizer were checked by unit tests and build, but
  **were not each clicked through in a real browser** in this phase.

## Not done

- **No automated browser session for each of the 126 exercises.** Only 16
  representatives run as full sessions. A 126-session browser sweep would take
  roughly 40+ minutes and was not run.
- **No manual touch-device pass.** Mobile layout and touch-target sizes pass
  Playwright at 390×844, but no physical phone or tablet was used.
- **No manual screen-reader pass.** Automated axe checks and keyboard tests pass;
  a person using a screen reader has not tested the app.

## Pause, resume, restart and exit

Pause/Resume is handled centrally in `GamePage` and `WorkoutSessionPage` through
`src/clock.js`. Automated runs confirm pause inside a standalone drill and inside
a workout: timers, frames and reaction timing freeze, state stays mounted, and the
finished session still saves 12/12 trials. Restart and Exit are available during
play on both pages. Every engine's timers are cleared on unmount (`useTimers`).

## Engine-by-engine summary

| Engine | Exercises | Families after Phase 4 | Main Phase 4 change | Remaining limits |
|---|---:|---:|---|---|
| Path planner | 13 | 5 | Classic route, key-and-door, ice slide, collect-all, ordered stars; true shortest solution sets the move limit | Five names still share the classic route template |
| Spatial rotation | 8 | 3 | Rotation match, exact mirror image, odd-one-out; fixed a distractor bug where another rotation could be marked wrong | Four names share rotation match; no 3D models; odd-one-out is 2D |
| Target tracker | 5 | 5 | Single, preview-then-move, two targets, no-colour-cue, two targets plus decoy; added no-motion still mode with aria-live | Canvas motion is visual only; still mode is a different presentation of the same tracking idea |
| Go / No-Go | 5 | 5 | Classic, distraction decoys, sustained block, reversed rule (tap red, hold on green), fast visual detection | Visual only; no audio |
| N-back | 3 | 3 | Letter, dual letter+position, colour-only; HUD and final score now match | Still a simple N-back, not adaptive N inside a session |
| Stroop | 2 | 2 | One ink-colour task, one word-reading task (ignore ink) | Two names only; colours are not customisable |
| Sequence logic | 17 | 2 | Phase 2 work: logic bank vs generated sequences | Nine names share generated sequences; eight share the logic bank |
| Word analogy | 14 | 3 | Phase 2 work: analogy, vocabulary and logic banks | Synonym/Antonym use the mixed relation list; Reading Comprehension has no passage |
| Rule switch | 11 | 2 | Phase 2 work: reverse mode | Ten share the colour/shape rule switch |
| Memory match | 10 | 5 | Phase 2 work: five card sets | Emoji cards, not real faces or names |
| Mental math | 8 | 7 | Phase 2 work: seven question generators and bug fixes | No extra word-story variants |
| Memory matrix | 7 | 2 | Phase 2 work: standard and large starting grid | Ends at first mistake or after 8 patterns |
| Speed match | 7 | 5 | Phase 2 work: five content families | Sound Sweeps has no audio; single-symbol tasks are easier |
| Emotion recognition | 6 | 2 | Phase 2 work: feeling set vs response set | Text scenarios only; no face images |
| Sequence recall | 5 | 4 | Phase 2 work: forward, reverse, number, letter tiles | Spatial Sequence shares the plain tile layout |
| Visual search | 5 | 3 | Phase 2 work: three symbol pools | Same odd-symbol template for all five |
| **Total** | **126** | **58** | | |

## Score integrity, instructions and feedback

- Scores use the shared scorer (10 + 2 × level per correct answer; level rises
  after two correct in a row, wrong answers reset the streak and keep the level).
  Per-engine exceptions are listed in `ENGINE_SCORING` and `SCORING.md`.
- Instructions, card lines and how-to-play lists were updated for every exercise
  whose rule changed in Phase 4 (`instructionFor`, `howFor`).
- Correct/wrong/selected feedback styles exist across engines. The N-back mismatch
  between HUD and final score was fixed so both show the same points.
- All engines clear timers on unmount. Pause/resume works through the shared clock.

## Content added in Phase 5

- **Reading Comprehension** now uses 10 original passages written for WIASTRO, each with one four-option inference question, a valid answer and a written explanation. Options are shuffled per question and the passage is shown above the question. Tests: `src/readingContent.test.js` (5 cases). This adds a reading-passage behaviour family (total 58).

## Weak exercises still needing content work

- Synonym Search and Antonym Challenge use mixed word relations rather than only
  synonyms or antonyms.
- Name Recall, Face Recall and Face Facts use symbols/emoji or text rather than
  photos; no face media is available in the project.
- Several exercises named around 3D or audio remain 2D visual tasks, and their
  copy now says so. Adding real audio or 3D content is a content project, not a
  quick fix.


## Phase 5 Batch 2 content (complete)

Exact counts and validation are in `docs/CONTENT_AND_ANTI_REPETITION.md`.

- Reconciled inventory: 45 question-based + 81 procedural = 126 exercises across 16 engines. All 13 path-planner exercises are included.
- Vocabulary: 15 → 100 items (20 per tier).
- Verbal analogies: 24 → 100 items (20 per tier).
- Logic and deduction: 15 → 100 items (20 per tier); soundness audit fixed 15 earlier items.
- Reading comprehension: 10 → 102 original passages (18/23/24/20/17 by tier).
- Social scenarios: 10 → 100 items (50 feeling, 50 response; 20 per tier).
- Total question-bank items: 74 → 502.
- All bank items have one answer, three plausible wrong answers, a tier and an explanation; automated checks cover duplicates, options, tiers and a 60-day no-repeat simulation.
- Pattern sequences add five harder families at levels 4+ and 7+ and always four unique options.
- Anti-repetition (recent window 30, tier widening, exhaustion fallback, sync merge) is active in all 45 question-based exercises. It is also active in 69 procedural exercises across 9 engines. The remaining 12 continuous-trial attention exercises use fresh random signals.
- Recent-item cloud saves are batched every 5 seconds instead of one save per answer.
