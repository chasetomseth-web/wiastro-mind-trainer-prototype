# WIASTRO Mind Trainer — full audit of the local prototype

Date: 23 December 2026. This audit lists what the local copy does, where the code
lives, and where it differs from, or goes beyond, the live content handed over from
Scram. Use it as the cross-reference list.

Status words used below:

- **LIVE**: word, value or rule taken from the Scram handover.
- **LOCAL**: built for this prototype. It is not from the live app, or the live value
  was never handed over.
- **CHECK**: needs a direct comparison with Scram. Details are in section 14.

Files:

| File | Lines | What it holds |
|---|---|---|
| `src/App.jsx` | 95 | Routes and the login/setup guard |
| `src/AuthPages.jsx` | 118 | Login, register, forgot password |
| `src/data.js` | 997 | Skills, 126 exercises, lessons, articles, decks, trophies, challenges, quiz bank |
| `src/games.jsx` | 1878 | 16 engines, shared scoring, 16 engine info blocks, demos |
| `src/pages.jsx` | 1447 | Home, Train, library, game page, collections, workouts, memory, challenges, progress, profile, analytics, trophies, rankings, learn, discover, coach, account |
| `src/extraPages.jsx` | 1457 | Setup, plan, personalize, premium, fit test, Trail Making, span, digit symbol, test report, topic detail, reset password |
| `src/store.jsx` | 845 | Accounts, data, sessions, tests, fit baseline, plan builder, metrics, trophies |
| `src/styles.css` | 504 | Styles and the light/dark themes |

Build: `npx vite build` passes (last run: 467.44 kB JS, 34.85 kB CSS).

---

## 1. Routes

Every route exists twice: under `/app/...` and as a root alias (`/train`, `/tests`,
`/welcome`, and so on). See `src/App.jsx` lines 29–54 and 85–90.

| Route | Page | Content source |
|---|---|---|
| `/` | Sends you to `/app` if logged in, else `/login` | LOCAL |
| `/login` | Login and register | LOCAL copy; live wording in most labels |
| `/forgot-password` | Forgot password form (no email is sent) | LOCAL |
| `/reset-password` | Reset password form | LOCAL |
| `/app` | Home | LOCAL layout, live labels mixed in |
| `/app/train` | Train hub | LOCAL layout |
| `/app/games` | Exercise library (126 cards, grouped by 12 skills) | LIVE names and card lines |
| `/app/games/:slug` | Game page (intro, play, result) | LIVE engine info for 16 engines |
| `/app/collections`, `/app/collections/:id` | 5 collections | LIVE names/descriptions |
| `/app/workouts` | Workouts (Programs / Workout history tabs) | LOCAL |
| `/app/memory` | Memory library | LOCAL |
| `/app/memory/new` | New deck | LOCAL |
| `/app/memory/:deckId` | Deck review | LOCAL |
| `/app/challenges` | Challenges (Open / Your entries) | LIVE 4 challenges |
| `/app/progress` | Progress hub (4 links) | LOCAL layout |
| `/app/profile` | Brain profile | LOCAL |
| `/app/analytics` | Performance analytics | LOCAL |
| `/app/achievements` | Trophies (15) | LIVE names/descriptions/thresholds/icons |
| `/app/rankings` | Skill rating and rankings | LOCAL, only your own entries |
| `/app/learn`, `/app/learn/:courseId` | 5 courses, 15 lessons | LIVE bodies, exercises, titles |
| `/app/discover` | Article list with topic chips | LIVE titles and summaries |
| `/app/discover/topics`, `/app/discover/topics/:slug` | 12 topics | LIVE |
| `/app/discover/:slug` | Article | LIVE body |
| `/app/for-you` | Reading feed built from weak skills | LOCAL |
| `/app/coach` | Coach (premium gate) | LIVE gate copy; rule-based answers LOCAL |
| `/app/account` | Account settings | LOCAL |
| `/welcome` | 10-step setup | LIVE copy |
| `/plan` | Full daily plan | LOCAL logic and wording |
| `/personalize` | Separate 10-step flow | LIVE copy |
| `/premium` | Premium plans | LIVE copy |
| `/premium/thank-you` | Thank-you page | LIVE/LOCAL mix |
| `/fit-test` | 6-step Brain Fit Test | LIVE copy and save rules |
| `/tests` | Trail Making (not a hub) | LIVE page copy; save rules LIVE |
| `/tests/span` | Memory span | LIVE page copy; save rules LIVE |
| `/tests/digit-symbol` | Digit symbol coding | LIVE page copy; save rules LIVE |
| `/tests/report` | Test report | LIVE names/areas; one deliberate change (section 6) |
| any unknown path | 404 page | LOCAL |

Login and setup guard: you must be logged in. Until `data.setup.done` is true you
are sent to `/welcome`, except on `/welcome`, `/app/welcome`, `/account` and
`/app/account`. Fit test and personalize do not block other pages.

---

## 2. Accounts and login (LOCAL)

- Two seeded accounts (created on first load, in `src/store.jsx` `loadUsers`):
  - `qa.wiastro.new1@example.com` / `Wq7-Lm3!vZ9x_Rt5bK8n` — role `admin`, plan `premium`, `id: u1`.
  - `qa.wiastro.new2@example.com` / `Zt4-Rk9!wQm2_vLb7nHs3` — role `user`, plan `free`, `id: u2`.
- Register: needs name, valid email, password of 8+ characters, unique email. New
  account gets `plan: 'free'`, `role: 'user'`, `id: 'u' + Date.now()`.
- Passwords are stored as a small non-secure hash (`hash()`), in this browser only.
- Session email is stored in `wiastro_session_v1`.
- Admin counts as Premium (`isPremium = role === 'admin' || plan === 'premium'`).
- Data is split per account under `wiastro_data_v1:<email>`.
- The admin seed account also gets demo history: 4 sessions (Target Tracker ×3,
  Mental Math ×1), 2 lessons done, 3 card reviews, 1 scheduled card.
