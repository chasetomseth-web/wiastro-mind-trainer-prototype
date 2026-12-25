# WIASTRO exercise and engine audit

Generated from the real registry on 24 December 2026: **126 exercises**, **16 engines**, **58 distinct behaviour families** after the Phase 4 template update.

This file comes from `src/gameAudit.js`. `src/gameAudit.test.js` checks the same rules on every test run, so the numbers below cannot drift from the code without a test failure.

## What changed in this audit

- Every engine now clears its timeouts when it unmounts (shared `useTimers` helper), so a finished or exited session cannot update state afterward. The N-back inner timer leak was fixed.
- The scorer now clamps levels correctly (0 becomes 1; 99 becomes 10; blank becomes the start level). Two correct answers in a row still move up one level and a wrong answer keeps the level and resets the streak.
- Reverse Sequence and Reverse Rules now really reverse their rules. Before, they were clones of the normal modes.
- Content variants were added for the biggest shared engines: sequence-logic (logic bank vs generated sequences), word-analogy (analogy vs vocabulary vs logic), speed-match (numbers, categories, symbols, digit strings, letter strings), memory-match (five card sets), visual-search (three symbol pools), emotion (feeling vs response items), rule-switch (reverse mode), memory-matrix (large starting grid).
- Instructions, card lines and how-to-play lists were rewritten where they did not match the engine (see the per-engine table).
- Scoring and session length are now documented per engine in `ENGINE_SCORING` and `ENGINE_SESSION_FORMAT` (`scoringFor`, `sessionFormatFor`). `GamePage` in `src/pages.jsx` uses `instructionFor(game)`, `howFor(game)`, `scoringFor(game)` and `sessionFormatFor(game)`, so each exercise shows its own instructions, scoring rules and real session length. GamePage also offers Restart drill and Exit drill during play; pause is not implemented (see limits).
- Go/No-Go now accepts Space and Enter, as its on-screen text already said.
- Real question-generator bugs were fixed: Quantitative Reasoning could ask for fractional students; Quantitative Reasoning and Ratio Reasoning could repeat an answer option; Probability Challenge could show fewer than four unique options.

## Engines

