# How WIASTRO Mind Trainer scores are calculated

This document explains every number the app shows. All scores come from answers the
player actually gave in the app. Nothing is compared with other players, normed against a
population, or taken from an external test. Where a number is only a record of in-app
practice, this document says so.

Implementation lives in `src/games.jsx` (game scoring), `src/store.jsx` (summary, skills,
streaks, plan, challenges, player level), `src/extraPages.jsx` (fit test, timed tests and
the test report) and `src/data.js` (challenge targets, trophies).

## 1. A single game session

Source: `createScorer`, `useScorer`, `pointsForLevel`, `SESSION_TRIALS`, `START_LEVEL`,
`MAX_LEVEL` in `src/games.jsx`; `recordSession` in `src/store.jsx`.

- **Trials**: 12 answers per session (`SESSION_TRIALS = 12`), unless an engine ends early.
- **Points per correct answer**: `pointsForLevel(level) = 10 + 2 × level`, where `level`
  is the level of that question, from 1 to 10.
- **Level movement**: every game starts at level 3 (`START_LEVEL = 3`) or the player's
  saved best level for that exercise, whichever applies. Two correct answers in a row
  move the level up by 1, up to level 10. A wrong answer resets the consecutive-correct
  count but does not lower the level. The level never decreases inside a session.
- **Session score**: the sum of points for correct answers in that session. A correct
  answer at level 3 is worth 16 points; at level 10 it is worth 30 points. Maximum is
  12 × 30 = 360 points.
- **Accuracy**: `correct / total` for that session (reported as a percentage).
- **Median reaction time**: the median of the response times recorded by timed engines,
  stored as `medianMs` for library sessions and `medianReactionMs` for fit-test runs.
- **Saved record**: one entry in `sessions` with game, skill, score, accuracy, minutes,
  level, correct, total, median time and date. `gameStats[slug]` keeps the best score, the
  number of sessions, the best level reached and a favourite flag. The best level becomes
  the level the next session opens at (capped by the setup starting level rules in
  `GamePage`).
- **Personal best count (`records`)**: increases by 1 each time a session's score beats the
  previous best for that exercise, and that previous best exists (so the first session
  does not count). `newBest` is returned for the result screen.

Full-test runs (the fit test) are stored as sessions with `source: 'fit-test'` and use the
live field names (`completedAt`, `primaryDomain`, `trials`, `rawScore`, `durationSeconds`,
`medianReactionMs`). They do not change a game's personal best or the `records` count.

## 2. Skill statistics and the brain-at-a-glance bars

Source: `computeMetrics` in `src/store.jsx`; the same formulas are used for every display.

For each skill (12 skills in `src/data.js`), over all saved sessions that map to it:

- **Sessions**: count of saved sessions for that skill.
- **Accuracy**: `sum(correct) / sum(total)` across those sessions. With no answers it is 0.
  This is a practice accuracy, not a population percentile.
- **Best**: highest single-session score for that skill.
- **Minutes**: sum of session minutes (`durationSeconds / 60` rounded, minimum 1, for
  fit-test rows).
- **Recent**: average accuracy of the three most recent sessions for that skill.
- Skills with no sessions are left out of the trained list rather than given a score.

Domain keys used by live fit-test rows are mapped to local skill ids (`processing-speed`
→ `thinking-speed`, `cognitive-flexibility` → `mental-flexibility`,
`quantitative-reasoning` → `number-skills`).

## 3. Streaks, days and time zones

Source: `computeMetrics`, `startOfDayInTz`, `dayKeyInTz` in `src/store.jsx`.

- A training day is a calendar day (in the time zone saved in setup) that has at least one
  saved session. Days are counted once, however many sessions they hold.
- **Longest streak**: the longest run of consecutive training days ever recorded.
- **Current streak**: the run of consecutive training days ending today. If there is no
  session today, a run ending yesterday still counts; anything older resets the current
  streak to 0. This is why the streak card shows "Keep it going today" on a day with no
  session yet.
- Without a saved time zone the device clock's local day is used.

## 4. Player level (Home)

Source: `computeMetrics` in `src/store.jsx`.

`points = daysTrained × 10 + skillsTrained × 8 + records × 5`, where:

- `daysTrained` = number of distinct training days;
- `skillsTrained` = number of distinct skills with at least one session;
- `records` = number of personal bests beaten (see section 1).

Level thresholds:

| Level | Name | Minimum points |
|---|---|---|
| 1 | Newcomer | 0 |
| 2 | Finding a rhythm | 50 |
| 3 | Building habits | 120 |
| 4 | Steady trainer | 240 |
| 5 | Mindsmith | 400 |
| 6 | Veteran | 700 |
| 7 | Master trainer | 1100 |

The progress bar uses `points / 100` within the current step (visual only). Game points do
not raise this level. It is an engagement and consistency indicator for this app only.

## 5. Daily plan

Source: `buildPlan` in `src/store.jsx`.

- Six items per day: five drills and one lesson (when an unread lesson exists).
- Order: focus-area skills first, then trained skills from lowest accuracy upward, then
  untrained skills rotated by day number. Personalize answers break ties and lift drills
  in preferred skills/engines.
- Each drill is 2–3 minutes and the lesson is 3 minutes; the daily goal (5–180 min) and
  session length (3–45 min) settings are clamped with `clampNum`.
- An item is marked done when a session for that drill is saved today, or the lesson key is
  in `lessonsDone`. The plan is stored with its date, so it stays fixed for the day and the
  day closes when all six items are done.
- Reasons printed with each item are generated from the player's own numbers (for example
  "X is your lowest skill right now — 64% over 3 sessions").

## 6. Challenges

Source: `challengeState` in `src/store.jsx`; targets and rules in `CHALLENGES` in
`src/data.js`.

- Four active challenges: two daily (today's sessions) and two weekly (sessions since
  local midnight six days ago, i.e. a rolling 7-day window).
- `best` = highest session score for the challenge's exercise inside the window.
- `met` = at least one session in the window and `best ≥ target`.
- `progress = min(1, best / target)`.
- Targets are fixed app goals chosen for these exercises; they are not normed ability
  levels. The challenge board shows only the signed-in player's own scores. There is no
  leaderboard or podium, and the app does not invent other players.

## 7. Trophies

Source: `awardTrophies` in `src/store.jsx`; `ACHIEVEMENTS` in `src/data.js`.

- 15 trophies. Each is checked after a session is saved and awarded once with a timestamp
  in `data.trophies`.
- Each check reads only real summary fields from `computeMetrics`:
  sessions, currentStreak, bestAccuracy, reactionMs, domainMastery (any skill with at least
  5 sessions and at least 80% accuracy), reviews, lessonsDone, challenges (`met`),
  quickHands and sharpSession (median answer time with at least 80% accuracy), and records.
- The `challenge-met` trophy replaces the earlier "Podium" trophy, which relied on a
  position that does not exist in the app. It now fires when any active challenge target
  is met.

## 8. Fit test baseline (brain profile)

Source: `FitTestPage` in `src/extraPages.jsx`; `computeMetrics` / `buildPlan` consume the
saved focus and profile.

- Three games at level 3, 12 trials each: Flow Shift (rule switch, flexibility), Number
  Quest (mental math, number skills), Pattern Recall (memory matrix, working memory).
- Each game's percentage is `round(accuracy × 100)` where `accuracy` is the engine's own
  `correct / total` for that run.
- Brain profile snapshot: `overall = round(((memory + flexibility + math) / 3) × 100)` from
  the three accuracies; `memory`, `flexibility` and `math` are each `round(accuracy × 100)`.
  These are three in-app accuracy percentages, not a validated IQ, brain age or clinical
  score.
- Fit-test runs are also saved in `tests['fit-test']` and `fitTest.history`; the player is
  asked to guess their strongest game before seeing scores (kept as a self-check).

## 9. Timed tests

Source: `TrailMakingPage`, `SpanTestPage`, `DigitSymbolTestPage`, `TestsReportPage` in
`src/extraPages.jsx`.

### Trail Making (parts A and B)

- 20 targets. Part A taps 1–20 in order; part B alternates 1, A, 2, B … 10, J.
- **Score** = elapsed seconds from the first correct tap to the last, rounded to 0.1 s
  (`Math.max(1, ms) / 1000`). Lower is faster. A wrong tap adds a mistake but does not stop
  the clock; the next correct target still counts.
- Accuracy = `(20 − mistakes) / 20`; median reaction per tile = `ms / 20`.

### Digit span (forward and reverse)

- Starts at 3 digits; each correct round adds one digit, up to 10. One failed round ends
  the run.
- **Score** = longest digit span correctly recalled (`best`). Forward and reverse are saved
  separately (`digit-span-forward`, `digit-span-backward`).