- Theme is stored in `wiastro_theme` (light/dark).
- Forgot password never sends mail. The reset page can set a new password for an
  existing email directly.

---

## 3. Setup flow `/welcome` — 10 steps (LIVE copy)

Source: `src/extraPages.jsx` `WelcomePage`.

| Step | Screen | Inputs | Stored |
|---|---|---|---|
| 1 | "Your birthdate is required to create your account." | Date of birth; shows age | `birthdate` |
| 2 | "What should we call you?" | Name | `name` |
| 3 | "Where are you training from?" | Time zone (15 options + device-detected zone listed first) | `timezone` |
| 4 | "Welcome" | Explains the 3 parts: goals, self-assessment, baseline | — |
| 5 | "What would you like to improve?" | 9 goal chips (multi); minutes per day 5–120 (step 5, default 20); minutes per round 3–30 (default 8) | `goals`, `dailyGoal`, `roundLength`; also `focus` (first 4 goal skills) and `settings` |
| 6 | "A quick self-assessment" | 5 questions, 5 answers each | `assessmentScore` |
| 7 | "You're in the right place." | Reading only (no claim notice) | — |
| 8 | "Attention and cognitive health" | Reading only | — |
| 9 | "Now, a bit about you." | Gender (4), education (10), source (7) | `gender`, `education`, `source` |
| 10 | "Where are you starting from?" | New = level 1, Occasional = 3, Regular = 5, Challenge = 8 | `startChoice`, `startLevel` |

On finish: `updateSettings`, `setFocus`, `saveSetup({ done: true, ...,
finished })`, then go to `/app`.

Details to cross-reference:

- Goals list (9): Keep my mind active and challenged; Improve reasoning; Improve
  memory; Improve cognition overall; Improve processing speed; Improve attention
  and concentration; Improve mental flexibility; Improve problem-solving; Improve
  language and verbal fluency.
- Goal → skill map: reasoning→logical-reasoning, memory→working-memory,
  processing speed→thinking-speed, attention→attention, mental flexibility→
  mental-flexibility, problem-solving→problem-solving, language→verbal-intelligence.
  The other two goals add no focus skill.