| Engine | What it measures | Exercises | Distinct behaviours | Changes and issues |
|---|---|---:|---:|---|
| Sequence logic (`sequence-logic`) | Inductive reasoning on sequences and short logic problems | 17 | 2 | Before, all 17 names showed generated number sequences (two thirds) and mixed logic-bank questions (one third). The 8 logic-named exercises (Logic Grid, Deduction Master, Truth and Lies, Conditional Logic, Constraint Solver, Pet Detective, Masterpiece, Decision Matrix) now use the logic bank every trial; the other 9 use generated number, letter and symbol sequences. Questions use the current level. Instructions, cards and how-to-play lists updated. Timers are cleared on unmount. |
| Word analogy (`word-analogy`) | Verbal reasoning: analogies, vocabulary and short arguments | 14 | 3 | Before, all 14 names showed the same analogy list. Now three families exist and copy matches: 6 analogy exercises, 6 vocabulary/sentence exercises (QUIZ_BANK.verbal), and 2 logic exercises (Syllogisms, Argument Analyzer use QUIZ_BANK.logic). Timers are cleared on unmount. |
| Path planner (`path-planner`) | Route planning on a grid with walls and a move limit | 13 | 1 | New rounds use the current level. Fallback round now has a consistent move limit. Timers are cleared on unmount. All 13 names use the same grid-route template. |
| Rule switch (`rule-switch`) | Cognitive flexibility and rule switching | 11 | 2 | Reverse Rules now asks for the one option that does NOT match the named feature (before, it was a clone of the normal rule). Copy updated for that exercise. Feedback timers are cleared on unmount. |
| Memory match (`memory-match`) | Visual recognition memory for paired items | 10 | 5 | Five card sets now vary by exercise (images, faces, objects, marks, colours); before, all ten exercises used the same set. Flip timers are cleared on unmount. |
| Mental math (`mental-math`) | Mental arithmetic and quantitative reasoning | 8 | 7 | Fixed Quantitative Reasoning giving fractional students (e.g. 26.67 absent). Fixed duplicate answer options in Quantitative Reasoning and Ratio Reasoning. Fixed Probability Challenge possibly offering fewer than four options. Questions now use the current level. Copy corrected for Estimation, Probability, Percentages, Equation Solver, Quantitative Reasoning and Ratio Reasoning. Timers are cleared on unmount. |
| Spatial rotation (`spatial-rotation`) | Mental rotation of 2D grid shapes | 8 | 1 | No gameplay bug found. Copy for 3D Shapes and Cube Rotation now says it is a flat grid shape turned in the plane (there are no 3D models). Timers are cleared on unmount. |
| Memory matrix (`memory-matrix`) | Visual working memory for spatial patterns | 7 | 2 | Map Memory, Image Recall and Memory Palace open on a 5×5 grid; the others on 4×4. Next rounds use the current level. Fixed a scorer clamp bug shared by all engines. |
| Speed match (`speed-match`) | Rapid same/different judgement (processing speed) | 7 | 5 | Before, all seven exercises compared random letter strings. Content variants were added and now match the copy: Quick Compare (equal numbers?), Rapid Categorization (same word category?), Sound Sweeps and Rapid Recognition (single-symbol pairs, visual only), Flash Glance and Visual Sweeps (digit strings), Speed Match (letter strings). Questions use the current level. Timers are cleared on unmount. |
| Emotion recognition (`emotion-recognition`) | Reading feelings, intentions and helpful responses in text scenarios | 6 | 2 | Before, all six names drew from the same mixed social bank. Social Scenarios now gets the five response/action items; the other five get the five feeling/intention items. Copy for Social Scenarios updated. Timers are cleared on unmount. |
| Go / no-go (`go-no-go`) | Response inhibition and sustained attention | 5 | 1 | Added Space/Enter keyboard support, which the on-screen line already promised. Added role and label to the tap area. Timers are cleared on unmount. Auditory Attention copy now says the task is visual and has no audio. |
| Sequence recall (`sequence-recall`) | Short-term order memory for tiles (visual sequence span) | 5 | 4 | Reverse Sequence now really reverses the order (was identical to Sequence Recall). Number and Letter Recall use numbered and lettered tiles. Tap timers are now cleared on unmount. |
| Target tracker (`target-tracker`) | Visual attention and tracking of moving dots | 5 | 1 | No gameplay bug found. No content variant yet (all five use the same moving-dot block). |
| Visual search (`visual-search`) | Selective attention and visual search speed | 5 | 3 | Focus Finder and Visual Search use shape pairs, Change Detection and Symbol Search use letter/digit pairs, Selective Attention mixes them. Starting grid is 5×5 from level 6. Timers are cleared on unmount. |
| N-back (`n-back`) | Working memory updating (letter N-back) | 3 | 1 | Fixed a timer leak: the inner 480 ms timeout was never cleared. Timers are cleared on unmount. |
| Stroop (`stroop`) | Inhibition of a word-reading habit in favour of ink colour | 2 | 1 | No gameplay bug found. Both exercises use the ink-colour rule; copy matches. Feedback timers are cleared on unmount. |

## All 126 exercises by engine

`Variant` is the content family inside the engine. Exercises with the same behaviour share one gameplay template; the text above each table says what actually differs.

### Sequence logic (`sequence-logic`) — 17 exercises

Session format: 12 questions. Behaviours: 2.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Alternating Patterns | `alternating-patterns` | Mental Flexibility | `number-sequence` | yes |
| Sequence Logic | `sequence-logic` | Logical Reasoning | `number-sequence` | yes |
| Logic Grid | `logic-grid` | Logical Reasoning | `logic-problem` | yes |
| Deduction Master | `deduction-master` | Logical Reasoning | `logic-problem` | yes |
| Truth and Lies | `truth-and-lies` | Logical Reasoning | `logic-problem` | yes |
| Conditional Logic | `conditional-logic` | Logical Reasoning | `logic-problem` | yes |
| Pattern Logic | `pattern-logic` | Logical Reasoning | `number-sequence` | yes |
| Missing Number | `missing-number` | Logical Reasoning | `number-sequence` | yes |
| Rule Discovery | `rule-discovery` | Logical Reasoning | `number-sequence` | yes |
| Logic Chains | `logic-chains` | Logical Reasoning | `number-sequence` | yes |
| Constraint Solver | `constraint-solver` | Logical Reasoning | `logic-problem` | yes |
| Pet Detective | `pet-detective` | Problem-Solving | `logic-problem` | yes |
| Masterpiece | `masterpiece` | Problem-Solving | `logic-problem` | yes |
| Number Patterns | `number-patterns` | Number Skills | `number-sequence` | yes |
| Mathematical Logic | `mathematical-logic` | Number Skills | `number-sequence` | yes |
| Numerical Sequences | `numerical-sequences` | Number Skills | `number-sequence` | yes |
| Decision Matrix | `decision-matrix` | Self-Control & Planning | `logic-problem` | yes |

