# Personalisation and difficulty algorithms

Source: `src/personalization.js` (pure functions), used by `buildDailyWorkout` in
`src/workouts.js`, the Workouts page, the workout summary and Analytics. Tests:
`src/personalization.test.js` (27 cases) and `src/workouts.test.js`.

All inputs come from saved sessions, game stats, program records, tests and setup
answers. Nothing is estimated for a user who has no data. The weights are product
heuristics that decide **what to practise next**. They are not scientific
measurements and do not claim to predict real-world ability.

## 1. Session normalisation

Each saved session is read into a common shape:

- `skill` = mapped skill id (`primaryDomain` aliases mapped: `cognitive-flexibility` →
  `mental-flexibility`, `quantitative-reasoning` → `number-skills`,
  `processing-speed` → `thinking-speed`).
- `accuracy` = `correct / total` when totals exist, else stored `accuracy`.
- `medianMs` = stored `medianMs` or `medianReactionMs` (0 means not timed).
- `minutes` = stored `minutes`, else `durationSeconds / 60`, minimum 1.
- Date = `completedAt` or `date`, parsed to milliseconds.

Fit-test rows are included in skill profiles because they are real performance
rows. They never change an exercise personal best (`SCORING.md`).

## 2. Skill profile (`skillProfile`)

For each of the 12 skills, sessions are sorted newest first.

- **Overall accuracy** = total correct / total trials across all sessions in the skill.
- **Recent accuracy** = mean accuracy of the newest up to 3 sessions.
- **Earlier accuracy** = mean accuracy of the next up to 3 sessions.
- **Trend** = recent − earlier. `null` until both groups have at least one session.
- **Response time** = mean of timed `medianMs` values in the recent group, and the
  same for the earlier group. Response time is not compared across different
  exercises as if it were one score; it is shown per skill and labelled as typical
  response time on timed exercises.
- **Days since** = whole days since the newest session in that skill.
- **Status** (from recent accuracy, or overall when there is one session):
  - `untrained`: no sessions.
  - `needs-practice`: recent accuracy below 60%.
  - `strong`: at least 2 sessions and recent accuracy at or above 80%.
  - `building`: everything else (60–80%, or one session).

Fit-test tasks can be practice rows too, so a single strong fit-test row does not
mark a skill `strong` unless accuracy is ≥80% and there are at least 2 sessions.

## 3. Skill priority (`rankSkillsPersonalized`)

Priority decides the order skills enter the daily workout. Highest first:

```
priority = (1 - recentAccuracy) * 2.0        accuracy gap, untrained uses 0.5
         + min(14, daysSince or 10) / 14 * 1.0   time since last practice
         + clamp(-trend, -0.3, 0.3) * 1.5      falling recent accuracy
         + (focus skill ? 0.45 : 0)            user-selected goal
         + (sessions = 0 ? 0.20 : sessions < 2 ? 0.10 : 0)   low exposure
```

Ties keep the fixed skill order from `data.js`. What each term does:

- **Accuracy gap**: weaker recent accuracy raises priority; 0% adds 2.0, 50% adds
  1.0, 100% adds 0.
- **Recency**: never-trained skills use 10 days (0.71). A skill trained today adds
  0; 7 days adds 0.5; 14 or more days adds the cap of 1.0.
- **Trend**: a fall of 10 accuracy points adds 0.15; the term is capped at ±0.3
  so one noisy session cannot dominate. A rising trend lowers priority slightly.
- **Goal**: each skill selected in setup goals (saved in `focus`) adds 0.45.
- **Exposure**: a skill with no sessions adds 0.2; one session adds 0.1.

## 4. Exercise choice (`chooseExerciseForSkill`)

One exercise is chosen per skill in priority order. Candidates are exercises for
that skill, minus exercises already in this workout and minus excluded slugs.

```
score = -6                      if already played today
        -1.2                    if played in the last 2 days
        + min(30, daysSince) * 0.05   otherwise (up to +1.5)
        - min(10, lifetimeSessions) * 0.08   (up to -0.8)
        - 2.5                    if an earlier step in this workout uses the same engine
        + hash(dateKey | slug) * 0.9         deterministic daily tie-break
```

- A game played earlier today is strongly avoided. If every exercise for a skill
  was played today, the least-recently played one is still returned (with
  `avoidedToday: true`) so the workout is never empty.