- Self-assessment: Q1–Q4 use Never / 1-2 times during the month / 1-2 times per
  week / Several times per week / Almost every day. Q5 ("In the last week, my
  ability to concentrate was good.") uses Strongly disagree … Strongly agree and is
  scored in reverse. `assessmentScore` = sum of Q1–Q4 indexes + (4 − Q5 index).
  Range 0–20.
- Next is never blocked. You can pass every step with no answer. A birthdate is only
  required by the heading, not by code.
- `setup.startLevel` is used. A game opens at its own best level when one is set;
  before that, it opens at the setup starting level (New 1, Occasional 3, Regular 5,
  Challenge 8). With no setup record, the fallback is level 3. The Fit Test stays at
  level 3. **Difference from live:** the live app opens every drill at the setup
  starting level, capped at that game's maximum, then adapts during the session.
  This copy opens at the best level instead. It is a kinder rule, not a match.
- `setup.name` is stored but the Home greeting and account still show the registered
  account name. See section 14.
- `setup.dailyGoal` / `roundLength` are copied to `settings` on finish only.
  `settings.dailyGoal` is used for the plan goal; `sessionLength` is shown but only
  lightly used (drill length comes from each game's minutes, capped 2–3 in the plan).
- `setup.timezone` is applied. The daily plan date, daily reset, challenge windows,
  streaks, "sessions today" and the training calendar all use midnight in the saved
  zone (for example "Japan — Tokyo" uses Asia/Tokyo). With no saved zone, the device
  clock is used. See section 14 for what still uses device time.

---

## 4. Fit test `/fit-test` — 6 steps (LIVE copy and save rules)

Source: `src/extraPages.jsx` `FitTestPage`, `src/store.jsx` `recordFitSession`,
`saveFitBaseline`.

| Step | Content |
|---|---|
| 1 of 6 | Intro: Flow Shift, Number Quest, Pattern Recall with one-line intros; advice; "Begin the fit test" |
| 2 of 6 | Flow Shift: body, 4 how-to-play steps, note; "Start Flow Shift" |
| 3 of 6 | Number Quest: same shape |
| 4 of 6 | Pattern Recall: same shape |
| 5 of 6 | "Which felt strongest?" — three game names + Not sure; "See the scores" |
| 6 of 6 | "Your starting point" — three area cards with % correct and levels; "Save baseline"; "Retake the fit test" |

Games and engines:

| Game | Area label | Engine | Level | Trials | Family | primaryDomain | Slug |
|---|---|---|---|---|---|---|---|
| Flow Shift | Flexibility | rule-switch | 3 | 12 | Rule-Switching | cognitive-flexibility | `fit-test-flow-shift` |
| Number Quest | Number skills | mental-math | 3 | 12 | Numerical | quantitative-reasoning | `fit-test-number-quest` |
| Pattern Recall | Working memory | memory-matrix | 3 | 12 | Matching | working-memory | `fit-test-pattern-recall` |

These three slugs live in `GAME_MAP` only (`src/data.js`), not in `GAMES`, so the
library stays at 126.

On each game finish, `recordFitSession` adds one row to `data.sessions` (newest
first) with these fields:

`id, ownerId, gameSlug, gameName, family, primaryDomain, startedAt, completedAt,
durationSeconds, startingDifficulty, endingDifficulty, trials, correct, incorrect,
accuracy, rawScore, personalBest: false, completionStatus: 'completed',
scoreVersion: 'score-v1', source: 'fit-test'`

- `durationSeconds` = round(elapsed ms / 1000), kept between 1 and 1200.
- `startedAt` = completedAt minus durationSeconds.
- `trials` = engine total (12 for these three), `incorrect` = trials − correct.
- `endingDifficulty` = engine final level.
- `rawScore` = engine score (shared points rule).
- These rows do **not** change `gameStats` or `records`, so `source: 'fit-test'`
  never counts toward a personal best. They do feed skill stats, streaks, minutes
  and history through the helper readers in `store.jsx` and `pages.jsx`.

On "Save baseline":

1. `brainProfile` = `{ ownerId, overall, memory, flexibility, math, sessionsCount: 3, recordedAt }`.
   - `memory` = Pattern Recall accuracy × 100, rounded.
   - `flexibility` = Flow Shift accuracy × 100, rounded.
   - `math` = Number Quest accuracy × 100, rounded.
   - `overall` = mean of the three accuracies × 100, rounded.
2. Three runs added to `data.tests['fit-test']`: each has `ownerId, assessmentSlug:
   'fit-test', domainKey` (cognitive-flexibility / quantitative-reasoning /
   working-memory), `score` (engine score), `confidence` (accuracy), `itemCount: 12`,
   `accuracy`, `medianReactionMs` (engine medianMs), `takenAt`, `version:
   'fit-test-v1'`.
3. `fitTest` = `{ scores: { rule-switch, mental-math, memory-matrix each with pct,
   levels, correct, total, score, accuracy }, guess, top, date, history: [...] }`.
   Every retake is appended to `history`.
4. `profile` is marked `setUp: true`. If `data.profile` is missing, it creates
   `{ createdAt, dailyGoal: 15, sessionLength: 15, setUp: true }` and sets settings
   to 15/15. This is the fallback rule, not the setup default (20/8).
5. `focus` is set to the guessed game's skill plus the top-scoring game's skill.
6. The page goes to `/personalize`.

Note: `medianReactionMs` for these runs is the engine's `medianMs` (median of each
answered trial's time), not a true median over all reactions. This was agreed as a
deliberate simplification.

---

## 5. Memory span `/tests/span` (LIVE page copy and save rule)

- Mode: Forward or Reverse. Starts at 3 digits; correct round adds one digit up to
  10; wrong round ends the run. Rounds are not capped by 12.
- Each round: Show the digits, Hide, key the digits on the 0–9 pad. Reverse asks
  for the digits backwards.
- It is not timed.
- On finish, "Save the result" writes to `data.tests['digit-span-forward']` or
  `['digit-span-backward']`:

`ownerId, assessmentSlug (same as key), domainKey: 'working-memory', score (longest
span recalled, number of digits), confidence: 1, itemCount (rounds finished),
accuracy: 1, medianReactionMs: 0, takenAt, version: 'span-v1'`, plus local extras
`best, rounds, correctRounds, mode, area`.

- `itemCount` = `completed` rounds, minus 1 if the run ended on a wrong answer (the
  failed round does not count). This follows your rule "current round minus one".
  If the run ends by reaching past 10 digits, all completed rounds count.
- The report shows span accuracy as "—" and score as "N digits" (section 6).

---

## 6. Digit symbol coding and Trail Making, and the test report

### Digit symbol `/tests/digit-symbol` (LIVE page copy and save rule)

- Key of 9 digit–symbol pairs (1 ◆, 2 ●, 3 ▲, 4 ■, 5 ★, 6 ✚, 7 ✖, 8 ▼, 9 ◗).
- 20 digits in one row, random order; no per-item time limit; clock starts on Start.
- Saved to `data.tests['digit-symbol']`:

`ownerId, assessmentSlug: 'digit-symbol', domainKey: 'processing-speed', score =
round(tiles ÷ seconds × 60) (cells per minute), confidence = accuracy, itemCount:
20, accuracy = (tiles − mistakes) ÷ tiles rounded to 2 decimals, medianReactionMs =
round(seconds × 1000 ÷ tiles), takenAt, version: 'digit-symbol-v1'`, plus local
extras `digits, seconds, mistakes, msPerCell, area`.

### Trail Making `/tests` (LIVE page copy and save rule)

- Part A: tap 1–20 in order. Part B: tap 1, A, 2, B … 10, J. 20 tiles. Clock starts
  on the first tile. "Switch part" swaps A/B and reshuffles. Mistakes are counted
  but do not stop the run. Wrong taps do not count as the next tile.
- Saved to `data.tests['trail-making-a']` or `['trail-making-b']`:

`ownerId, assessmentSlug (same as key), domainKey: 'processing-speed', score
(seconds, one decimal), confidence = (20 − mistakes) ÷ 20, itemCount: 20, accuracy =
same, medianReactionMs = ms per tile, takenAt, version: 'trail-v1'`, plus local
extras `part, seconds, mistakes, msPerTile`.

### Test report `/tests/report`

Source: `TestsReportPage` in `src/extraPages.jsx`.

- Test names: brain fit test = "Brain Fit Test"; "Trail making A"; "Trail making B";
  "Digit span forward"; "Digit span backward"; "Digit symbol coding".
- Area names (12): Working memory, Long-term memory, Processing speed, Attention,
  Executive function, Mental flexibility, Logical reasoning, Problem solving,
  Spatial reasoning, Verbal intelligence, Number skills, Social cognition.
- Area of a run = `domainKey`, else `area`, else the fixed area of the test.
- Date = `takenAt`, else `date`.
- Only runs from the last 365 days count for area averages. Past runs list = latest
  20 runs of any age.
- Areas sort by average, highest first. "Where you are strongest" = top two.
  "Areas to monitor" = bottom two.
- **Deliberate change:** Trail Making runs are turned into points first:
  `round(6000 ÷ seconds)` (faster = higher), then averaged like other scores. The
  note under the table says so.
- Working memory average mixes the fit-test Pattern Recall percentage with the span
  count (for example 4 digits), because the live report does the same. Span rows in
  "Past runs" read "score 4 digits · accuracy —". The saved field stays at 1.
- Unknown area key falls back to the raw key.

---

## 7. Shared game scoring (LIVE)

Source: `src/games.jsx` lines 4–100.

- Correct answer = `10 + 2 × level` points (`pointsForLevel`).
- Levels 1–10. Every game starts at level 3 for a new player.
- Two correct answers in a row raise the level by 1 (and reset the streak counter).
  A wrong answer resets the streak only; the level stays.
- Session score is the sum of points earned. Game points do not raise the Player
  Level on Home.
- `finish()` returns `correct, total, accuracy, score, level (highest reached),
  finalLevel, medianMs, minutes`, plus any override.
- Default session size is 12 trials. Engines that differ: Sequence Recall uses 8
  runs; Memory Matrix ends on the first wrong tap or after 8 cleared patterns;
  Memory Match uses 3 boards.
- Normal library sessions are saved with local short fields:
  `id, gameSlug, skill, score, accuracy, minutes, level, finalLevel, startLevel,
  correct, total, medianMs, date`. The live names for normal sessions were not in
  the handover, so these remain local.
- `recordSession` updates `sessions`, `gameStats` (best, sessions, bestLevel),
  `records` (personal best beaten count; the first session on a game does not count
  as a beaten record), and runs the trophy check.

---

## 8. The 126 exercises on 16 engines (LIVE names and grouping)

Source: `src/data.js` `GAMES` and `ENGINE_GROUPS`; `src/games.jsx` `ENGINES`,
`ENGINE_META`.

Counts: 12 skills, 126 exercises. Per skill: Working Memory 11, Long-Term Memory 11,
Attention 12, Thinking Speed 10, Mental Flexibility 10, Logical Reasoning 12,
Problem-Solving 10, Spatial Reasoning 10, Verbal Intelligence 12, Number Skills 10,
Self-Control & Planning 10, Social Cognition 8.

Engine groups (sum 126): sequence-logic 17, word-analogy 14, path-planner 13,
rule-switch 11, memory-match 10, mental-math 8, spatial-rotation 8, memory-matrix
7, speed-match 7, emotion-recognition 6, go-no-go 5, sequence-recall 5,
target-tracker 5, visual-search 5, n-back 3, stroop 2. The names in each group match
the live grouping handed over. Every exercise has one engine; no exercise is left
without one.

Engine behaviour and scoring overrides:

| # | Engine (exercises) | Task | Trials / end | Score override |
|---|---|---|---|---|
| 1 | sequence-recall (5) | 9 tiles light in order; tap them back. Number and letter recall label the tiles. | 8 runs; length starts 3–5 by level, +1 on success (max 9), −1 on miss (min 2) | longest run × points at highest level |
| 2 | n-back (3) | Letters one at a time; tap MATCH when equal to N steps back | 12 steps, 1.4 s each; N = 2 (3 at level 6+) | matches caught × points at highest level |
| 3 | memory-matrix (7) | Pattern flashes, tap all lit cells | Ends on first wrong tap or 8 cleared patterns; grid 4×4 grows to 6×6 | patterns × points at highest level; correct = cleared, total = cleared + 1, accuracy = cleared ÷ (cleared + 1) |
| 4 | memory-match (10) | Flip pairs on a growing board | 3 boards; starts with 3 pairs (4 at level 6+), +1 pair per board | per board: pairs × points − 4 per turn above the pair count; a pair match counts as a correct answer |
| 5 | target-tracker (5) | Moving dots on canvas; click the marked dot | 12 attempts; dot count 4–7 by level | caught × points at highest level |
| 6 | go-no-go (5) | Tap on GO (green, 65%), hold on STOP (red) | 12 signals, 0.8 s each | points − false-start penalty (pointsForLevel each), floor 0 |
| 7 | stroop (2) | Colour word in another ink; always answer the ink colour | 12 trials | points + speed bonus: +4 under 1.5 s, +2 under 3 s |
| 8 | visual-search (5) | Find the odd symbol in a grid | 12 rounds; grid starts 4×4, +1 up to 6×6 on a find | points + 4 (under 2 s) / +2 (under 4 s) |
| 9 | speed-match (7) | Same or different strings (4 or 5 characters) | 12 trials | points + 4 (under 1.5 s) / +2 (under 3 s) |
| 10 | mental-math (8) | Pick the answer; question type depends on slug: mental math / math blitz, estimation, probability, percentages, equation solver, ratio reasoning, quantitative reasoning | 12 questions; no per-question timer | points + 4 (under 1.5 s) / +2 (under 3 s) |
| 11 | rule-switch (11) | Match by colour or shape; rule is announced and changes without warning | 12 rounds | shared rule only |
| 12 | spatial-rotation (8) | Pick the rotated version of a 3×3 pattern (mirrors are traps) | 12 rounds | shared rule only |
| 13 | sequence-logic (17) | Number, letter or symbol series; every third question is a logic question from the bank | 12 questions | shared rule only |
| 14 | word-analogy (14) | Complete A : B :: C : ? from a set of 24 analogies | 12 questions | shared rule only |
| 15 | path-planner (13) | Move a token to the goal around walls; shortest + 3 moves allowed | 12 rounds on 4×4 (5×5 at level 6+) | full points minus 4 per extra step; no partial points on timeout |
| 16 | emotion-recognition (6) | Read a short social situation and pick the feeling | 12 questions from the social bank | shared rule only |

Engine info blocks (`ENGINE_META`): all 16 are marked `live: true` and hold one
instruction and one card line per exercise, a shared 5-step how-to-play list, one
demo type, and two secondary skills. The Game page shows: demo, the exercise's
instruction, the how-to-play list, the 5 shared scoring bullets, and primary +
secondary skill tags. `instructions` is keyed by exercise name; the engine's
`cards` map is used for library card text. Because all 16 are live, the "written by
us" prototype note on the Game page no longer appears.

The "Skills trained" tags use the engine's two secondary skills, for example
Sequence Logic shows "Logical Reasoning, Working Memory". They are the same for
every exercise on one engine.

The 6/7-number demo loops are short CSS animations, not live videos or images.

---

## 9. Train, library, collections, workouts (mixed)

- Library `/app/games`: all 12 skills in `SKILLS` order, each with its blurb, count
  badge, and a card per exercise (name, primary skill, engine label, heart
  favorite, personal best, sessions, "Enter the arena", live card line).
- Favorites are stored in `gameStats[slug].favorite`.
- Collections (5, LIVE names and descriptions): Favorites, Language games, Number
  games, Strengthen your weakest skills, Quick workouts (3 min or less). Home shows
  shortened labels: Favorites, Language, Number, Strengthen, Quick.
- Collection filters (LOCAL): Language = verbal-intelligence, social-cognition, or
  long-term-memory with name/word/story in the slug; Number = number-skills or
  logical-reasoning; Strengthen = the two lowest-accuracy skills (default working
  memory and attention when no sessions); Quick = minutes ≤ 3.
- Train `/app/train`: `PageHead` copy, "Recommended for you today" strip, four
  menu cards, coach prompt. The strip starts with up to 2 drills ranked by the
  Personalize answers (`personalizeWeights` / `prefScore` in `store.jsx`), then
  Mental Math, Target Tracker, the first game of your weakest skill, Sequence
  Recall and Memory Match (no duplicates). Pills: "Standard plan", "Personalized"
  (when personalize is done), focus areas. "Standard plan" is fixed text (LOCAL).
- Workouts `/app/workouts` (LOCAL, simplified): a fixed three-item "Today's balanced
  set" (Selective Attention, Number Recall, Mental Math), "Begin today's set" opens
  Selective Attention only, Programs tab text, Workout history tab = latest 20
  sessions (includes fit-test rows). The copy says the set is built each day from
  your history, but the set is fixed. See section 14.

---

## 10. Memory decks (LOCAL)

- 3 built-in decks, 8 cards each (24 cards): "Attention and focus" (category
  attention), "Memory fundamentals" (category memory), "Number sense warm-ups"
  (category numerical). Deck ids are `8`, `7`, `9`.
- Memory library: DUE NOW, CARDS IN LIBRARY, REVIEWED THIS WEEK, learned cards
  (interval ≥ 7 days), deck grid with due count and "started" count, recent reviews
  (latest 6) with before → after interval and rating.
- New deck: name (required) and one optional first card (question + answer). Only
  one card can be added at creation. A deck with no card is allowed.
- Review: only cards that are new or due show. Show answer, then Again / Hard / Good
  / Easy, each showing the next interval. Again puts the card back at the end of
  the current queue. When the queue is empty: "Deck finished for now".
- Schedule (`scheduleCard`, SM-2 style, LOCAL): new card interval 0, ease 2.5.
  Again → interval 0 (due in 10 min), ease −0.2; Hard → ×1.2 (min 1 day), ease
  −0.15; Good → ×ease (min 1 day); Easy → ×ease×1.3 (min 3 days first time), ease
  +0.15. Ease floor 1.3. Every rating is logged in `reviews` with deckId,
  cardIndex, rating, before, after, date. Card record: reps, interval,
  prevInterval, ease, due, last.
- Stored in `data.cards[deckId][cardIndex]`, `data.reviews`, `data.customDecks`.
- Memory due count includes built-in + custom decks and counts untrained cards as
  due.

---

## 11. Learn (LIVE) and Discover (LIVE)

### Learn

- 5 courses, 15 lessons, 3 each, all with live body text and one exercise each
  (`live: true` on all 15). Course order: Logic foundations (beginner, 25 min),
  Critical thinking (intermediate, 30), Decision making (advanced, 30), Memory
  science (beginner, 20), Number sense (beginner, 25).
- Lesson titles:
  - Logic foundations: Validity versus truth; Conditionals and their traps;
    Deduction under constraints.
  - Critical thinking: Claims, evidence, assumptions; Base rates and vivid
    evidence; Steelmanning.
  - Decision making: Expected value; Opportunity cost; Reversible and irreversible
    decisions.
  - Memory science: Encoding and retrieval; Spacing and forgetting; Interleaving
    and testing.
  - Number sense: Mental arithmetic shortcuts; Estimation; Proportion and
    percentage.
- Lesson body renders markdown-lite: `# ` heading, `- ` bullets, `**bold**`,
  paragraphs. Inline code, italics, links and tables are not parsed (none appear in
  the live bodies).
- Exercise: typed answer, hint shown before answering, explanation after checking,
  "Try again". Answer check: trims, lowercases, turns dashes into spaces, collapses
  spaces, drops trailing . ! ?. Accepts `answer` plus `accept` alternatives. One
  exercise per lesson. It does not block "Mark lesson complete".
- "Mark lesson complete" stores `lessonsDone['courseId:index'] = ISO date`.
- The Learn page note says 15 of 15 lessons have live text, so no placeholder note
  appears on any lesson.
- `TODAY_PLAN` in `data.js` is leftover static data and is not used by any page.

### Discover

- 24 articles, 2 per topic, 12 topics, all `live: true`: Memory, Attention, Brain
  basics, Brain health, Thinking speed, Mental flexibility, Myths, Reasoning,
  Language, Lifespan, Real life, Research. Each article has a read time (3 or 4
  min), summary, Live body, and is marked as read (`articlesRead[slug]`) when the
  article page opens.
- Discover page: For You card, Topics card, topic chips (All articles (24), plus 12
  topics), article grid with read time and Read / Read again, medical disclaimer.
- Topics page lists 12 topics with counts and two titles each.
- Topic detail page lists the 2 articles in that topic.
- For You feed (LOCAL): maps weakest two skills to article topics, fills up to at
  least 3 with readings from the top of the list.
- Article page shows category, read time, title, summary, body, "PUT IT INTO
  PRACTICE" block with a "Go to Train" button, and up to 3 related articles in the
  same topic.

---

## 12. Challenges (LIVE), trophies (LIVE), rankings and profile (LOCAL)

### Challenges (4, LIVE)

| Id | Name | Cadence | Game | Target | Window |
|---|---|---|---|---|---|
| daily-focus-sprint | Daily focus sprint | Daily | Target Tracker | 240 | Today (since local midnight) |
| daily-memory-dash | Daily memory dash | Daily | Memory Match | 200 | Today |
| weekly-working-memory | Weekly working memory | Weekly | N-Back Challenge | 240 | Rolling 7 days |
| weekly-number-sense | Weekly number sense | Weekly | Mental Math | 260 | Rolling 7 days |

- Rule: the best score (`rawScore`) for the challenge game inside the window is
  compared with the target. Target met when there is at least one round and best ≥
  target. Dates are not stored.
- Challenges page: 3 stat cards (live now 4, your entries = all sessions on
  challenge games, targets met), Open challenges tab (window, name, description,
  status pill, Play button, target, your best in window, round count), Your
  challenge entries tab (every session on a challenge game).
- There is no server, so no other players' scores exist. Rankings says this
  openly.

### Trophies (15, LIVE)

Ids, names, descriptions, thresholds and icon names are live; awarded once and
stored in `data.trophies[id] = ISO date`. Check runs after each session save
(library and fit-test sessions both call it).

| Id | Name | Threshold text | Code check |
|---|---|---|---|
| first-steps | First Steps | sessions ≥ 1 | sessions ≥ 1 |
| ten-sessions | Ten Sessions | sessions ≥ 10 | sessions ≥ 10 |
| dedicated | Dedicated | sessions ≥ 50 | sessions ≥ 50 |
| warming-up | Warming Up | streak ≥ 3 | currentStreak ≥ 3 |
| week-strong | Week Strong | streak ≥ 7 | currentStreak ≥ 7 |
| habit-formed | Habit Formed | streak ≥ 30 | currentStreak ≥ 30 |
| precision | Precision | accuracy ≥ 90 | best single-session accuracy ≥ 0.9 |
| quick-thinker | Quick Thinker | reaction ≤ 500 | fastest median reaction (trial time) ≤ 500 ms |
| domain-master | Domain Master | domain score ≥ 80, 5+ sessions | any skill accuracy ≥ 0.8 with 5+ sessions |
| retentive | Retentive | reviews ≥ 100 | review count ≥ 100 |
| scholar | Scholar | lessons ≥ 5 | lessonsDone count ≥ 5 |
| podium | Podium | podium position ≤ 3 | any active challenge target met (position fixed at #1) |
| quick-hands | Quick Hands | median ≤ 700, accuracy ≥ 80 | a session with median reaction > 0, accuracy ≥ 0.8 and median ≤ 700 ms |
| sharp | Sharp | median ≤ 600, accuracy ≥ 80 | same with ≤ 600 ms |
| record-breaker | Record Breaker | personal bests ≥ 5 | `records` ≥ 5 |

Notes for cross-reference: "Domain Master" checks accuracy, not a 0–100 skill
score. Reaction checks use the median of response times recorded by each engine
and only count sessions with accuracy ≥ 0.8. Fit-test rows count toward streak,
sessions and accuracy checks because `awardTrophies` runs on every session save.
Trophy icon names are mapped to emoji glyphs on the page (`TROPHY_ICONS`), not to a
lucide icon font.

### Rankings `/app/rankings` (LOCAL)

- Shows best challenge score in the active window, number of challenge entries,
  podium position (#1 if any target met, else —), a table of the 4 challenges with
  window, your best, target and status, and a note that no other players are shown.
- The "Skill rating" in the title has no separate rating number on the page.

### Brain profile `/app/profile` (LOCAL)

- Skill profile: 12 skills in order, accuracy %, best, sessions, "Not trained yet".
- Training calendar: 98-day heatmap from today backwards, with session counts per
  day (fit-test rows included), longest streak, days trained.
- Card collection: 24 brain fact cards in 6 categories (Across the Lifespan 4,
  Brain Basics 4, Brain Health 4, Cognitive Skills 4, In Real Life 4, Myths & Facts
  4), shown in the live order (by category, then card order inside the category).
  Titles, categories, order, body text, unlock rules and unlock lines are live
  wording. Each card stores its unlock `type` in `data.js` (`CARD_UNLOCK`); the
  card's `need` line is built from that rule. The rules are checked from live data
  each time the profile renders: `sessions` (total completed sessions ≥
  threshold, 1–30), `streak` (current consecutive training days ≥ threshold: 3,
  5, 7 or 14; the streak counts today if trained today, else yesterday),
  `domain-sessions` (total sessions in one named skill ≥ threshold: 3, or 5 for
  working memory and attention; sessions on the same day all count), and `manual`
  ("Childhood: a sponge for language", awarded by the Wiastro team, never earned by
  playing, so it stays locked). A new account shows 0 of 24 cards.
- Card unlock lines (live): `Unlocks after {n} training sessions`, `Unlocks with a
  {n} day streak` (always "day", even at 14), `Unlocks after {n} sessions of
  {skill}` using the live skill key with hyphens changed to spaces (processing
  speed, long term memory, cognitive flexibility, working memory, quantitative
  reasoning, spatial reasoning, attention; lowercase), and `A special card, awarded
  by the Wiastro team`. The live skill keys are mapped to local skill ids when the
  session count is checked.
- Locked card look: the whole card is at 62% opacity, the category label is muted
  grey, a lock icon shows before the title, and the unlock line replaces the body.
  An unlocked card shows the body, hides the unlock line and the lock icon, and
  returns the category label to the brand purple. The panel note under the card
  grid is live wording.

---

## 13. Progress, analytics, player level, coach, premium, personalize, account

### Metrics (`computeMetrics`, LOCAL)

- Skill stats: per skill from sessions: sessions, accuracy (correct ÷ total,
  fallback stored accuracy), recent (mean of first 3), minutes, best score.
- Sorted by accuracy ascending, so `skillStats[0]` is the weakest.
- Streaks: current streak counts back from today (or yesterday if none today);
  longest streak across distinct days.
- Sessions this week = sessions in the last 7 days including today.
- Minutes use `minutes` or max(1, round(durationSeconds ÷ 60)) for live rows.
- Fastest median reaction = smallest non-zero median.
- Player level (Home): points = days trained × 10 + skills trained × 8 + personal
  bests × 5. Levels: 0 Newcomer, 50 Finding a rhythm, 120 Building habits,
  240 Steady trainer, 400 Mindsmith, 700 Veteran, 1100 Master trainer.

### Analytics `/app/analytics`

4 stat cards (sessions, minutes, accuracy, best single-session score), "Your best
by exercise" table (gameStats only, so fit-test rows are not listed there), and
"Training history" = latest 20 sessions, including fit-test rows (name, skill,
level, accuracy, minutes, date, raw score). Fit-test domain keys are mapped to
local skills for display: cognitive-flexibility → Mental Flexibility,
quantitative-reasoning → Number Skills, processing-speed → Thinking Speed.

The average accuracy column in "Your best by exercise" is computed as the mean of
each session's accuracy, not correct ÷ total.

### Daily plan (`buildPlan`, LOCAL)

- Six items: five drills and one lesson. The plan is saved once per day
  (`data.plan`) and stays fixed for that day; item done status is recomputed from
  today's sessions and lessons.
- Skill order: focus skills first, then all trained skills (lowest accuracy
  first), then untrained skills. The Personalize answers break accuracy ties and
  lift untrained skills, and the day number rotates the still-equal ones.
- Within a skill, drills that fit the Personalize answers come first, then the day
  number rotates the rest. Plan weight is 2 or 3 minutes (game minutes clamped
  2–3). Reason text is written for this prototype; first item uses the
  weakest-skill message or the no-sessions message.
- The plan date and "today" use the saved setup time zone.
- Lesson = first unread lesson in the first course that has one.
- Day closes when all six items are done.
- `/plan` is a separate full page with the same items, note that plan logic is ours.

### Coach `/app/coach`

- Free users see the live gate: "The coach is part of Premium", the three
  promises, "See Premium", and the $7.99 / $59 line.
- Premium users see a chat. **The coach is a rule-based preview, not an AI model**
  (`coachReply` in `pages.jsx`). It picks one of four replies by keywords
  (weak/holding/back, trend/accuracy, next/what should, else general) and fills in
  your worst skill, strongest skill, accuracy, sessions, minutes, game suggestion
  and memory due count. Replies are appended to `data.coach` (`{ role: 'you' |
  'coach', text, date }`).
- The three live starter questions come from `COACH_SUGGESTIONS`; tapping one puts
  it in the box. "Ask that again" lists earlier questions. A notice on the page
  says it is a rule-based preview.
- The live wording of the coach promise differs slightly between pages on purpose:
  `/premium` uses the short form, `/coach` gate uses the longer form with "No
  jargon about answers and domains…".

### Premium `/premium`, `/premium/thank-you`

- Hero kicker Premium, title "Your own coach, on tap", sub line, three promise
  cards (short wordings).
- Monthly $7.99 per month, "Choose Monthly"; Yearly $59 per year with "Best value"
  chip and "$4.92 a month — save $36.88", "Choose Yearly".
- Both buttons show the live checkout error notice. "Turn on Premium in this copy"
  sets the account plan to premium and goes to `/premium/thank-you`. Admin skips
  the plan change.
- Premium accounts see "You are a Premium member" with Open the coach / Back to
  Home.
- "Everything else stays free" card: "All sixteen training modes, your memory
  decks, learning paths, challenges, trophies, workouts and every number on your
  progress screens. Premium adds the coach — it takes nothing away."
- Prices and Stripe line. No payment is taken.

### Personalize `/personalize` (10 steps, LIVE copy)

- Step topics: memory types (6 chips, multi); focus tests (4, multi); reasoning
  puzzles (4, multi); rule changing (4, multi); speed (4, multi); difficulty
  (2, single); motivation (4, single); sleep + movement (4 + 4, single); reminder
  checkbox; days per week (5, single).
- Saves `data.personalize = { memory, focus, reasoning, flexibility, speed,
  difficulty, motivation, sleep, movement, reminder, days, done: true, finished }`
  and goes to `/app`.
- The answers are used by the plan builder and the Train recommendations. The
  memory, focus, reasoning, flexibility and speed chips map to skills and game
  types (`PREF_SKILL` and `PREF_ENGINE` in `store.jsx`); the plan ranks drills and
  skills with them, and the Train strip starts with the top two matching drills.
  Difficulty, motivation, sleep, movement, reminder, check-in checkbox and days
  per week are stored only. The reminder sends nothing. See section 14.
- It is a separate flow from `/welcome`, as required.

### Account `/app/account`

- Training settings sliders: daily goal 5–180 (step 5), session length 3–45. These
  ranges differ from setup (5–120 and 3–30). Both feed `settings`.
- Profile rows: name, email, role, plan (Premium includes "Admin counts as
  Premium"), training sessions.
- "More pages" links: Setup, Personalize, Fit test, Cognitive tests, Premium, Daily
  plan.
- "About this copy" note. There is no screen to change name, birthdate, time zone
  or password (except the reset page). `setup.timezone` drives the plan and daily
  reset; printed row timestamps (`fmt()`) still use the device locale.

---

## 14. Gaps and items to check against Scram

These are the places where the local copy is known to differ, is simplified, or
was never given live rules. Check each one against the live app.

1. **Setup name is unused.** `setup.name` is stored but the greeting and account
   show the registered account name. The live app may rename the account here.
2. **Setup answers are never required.** Birthdate, goals, self-assessment and start
   level can all be skipped with Next. Check whether the live setup blocks Next.
3. **Some Personalize answers are stored only.** Memory, focus, reasoning,
   flexibility and speed chips rank the plan and Train drills. Difficulty,
   motivation, sleep, movement, days per week and the reminder checkbox are saved
   but do not change training or send a reminder.
4. **Workouts page:** the "Today's balanced set" is fixed (Selective Attention,
   Number Recall, Mental Math) even though the text says it is built from your
   history. "Begin today's set" opens only the first game. Check the live workouts
   screen.
5. **Rankings and challenges:** only your own scores exist. No other players, no
   real leaderboard, podium is fixed at #1 when a target is met. The "Skill rating"
   in the title has no rating value. This is structural for a browser-only copy.
6. **Coach:** rule-based preview with four reply patterns, not an AI model. No
   server. Starter questions and gate wording are live; reply wording is local.
   This cannot cross over without a server.
7. **Premium:** payment is not connected. Monthly/Yearly buttons show a local
   notice and a local "Turn on Premium in this copy" button. The $7.99 / $59 /
   "Best value" labels and the notice heading were not in the handover (they were
   confirmed earlier as having no stored live label).
8. **Account settings ranges** (5–180 and 3–45) differ from setup (5–120 and
   3–30). Check which range the live account page uses. Also the Account page
   fallback default is 20/10 while the real default is 20/8; it only shows if
   `data.settings` is missing, which does not happen for normal accounts.
9. **Time zone is applied to the plan and daily reset; display times are not.**
   The plan date, challenge windows, streaks and heatmap use the saved zone. The
   timestamps printed on history rows (`fmt()` in `pages.jsx`) still use the device
   locale. Birthdate is stored only.
10. **Normal session field names are local** (`gameSlug, score, accuracy, minutes,
    level, correct, total, medianMs, date`). Only fit-test sessions, the four test
    types, the brain-profile snapshot and the test runs use the live field names
    from the handover.
11. **Fit-test `medianReactionMs`** is the engine's `medianMs`, not a true median
    across every reaction. Agreed simplification.
12. **Fit-test session `trials`** is the engine total. For Flow Shift and Number
    Quest that is 12; for Pattern Recall (Memory Matrix) the engine ends early on
    a wrong tap, so `trials` = cleared patterns + 1, not always 12. Check if the
    live app forces 12 trials for Pattern Recall.
13. **Memory span `itemCount`** is completed rounds minus the failed round. If the
    live app counts the failed round, this is off by one.
14. **Memory span ends at 10 digits** or on the first wrong answer; there is no
    12-round cap. Check whether the live span test uses a fixed trial count.
15. **Trail Making report conversion** (`round(6000 ÷ seconds)`) is a deliberate
    improvement, not the live rule (live averages raw seconds). The note under the
    report table says so.
16. **Report working-memory average** mixes span count and Pattern Recall
    percentage, as the live app does. Span accuracy displays as "—" (stored value
    stays 1). Span score displays as "N digits" in Past runs.
17. **Trophy checks** are approximations: Domain Master uses accuracy; Quick
    Thinker, Quick Hands and Sharp use response medians; Podium uses "any target
    met"; fit-test rows count toward session and streak trophies. Check the live
    trigger conditions.
18. **Engine details** were built to match the live rules as understood, not
    copied line by line: trial counts (12 except the three noted), speed bonuses,
    Memory Matrix ending, Memory Match scoring, Go/No-Go penalty, Path Planner
    allowed moves, question sets (24 analogies, quiz bank 72 items across six
    categories), and the exercise-to-engine grouping. These are the main places to
    compare play by play with the live app.
19. **Engines ignore the exercise name inside a group.** For example all 17
    sequence-logic exercises play the same number/letter/symbol series; all 14
    word-analogy exercises use the same 24 analogies; all 10 memory-match
    exercises use the same emoji pairs; all 5 visual-search exercises use the same
    10 symbol pairs. Only the instruction, card line, demo and scoring text differ
    per exercise. This matches the live app, which also shares task content inside
    a group.
20. **Engine info text:** all 16 engine info blocks are marked live (one
    instruction and one card line per exercise, shared how-to-play list, shared
    demo). The demo is a small looping CSS animation, not the live demo. The
    Game page still shows a 5-bullet scoring block and the "Prototype note" line
    only for engines not marked live (none at present).
21. **Learn and Discover rendering** supports only the markdown used in the live
    text (`#`, `-`, `**bold**`, paragraphs). Any other markdown in Scram content
    would show as plain text.
22. **New deck** can add only one card. Check whether the live new-deck screen
    allows a list of cards at creation.
23. **Analytics "Your best by exercise" accuracy** is the mean of session
    accuracies, not total correct ÷ total answered. Small difference.
24. **Starting level:** this copy opens a drill at its own best level when one is
    set, falling back to the setup choice. The live app opens every drill at the
    setup starting level, capped at that game's maximum, then adapts during the
    session. Deliberate difference; not a match.

---

## 15. Quick count sheet

| Item | Expected | In code |
|---|---|---|
| Brain skills | 12 | 12 |
| Exercises | 126 | 126 |
| Engines / engine groups | 16 | 16 |
| Exercise counts per engine | 17, 14, 13, 11, 10, 8, 8, 7, 7, 6, 5, 5, 5, 5, 3, 2 | same, sum 126 |
| Engine info blocks live | 16 | 16 |
| Fit-test games | 3 | 3 (not in library) |
| Courses | 5 | 5 |
| Lessons | 15 | 15, all live, each with 1 exercise |
| Articles | 24 | 24, all live |
| Topics | 12 | 12, 2 articles each |
| Decks / cards | 3 | 3, 8 cards each |
| Challenges | 4 | 2 daily, 2 weekly |
| Trophies | 15 | 15 |
| Profile fact cards | 24 (6 categories), all live | 24 (23 by rule, 1 manual; new account 0 of 24) |
| Collections | 5 | 5 |
| Coach starter questions | 3 | 3 |
| Setup steps | 10 | 10 |
| Personalize steps | 10 | 10 |
| Fit-test steps | 6 | 6 |
| Test types saved | 4 | fit test, trail, span, digit symbol; all four linked from each test page |
| Report area names | 12 | 12 |
| Report test names | 6 keys | 6 |
| Session trial rule | 12 | 12 for 13 engines; 8 runs / 3 boards / 8 patterns for 3 engines |
| Starting level | setup choice, capped at game max | own best level, else setup choice (1/3/5/8), fallback 3 (deliberate difference) |
| Points per correct answer | 10 + 2 × level | same |