**Remaining limits:** 9 names share generated number/letter/symbol sequences and 8 names share the logic bank. Within each family the wording differs but the task is the same.

### Word analogy (`word-analogy`) — 14 exercises

Session format: 12 questions. Behaviours: 3.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Syllogisms | `syllogisms` | Logical Reasoning | `logic-problem` | yes |
| Argument Analyzer | `argument-analyzer` | Logical Reasoning | `logic-problem` | yes |
| Verbal Analogies | `verbal-analogies` | Verbal Intelligence | `word-analogy` | yes |
| Word Bubbles | `word-bubbles` | Verbal Intelligence | `word-analogy` | yes |
| Word Snatchers | `word-snatchers` | Verbal Intelligence | `word-analogy` | yes |
| Synonym Search | `synonym-search` | Verbal Intelligence | `word-analogy` | yes |
| Antonym Challenge | `antonym-challenge` | Verbal Intelligence | `word-analogy` | yes |
| Verbal Association | `verbal-association` | Verbal Intelligence | `word-analogy` | yes |
| Vocabulary Builder | `vocabulary-builder` | Verbal Intelligence | `vocab-question` | yes |
| Context Clues | `context-clues` | Verbal Intelligence | `vocab-question` | yes |
| Reading Comprehension | `reading-comprehension` | Verbal Intelligence | `vocab-question` | yes |
| Sentence Builder | `sentence-builder` | Verbal Intelligence | `vocab-question` | yes |
| Word Roots | `word-roots` | Verbal Intelligence | `vocab-question` | yes |
| Verbal Fluency | `verbal-fluency` | Verbal Intelligence | `vocab-question` | yes |

**Remaining limits:** Synonym Search and Antonym Challenge draw from the mixed analogy list (which includes opposites and other relations); they do not test synonyms and antonyms only. Reading Comprehension has no passage. 6 vocabulary names share the verbal bank.

### Path planner (`path-planner`) — 13 exercises

Session format: 12 grids. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Route Optimizer | `route-optimizer` | Problem-Solving | `path-planner` | yes |
| Pirate Passage | `pirate-passage` | Problem-Solving | `path-planner` | yes |
| Tower Planner | `tower-planner` | Problem-Solving | `path-planner` | yes |
| Resource Manager | `resource-manager` | Problem-Solving | `path-planner` | yes |
| Move Minimizer | `move-minimizer` | Problem-Solving | `path-planner` | yes |
| Constraint Challenge | `constraint-challenge` | Problem-Solving | `path-planner` | yes |
| Multi-Step Mission | `multi-step-mission` | Problem-Solving | `path-planner` | yes |
| Strategic Planner | `strategic-planner` | Problem-Solving | `path-planner` | yes |
| Spatial Navigation | `spatial-navigation` | Spatial Reasoning | `path-planner` | yes |
| Priority Planner | `priority-planner` | Self-Control & Planning | `path-planner` | yes |
| Working Strategy | `working-strategy` | Self-Control & Planning | `path-planner` | yes |
| Goal Tracker | `goal-tracker` | Self-Control & Planning | `path-planner` | yes |
| Planning Under Pressure | `planning-under-pressure` | Self-Control & Planning | `path-planner` | yes |

**Remaining limits:** All 13 names run the same grid route task; only the title and copy differ.

### Rule switch (`rule-switch`) — 11 exercises