- The engine penalty spreads the workout across different game types.
- The daily hash makes the set stable for one day and different the next day.
  The same input always returns the same set.

## 5. Difficulty recommendation (`recommendDifficulty`)

The starting level for each exercise is its saved best level, else the setup start
level (`baseLevel`). Only the last 5 saved sessions of that same exercise are
used (fit-test rows excluded).

| Rule | Condition | Result |
|---|---|---|
| Step down | Last 2 sessions both under 50% accuracy, or last 3 average under 50% | `max(1, base − 1)` and reason says the level is lower to rebuild accuracy |
| Step up | At least 3 recent sessions, every one ≥75% and their average ≥80%, base < 10, and today's training load is not **high** | `min(10, base + 1)` and reason says one level higher |
| Hold | Anything else, including a blocked step-up because load is high | `base` |

Triggers are evaluated in that order: step down first, then step up. The level
never changes by more than 1 per recommendation and never leaves 1–10. Inside a
session, the engine's own two-in-a-row scorer still adjusts the live level as
before (`SCORING.md`).

## 6. Training load ("fatigue") indicator (`fatigueProfile`)

Only measurable training load is used. There are no biometric sensors and this is
not a medical measure.

- `sessionsToday` and `minutesToday` in the user's saved time zone.
- `moderate`: 4+ sessions today or 30+ minutes today.
- `high`: 8+ sessions today or 60+ minutes today.
- `fresh`: otherwise.

Effect on recommendations:

- `high` blocks a step-up (the level holds) and the reason says so.
- `moderate` is reported as normal load; a step-up still needs strong recent
  accuracy in that exercise.
- Fatigue never forces a step-down on its own, so a bad day is not treated as a
  loss of skill.

## 7. Consistency (`consistencyProfile`)

Active days are distinct calendar days with at least one session in the saved time
zone. The engine returns active days and sessions in the last 7 and 14 days,
minutes in those windows, the current run of consecutive days (ending today or
yesterday), and `daysCovered14` = active days / 14. Consistency is shown as
context on Workouts and Analytics. It does not directly change skill priority.

## 8. Why reasons (`skillReason` + difficulty reason)

Every recommended step gets one sentence that combines:

1. The skill's real recent accuracy and session count.
2. A reason for its position: trend drop, days since practice, under 60%
   ("needs practice"), a stronger skill kept fresh, or "no sessions yet".
3. The difficulty decision: first session, level held, step down to rebuild,
   step up after three strong sessions, or held because load is high.

Examples (real output shapes):

- "Working Memory has no sessions yet. A first short drill gives you a real starting point. First session here, so it opens at level 3."
- "Attention is at 50% in your recent sessions (4 total). That is 25 points below your earlier sessions, so it moves up the list. Recent accuracy here is 50% over 3 sessions. The level stays at 3."
- "Number Skills is at 92% in your recent sessions (6 total). It is one of your stronger skills... You scored 92% or better in your last 3 sessions here. This drill opens one level higher, at level 5."

## 9. Avoid repetitive workouts

- No exercise repeats inside one workout.
- No skill repeats while unfilled skills remain (up to 12 skills).
- Exercises played today are penalised by −6, and exercises from the last two days
  by −1.2; lifetime exposures add a small penalty.
- An engine already used in the workout adds −2.5.
- The daily hash varies the pick from day to day.
- The daily workout is deterministic for a given day and data, so the list does
  not change while the user looks at it.

## 10. Next sessions

`nextSessionSuggestions(data, now, limit)` returns the top recommended steps after
a workout is saved. It is used on the workout summary card and on Analytics. It
uses the same engine, so a just-finished exercise is penalised as "played today"
and the next suggestion moves to another skill or exercise.

## 11. Limits and honesty

- The weights are hand-tuned product choices, not learned parameters. They were
  chosen for intuitive behaviour and tested for stability, not fitted to outcome
  data.
- Accuracy is binary correct/total. Response time is only used as a displayed
  trend and a tie-in note, not as a hidden multiplier on skill priority.
- No model predicts intelligence, dementia, ADHD, brain age or clinical status.
- A user with no sessions gets a balanced starting set and clear "no sessions yet"
  reasons. No fake history is created.
