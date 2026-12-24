# Analytics dashboard — formulas and data sources

Source: `src/analytics.js` (`buildAnalyticsReport`, `speedChangeText`) and
`AnalyticsPage` in `src/pages.jsx`. Tests: `src/analytics.test.js` (8 cases).
Everything here is calculated in the browser from the signed-in user's saved
progress document. The Premium "Advanced insights" card remains server-calculated
through `GET /api/premium/insights` (see `worker/src/insights.js`).

No number is estimated, back-filled or invented. A missing period shows an empty
state, not a zero that pretends to be a score.

## Data used

- `data.sessions`: every saved session, including fit-test rows (mapped to local
  skill ids with the same aliases as `personalization.js`). Fields used: correct,
  total/trials, accuracy, medianMs/medianReactionMs, minutes/durationSeconds,
  score/rawScore, level/endingDifficulty, gameSlug, primaryDomain/skill, date.
- `data.gameStats`: best score, sessions count and best level per exercise.
- `data.programs`: saved baseline and final assessment accuracy and score.
- `data.fitTest.history`: dates of baseline checks.
- `data.setup.timezone`: calendar days, weeks and months use the saved time zone.

Future-dated rows are ignored. Sessions with no parseable date are ignored in
time-based views (they still count in totals only if they were parsed — the
report filters to parsed dates <= now).

## Metrics

### Totals and summaries

- **All-time accuracy** = sum of correct / sum of trials across parsed sessions.
  Null when there are no trials.
- **Best score** = highest of saved session score/rawScore and `gameStats.best`.
- **Last 7 days / last 30 days**: sessions with date >= now − 7 or 30 days.
  Compared with the 7 or 30 days immediately before that window.
- **Accuracy delta** = recent window accuracy − previous window accuracy, in
  percentage points. Null if either window has no trials.
- **Typical response** = median of `medianMs` values in the window; delta is
  shown in milliseconds and as "faster/slower than before". Only timed sessions
  contribute.
- **Top skill** = skill with the most sessions in the window.

### Skill trends

For each of the 12 skills:

- Sessions, overall accuracy, recent (newest 3) and earlier (next 3) accuracy,
  trend in percentage points, status (`needs-practice`/`building`/`strong`).
- Typical response time = mean of recent timed median reaction times;
  `speedDeltaPct` = (recent − earlier) / earlier × 100. Negative means faster.
- Relative speed = skill response time / average response time of all skills
  with timed sessions. Shown only as context, not as a score.
- Best score and highest level reached in the skill.

Strengths = three trained skills with the highest recent accuracy (overall
accuracy if only one session). Improvement areas = three trained skills with the
lowest recent accuracy. Untrained skills are not listed as strengths or
weaknesses.

### Weekly and monthly trends

- Weekly buckets start on Monday in the saved time zone. The chart shows the last
  8 calendar weeks including the current one. Empty weeks show "—" and 0 sessions.
- Monthly buckets are calendar months in the saved time zone, last 6 months
  including the current one.
- Each bucket reports sessions, minutes, accuracy (by trials), median response
  time and active days.

### Consistency and training calendar

- Active days are distinct days with at least one session.
- 12-week calendar: 84 day cells ending today. Each cell stores real sessions,
  minutes, accuracy and a level 0–3 for colour:
  - 0 = no sessions
  - 1 = 1–2 sessions
  - 2 = 3–4 sessions
  - 3 = 5 or more sessions
- The current streak follows the same rule as `SCORING.md`: consecutive active
  days ending today or yesterday.
- The load indicator (`fresh`, `moderate`, `high`) is the same measurable
  sessions/minutes-today indicator described in `docs/PERSONALIZATION.md`. It is
  not a medical or physiological measure.

### Personal bests

Built from `gameStats` entries that match a real exercise:
best score, times played, top level, and average session accuracy computed from
the user's own saved sessions for that exercise. Sorted by best score; the page
shows the top 12 and says so.

### Difficulty progression

Uses parsed sessions that have a saved level above 0, newest first:

- `recentAverage` = mean level of the newest 5.
- `previousAverage` = mean level of the 5 before those.
- `delta` = recent − previous.
- `enoughData` = true only when both groups have at least 3 sessions. Otherwise
  the page says there is not enough data and shows the highest level only.

### Program before-and-after

For each enrolled program that has both a saved initial and final assessment:
pre accuracy, post accuracy, change in percentage points, pre and post score, and
completion date. Incomplete programs are left out. No comparison is built from
anything except the stored assessments.

### Baseline reassessment

`reassessmentStatus` reads `fitTest.history`:

- Never taken → due, with a prompt to take the three-exercise baseline check.
- Last taken 14 or more days ago → due, with the number of days since.
- Otherwise → shows days since and days until the suggested retest
  (`RETEST_INTERVAL_DAYS = 14`).

The 14-day interval is a product suggestion for spacing practice checks, not a
clinical guideline. Results are labelled in-app performance only, not IQ,
diagnosis or brain age.

### Recommended next sessions

The top three recommendations from `nextSessionSuggestions` in
`docs/PERSONALIZATION.md`, with the same reasons as the daily workout.

## Empty states

- No sessions at all: a "No training history yet" card with links to start a
  workout or take the baseline check; every card shows its own plain message.
- No sessions this week/month: the summary card says so and does not show zeros
  as scores.
- No timed sessions: response time shows "—" or "no timed data".
- Not enough sessions for trend/difficulty: the page says more sessions are
  needed instead of comparing one session with itself.
- No finished programs: the before/after card explains how to get one.

## Limits

- Accuracy changes over short windows can be noisy. Trend comparisons need at
  least 2 sessions in a skill (3 recent vs 1–3 earlier) and are labelled "needs
  more sessions" until both windows exist.
- Calendar and weekly buckets use the saved time zone; changing it moves past
  sessions between days.
- The dashboard is not a clinical report and does not compare the user with
  other people.
- Server-side Premium insights use their own 28-day window (see
  `worker/src/insights.js`); the two cards can show different windows on purpose.