Session format: 12 rounds. Behaviours: 2.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Attention Switch | `attention-switch` | Attention | `rule-switch` | yes |
| Brain Shift | `brain-shift` | Mental Flexibility | `rule-switch` | yes |
| Rule Switch | `rule-switch` | Mental Flexibility | `rule-switch` | yes |
| Color and Shape | `color-and-shape` | Mental Flexibility | `rule-switch` | yes |
| Reverse Rules | `reverse-rules` | Mental Flexibility | `reverse-rule-switch` | yes |
| Category Switch | `category-switch` | Mental Flexibility | `rule-switch` | yes |
| Dual Rule | `dual-rule` | Mental Flexibility | `rule-switch` | yes |
| Task Switch | `task-switch` | Mental Flexibility | `rule-switch` | yes |
| Flexible Thinking | `flexible-thinking` | Mental Flexibility | `rule-switch` | yes |
| Changing Instructions | `changing-instructions` | Mental Flexibility | `rule-switch` | yes |
| Task Manager | `task-manager` | Self-Control & Planning | `rule-switch` | yes |

**Remaining limits:** Ten of eleven names share the standard match-by-colour/shape rule; only Reverse Rules differs. Category Switch and Task Manager do not actually use categories or tasks.

### Memory match (`memory-match`) — 10 exercises

Session format: 3 boards. Behaviours: 5.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Memory Match | `memory-match` | Long-Term Memory | `icons-pair-match` | yes |
| Name Recall | `name-recall` | Long-Term Memory | `faces-pair-match` | yes |
| Face Recall | `face-recall` | Long-Term Memory | `faces-pair-match` | yes |
| Object Association | `object-association` | Long-Term Memory | `objects-pair-match` | yes |
| Word Association | `word-association` | Long-Term Memory | `marks-pair-match` | yes |
| Story Recall | `story-recall` | Long-Term Memory | `marks-pair-match` | yes |
| Delayed Recall | `delayed-recall` | Long-Term Memory | `colours-pair-match` | yes |
| Concept Recall | `concept-recall` | Long-Term Memory | `icons-pair-match` | yes |
| Face Recognition | `face-recognition` | Social Cognition | `faces-pair-match` | yes |
| Social Memory | `social-memory` | Social Cognition | `faces-pair-match` | yes |

**Remaining limits:** Names suggest names, faces and words, but the boards use emoji cards: faces for name/face exercises, objects for Object Association, marks for word/story exercises, colours for Delayed Recall. The layout is still emoji cards, not real names or faces.

### Mental math (`mental-math`) — 8 exercises

Session format: 12 questions. Behaviours: 7.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Math Blitz | `math-blitz` | Thinking Speed | `arithmetic` | yes |
| Mental Math | `mental-math` | Number Skills | `arithmetic` | yes |
| Estimation | `estimation` | Number Skills | `estimation` | yes |
| Probability Challenge | `probability-challenge` | Number Skills | `probability` | yes |
| Percentages | `percentages` | Number Skills | `percentages` | yes |
| Equation Solver | `equation-solver` | Number Skills | `equations` | yes |
| Quantitative Reasoning | `quantitative-reasoning` | Number Skills | `word-problems` | yes |
| Ratio Reasoning | `ratio-reasoning` | Number Skills | `ratios` | yes |

**Remaining limits:** No word-story variant beyond the generated Quantitative Reasoning items. Estimation multiplies and rounds; it does not offer multiple estimation strategies.

### Spatial rotation (`spatial-rotation`) — 8 exercises

Session format: 12 rounds. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Mental Rotation | `mental-rotation` | Spatial Reasoning | `spatial-rotation` | yes |
| 3D Shapes | `3d-shapes` | Spatial Reasoning | `spatial-rotation` | yes |
| Spatial Match | `spatial-match` | Spatial Reasoning | `spatial-rotation` | yes |
| Mirror Image | `mirror-image` | Spatial Reasoning | `spatial-rotation` | yes |
| Shape Assembly | `shape-assembly` | Spatial Reasoning | `spatial-rotation` | yes |
| Visual Transformation | `visual-transformation` | Spatial Reasoning | `spatial-rotation` | yes |
| Cube Rotation | `cube-rotation` | Spatial Reasoning | `spatial-rotation` | yes |
| Spatial Puzzles | `spatial-puzzles` | Spatial Reasoning | `spatial-rotation` | yes |