- `itemCount` = completed rounds excluding the failed round. The live save rule sets
  accuracy and confidence to 1 and median reaction time to 0; the meaningful number is the
  span.

### Digit symbol coding

- 20 digits, each mapped to one of nine symbols (fixed key on screen). Mistakes are counted
  but do not stop the run.
- **Score** = cells coded per minute = `round((20 / max(0.1, seconds)) × 60)`.
- Accuracy = `round(((20 − mistakes) / 20) × 100) / 100`.
- Median reaction time per cell = `round(seconds × 1000 / 20)`; `msPerCell` stores
  `round(ms / 20)`.

### Test report

- Each test keeps every run, newest first, in `data.tests`.
- The report uses runs from the last 365 days. Trail Making runs are stored in seconds, so
  the report converts each to points with `round(6000 / max(0.1, seconds))` (faster time
  gives more points) before averaging with the other tests in the same area. Span and digit
  symbol scores are averaged as stored.
- Areas use the live domain keys (`processing-speed`, `working-memory`,
  `cognitive-flexibility`, `quantitative-reasoning`) mapped to readable names. The two
  highest area averages are labelled strongest and the two lowest are labelled to monitor.

## 10. Flashcards (spaced repetition)

Source: `scheduleCard`, `intervalLabel` in `src/store.jsx`; `reviewCard` in the store.

- Each card keeps `reps`, `interval` in days, `ease` (starts at 2.5), `due` and `last`.
- **Again**: interval 0 (due in 10 minutes), ease −0.2 (minimum 1.3).
- **Hard**: interval grows ×1.2 (minimum 1 day once previously reviewed), ease −0.15.
- **Good**: interval grows ×ease (minimum 1 day once previously reviewed); first review = 1 day.
- **Easy**: interval grows ×ease×1.3 (minimum 2 days once reviewed; first review = 3 days),
  ease +0.15.
- Each rating is logged in `reviews` with the interval before and after. A card is due when
  its due time is now or in the past. This is a simplified SM-2-style scheduler, not a
  validated learning algorithm.

## 11. What the numbers do not claim

- No IQ score, IQ change, brain age, clinical diagnosis, medical outcome, dementia
  prevention claim, or "clinically proven" claim is made anywhere in the app.
- No score is compared with a norm group or with other players. There are no invented
  leaderboards, rankings or podium positions.
- Scores measure performance on the specific tasks in this app at the time they were
  played. Improvement on a drill is practice on that drill; effects in daily life are not
  measured here.
- The brain notes and articles are general educational summaries, not medical advice.
  Anyone worried about attention, memory or thinking should speak with a qualified
  clinician.
- Trophy descriptions and thresholds use only summary fields calculated from real saved
  sessions (guarded by `src/science.test.js`).


## 12. Phase 4 additions — adaptive recommendations and analytics

The score rules above did not change. Phase 4 adds two layers on top of saved sessions:

- **Adaptive daily recommendations** (`src/personalization.js`, `docs/PERSONALIZATION.md`): skill priority from recent accuracy, trend, days since practice, goal focus and exposure; exercise choice that avoids today's repeats, recent plays, over-used exercises and repeated engines; a starting-level rule that steps up after three strong sessions, steps down after repeated struggle, and holds when today's measured training load is high. Every step explains its reason on Workouts and in the workout summary.
- **Analytics dashboard** (`src/analytics.js`, `docs/ANALYTICS.md`): totals, weekly and monthly summaries, per-skill accuracy and response-time trends, consistency calendar, personal bests, difficulty progression, program before-and-after comparisons and next-session suggestions. All values come from saved records; missing data shows an empty state, not a score.

Neither layer changes the meaning of a score: they organise and describe in-app practice only. They make no IQ, brain-age, clinical or real-world transfer claim.


## 12-skill assessment scoring (Phase 5 Batch 1)

This is an in-app performance check, not a clinical or IQ score.

- Each skill has one exercise in the short check and two in the extended check, all at fixed level 3.
- Per skill accuracy = total correct ÷ total trials over the skill's exercise(s).
- Per skill response time = median of the exercise median response times (ms), ignoring missing values.
- Overall accuracy = total correct ÷ total trials over all exercises.
- Overall response time = median across all exercises with a response time.
- Differences against the previous check: accuracy in percentage points; response time in milliseconds (negative = faster).
- Focus areas = the two skills with the lowest accuracy in the latest check.
- Reassessment interval = 28 days.
- Details: `docs/ASSESSMENT.md`.
