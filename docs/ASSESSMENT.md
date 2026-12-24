# 12-skill assessment

Status: implemented in Phase 5 (Batch 1). This is an **in-app performance check**. It is not an IQ test, a clinical test, a diagnosis or a brain-age measure. Results show how the user did on these exercises on that day. They do not prove that training changes real-world ability.

## Options

| Mode | Exercises | Coverage | Conditions |
|---|---|---|---|
| Short check | 12 | One exercise for each of the 12 skills | All exercises at fixed level 3, in a fixed order |
| Extended check | 24 | Two exercises for each skill, sampled more deeply | All exercises at fixed level 3, in the same order |

Exercises are listed in `src/skillAssessments.js` (`ASSESSMENT_SKILL_EXERCISES`). The short check uses the first exercise for each skill; the extended check uses both. Every skill uses an exercise that trains that skill in the game library.

Users can stop a check at any time. A stopped check is not saved.

## Scoring

- **Per exercise:** engine returns correct answers, total trials, accuracy, score and median response time (ms). Assessment saves the drill seconds as well. When an engine does not report per-answer reaction time (memory match, for example), the check uses measured task time ÷ trials and marks `timingSource: 'task-average'`. Results show the number as response time either way.
- **Per skill:** accuracy = total correct ÷ total trials across the skill's drills. Response time = median of those drills' median response times (ignoring zero). The extended check adds the two drills per skill.
- **Overall:** accuracy = total correct ÷ total trials across all drills. Response time = median across all drills with a response time.
- Validation rejects a check that is missing a skill, has the wrong number of drills, or has invalid counts. A partial check cannot be saved as a full result.
- A fixed level (3) and fixed exercise order keep conditions consistent between checks. The checks are not timed as a whole, but response time is recorded per answer.

## Results, starting profile and recommendations

- Results show overall accuracy and median response time, plus a row for each of the 12 skills with accuracy, response time and change against the previous check.
- The starting profile names the two skills with the highest accuracy as strengths today and the two with the lowest accuracy as the starting focus.
- Suggested next exercises link one exercise for each focus skill, with a plain reason ("had your lowest accuracy in this check").
- A button saves the weakest two skills as focus areas (`data.focus`), which the personalization engine and daily workout already use.
- Each completed check also adds one session row per drill with `source: 'skill-assessment'`. These rows feed `skillProfile` (so skill accuracy, speed and trends include the check) and Analytics. They do not change game bests or records.

## History comparison and reassessment

- Every completed check is saved in `data.skillAssessments` (newest first) and syncs to the account with the rest of progress. Merge joins checks by id.
- The comparison uses the newest earlier check of the same mode. If no earlier same-mode check exists, it uses the newest earlier check of the other mode and labels that difference.
- Changes show accuracy in percentage points and response time in milliseconds ("faster" or "slower").
- Reassessment is suggested 28 days after the latest check. The check page and Analytics show the next date, days since the last check, and a "due now" state when the interval has passed.
- Selecting an older check in "Past checks" shows that check's results and its own comparison.

## Copy rules

- Call results "in-app performance checks". Do not call them IQ scores, clinical measurements, diagnoses, brain age, or scientifically validated cognitive improvement.
- The disclaimer appears on the start screen, during the check and on the result screen.
- A difference between two checks can come from practice, sleep, device, distraction or luck. The comparison shows a difference, not a proven cause.

## Testing

- Unit tests: `src/skillAssessments.test.js` (definitions cover 12 skills and 24 distinct exercises, short/extended steps, scoring, validation, starting profile, comparison, history series, reassessment timing, disclaimer copy).
- Browser tests: `e2e/assessment.spec.js` on desktop runs a full short check, saves it, reloads, runs a second short check, compares history, selects the older check, applies focus areas and checks the Analytics card. A phone test checks layout, start and exit.
- The browser test checks the cloud export for 12 saved skills, 12 source-tagged session rows, saved focus ids and two saved checks.

## Not covered

- No 12-skill normative sample, no age or population norms, no test-retest reliability study. Do not publish percentile or IQ-like scores.
- The extended check is covered by unit tests; the browser test runs two short checks.
- Audio, face-photo and 3D items are not part of the battery.