**Remaining limits:** All eight names use the same 3×3 grid-shape rotation task. There are no 3D shapes, cubes or mirror-only tasks; Mirror Image asks for a rotation and rejects mirrored options.

### Memory matrix (`memory-matrix`) — 7 exercises

Session format: up to 8 patterns. Behaviours: 2.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Memory Matrix | `memory-matrix` | Working Memory | `grid-recall` | yes |
| Pattern Recall | `pattern-recall` | Working Memory | `grid-recall` | yes |
| Memory Grid | `memory-grid` | Working Memory | `grid-recall` | yes |
| Image Recall | `image-recall` | Long-Term Memory | `large-grid-recall` | yes |
| Location Recall | `location-recall` | Long-Term Memory | `grid-recall` | yes |
| Memory Palace | `memory-palace` | Long-Term Memory | `large-grid-recall` | yes |
| Map Memory | `map-memory` | Spatial Reasoning | `large-grid-recall` | yes |

**Remaining limits:** All seven names use the same recall grid; larger starting size is the only difference for three of them. Session ends at the first mistake or after 8 patterns.

### Speed match (`speed-match`) — 7 exercises

Session format: 12 trials. Behaviours: 5.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Speed Match | `speed-match` | Thinking Speed | `letter-string-equality` | yes |
| Flash Glance | `flash-glance` | Thinking Speed | `digit-string-equality` | yes |
| Visual Sweeps | `visual-sweeps` | Thinking Speed | `digit-string-equality` | yes |
| Sound Sweeps | `sound-sweeps` | Thinking Speed | `symbol-equality` | yes |
| Rapid Recognition | `rapid-recognition` | Thinking Speed | `symbol-equality` | yes |
| Quick Compare | `quick-compare` | Thinking Speed | `number-equality` | yes |
| Rapid Categorization | `rapid-categorization` | Thinking Speed | `word-category-match` | yes |

**Remaining limits:** Sound Sweeps has no audio. Single-symbol tasks use a one-symbol pair rather than multi-character strings, which makes them easier than the string versions.

### Emotion recognition (`emotion-recognition`) — 6 exercises

Session format: 12 questions. Behaviours: 2.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Emotion Recognition | `emotion-recognition` | Social Cognition | `emotion-reading` | yes |
| Face Facts | `face-facts` | Social Cognition | `emotion-reading` | yes |
| Social Scenarios | `social-scenarios` | Social Cognition | `social-response` | yes |
| Perspective Taking | `perspective-taking` | Social Cognition | `emotion-reading` | yes |
| Context Interpretation | `context-interpretation` | Social Cognition | `emotion-reading` | yes |
| Expression Recognition | `expression-recognition` | Social Cognition | `emotion-reading` | yes |

**Remaining limits:** All six names use text scenarios, not faces. Face Facts and Face Recognition do not show faces. Five names share the feeling/intention item set and one uses the response set.

### Go / no-go (`go-no-go`) — 5 exercises

Session format: 12 signals. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Go No-Go | `go-no-go` | Attention | `go-no-go` | yes |
| Distraction Control | `distraction-control` | Attention | `go-no-go` | yes |
| Sustained Focus | `sustained-focus` | Attention | `go-no-go` | yes |
| Auditory Attention | `auditory-attention` | Attention | `go-no-go` | yes |
| Visual Detection | `visual-detection` | Thinking Speed | `go-no-go` | yes |

**Remaining limits:** All five names run the same visual go/no-go block. There is no audio in Auditory Attention. A false start deducts points, but the session point display does not show the running penalty until the final score.

### Sequence recall (`sequence-recall`) — 5 exercises

Session format: 8 runs. Behaviours: 4.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Sequence Recall | `sequence-recall` | Working Memory | `tile-sequence` | yes |
| Number Recall | `number-recall` | Working Memory | `number-tile-sequence` | yes |
| Letter Recall | `letter-recall` | Working Memory | `letter-tile-sequence` | yes |
| Spatial Sequence | `spatial-sequence` | Working Memory | `tile-sequence` | yes |
| Reverse Sequence | `reverse-sequence` | Working Memory | `reverse-tile-sequence` | yes |

**Remaining limits:** Spatial Sequence and Sequence Recall share the same nine-tile layout. Session is 8 runs, not 12 trials (use sessionFormatFor in GamePage).

### Target tracker (`target-tracker`) — 5 exercises

Session format: 12 attempts. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Object Tracking | `object-tracking` | Working Memory | `target-tracker` | yes |
| Target Tracker | `target-tracker` | Attention | `target-tracker` | yes |
| Divided Attention | `divided-attention` | Attention | `target-tracker` | yes |
| Peripheral Vision | `peripheral-vision` | Attention | `target-tracker` | yes |
| Multi-Task Challenge | `multi-task-challenge` | Self-Control & Planning | `target-tracker` | yes |

**Remaining limits:** All five names run the same moving-dot block. Reduced motion is not handled.

### Visual search (`visual-search`) — 5 exercises

Session format: 12 rounds. Behaviours: 3.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Visual Search | `visual-search` | Attention | `shapes-search` | yes |
| Focus Finder | `focus-finder` | Attention | `shapes-search` | yes |
| Selective Attention | `selective-attention` | Attention | `mixed-search` | yes |
| Change Detection | `change-detection` | Attention | `glyphs-search` | yes |
| Symbol Search | `symbol-search` | Thinking Speed | `glyphs-search` | yes |

**Remaining limits:** All five names use the same odd-symbol search template; only the symbol pool differs.

### N-back (`n-back`) — 3 exercises

Session format: 12 letters. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| N-Back Challenge | `n-back` | Working Memory | `n-back` | yes |
| Dual Memory | `dual-memory` | Working Memory | `n-back` | yes |
| Cognitive Load | `cognitive-load` | Self-Control & Planning | `n-back` | yes |

**Remaining limits:** All three names use the same single-letter stream. N is set by the opening level (2 below level 6, 3 from level 6) and does not change mid-session. The running HUD adds points for every correct decision, while the final score uses matches caught × points; the two numbers can differ.

### Stroop (`stroop`) — 2 exercises

Session format: 12 trials. Behaviours: 1.

| Exercise | Slug | Primary skill | Behaviour family | Meta instruction for this exercise? |
|---|---|---|---|---|
| Impulse Control | `impulse-control` | Self-Control & Planning | `stroop` | yes |
| Rule Inhibition | `rule-inhibition` | Self-Control & Planning | `stroop` | yes |

**Remaining limits:** Both names run the same ink-colour task. There is no word-reading rule variant.

## Cross-engine limits

- **Pause is not implemented inside a running session.** Exit and restart are handled centrally in `GamePage` by the main agent. Adding pause safely needs each engine to freeze its timers and animation frames.
- **Touch target sizes** are set in `src/styles.css` (owned by the main agent) and were not changed here.
- **Images and 3D:** there are no face photos, 3D models, audio clips or real place names. Exercises whose names suggest those use symbols, text or 2D grids and say so in their own copy where changed.
- **Difficulty:** scoring level always adapts after two correct answers in a row. Question content now uses the current level for mental math, sequence logic, speed match, visual search, memory matrix and path planner. Several other engines (N-back, rotation, rule switch, word analogy, emotion, go/no-go, target tracker, stroop) keep the opening level for content and only adapt the score level during the session.
- **No IQ, clinical or brain-age claims** are made by any engine. Every engine measures performance on its own task only.

## Automated checks

`src/gameAudit.test.js` runs with `npm run test:web`. It checks:

- 126 exercises, 16 engines, all listed in `ENGINE_GROUPS`, no duplicate slugs or names.
- Every exercise has an engine function, label, instruction, card line, how-to-play steps, scoring rules and session format.
- No instruction or card line is repeated across different engines.
- At least 35 distinct behaviour families exist; key exercises have different families; every family maps to a real exercise.
- Copy checks for Reverse Sequence, Reverse Rules, Social Scenarios, Quick Compare, Rapid Categorization, Auditory Attention (no audio), Sound Sweeps (no audio), Probability, Ratio, Vocabulary Builder and 3D Shapes.
- Scorer rules: points per level, level up after two correct, wrong resets streak and keeps level, clamp 1 to 10, stop at level 10.
- 40 generated rounds per level for every math exercise (four unique options, valid answer, whole-number students).
- Speed-match rounds: same/different flag matches content, category pairs come from the same or different category, string lengths follow the level.
- Logic-named sequence exercises always draw from the logic bank; numeric ones always generate sequences with unique options.
- Analogy, vocabulary and logic word exercises draw from the right bank; Social Scenarios draws only from response items.
- Planner, rotation, grid and match generators produce valid, unique rounds; planner shortest path matches the move allowance.


## Phase 4 update — differentiated shared templates

The per-engine tables above describe the Phase 2/3 state for the six families. This section replaces those rows for the changed engines. The registry audit now reports **58 distinct behaviour families**.

| Engine | Exercises | Phase 4 variants | What really differs |
|---|---:|---|---|
| Path planner | 13 | 5 | Classic route (`route-optimizer`, `tower-planner`, `move-minimizer`, `spatial-navigation`, `constraint-challenge`); key-and-door (`resource-manager`, `goal-tracker`, `pirate-passage`); ice slide (`strategic-planner`, `working-strategy`, `planning-under-pressure`); collect all stars then goal (`multi-step-mission`); ordered stars 1→2→3 then goal (`priority-planner`). Each variant computes its true shortest solution and sets the move limit from it. |
| Spatial rotation | 8 | 3 | Rotation match (`mental-rotation`, `3d-shapes`, `spatial-match`, `spatial-puzzles`); exact mirror image where rotations are traps (`mirror-image`, `visual-transformation`); odd-one-out where three options are rotations and one is mirrored (`cube-rotation`, `shape-assembly`). Fixed a bug where another rotation of the target could be marked wrong. |
| Target tracker | 5 | 5 | Single target (`target-tracker`); preview then move (`object-tracking`); two targets (`divided-attention`); no colour cue after the highlight (`peripheral-vision`); two targets plus a red decoy (`multi-task-challenge`). All five also offer a no-motion "still mode" with labelled spot buttons and aria-live feedback; it turns on automatically under reduced motion. |
| Go / No-Go | 5 | 5 | Classic (`go-no-go`); distraction decoys (`distraction-control`); sustained block with shorter gaps (`sustained-focus`); reversed rule — tap red square, hold on green circle (`auditory-attention`, visual only); fast 520 ms visual detection (`visual-detection`). |
| N-back | 3 | 3 | Letter stream (`n-back`); dual letter + 3×3 position (`dual-memory`); colour-only, ignore shape (`cognitive-load`). N depends on level. The running HUD now equals the final score. |
| Stroop | 2 | 2 | Answer the ink colour (`impulse-control`); answer the word and ignore the ink (`rule-inhibition`). Ink colours darkened to meet contrast. |

Still shared after Phase 4: the other engines keep their Phase 2 families (40 families total outside these six groups). Within the six changed engines, exercises in the same variant still share one template. See `docs/EXERCISE_QUALITY.md` for the full quality report and limits.


## Batch 2 content note

Inventory reconciled in Phase 5 Batch 2: **45 question-based + 81 procedural = 126 exercises** across 16 engines. The earlier 49 + 68 split counted 12 mental-math exercises (there are 8) and omitted all 13 path-planner exercises. The path-planner exercises are listed in `docs/CONTENT_AND_ANTI_REPETITION.md`.

Question banks now hold **502 original items**: vocabulary 100 (`src/vocabContent.js`), analogies 100 (`src/analogyContent.js`), logic 100 (`src/logicContent.js`), social 100 (`src/socialContent.js`), reading 102 (`src/readingContent.js`, `readingMore.js`, `readingExtraA.js`, `readingExtraB.js`). Every bank has at least 17 items in each tier 1–5. Logic items were audited for soundness and corrected (see docs).

Anti-repetition history (`data.antiRepetition`) is active in 45 question-based exercises and 69 procedural exercises across 9 engines. The other 12 exercises (target-tracker, go-no-go, stroop) are continuous trial tasks with fresh random signals. Cloud saves of recent-item keys are batched every 5 seconds. Details and exact counts: `docs/CONTENT_AND_ANTI_REPETITION.md`.
