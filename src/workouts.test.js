import { describe, expect, it } from 'vitest';
import { GAMES, GAME_MAP } from './data.js';
import {
  buildDailyWorkout, buildPlanWorkout, buildProgramWorkout, buildProgramAssessmentSteps,
  makeActiveWorkout, makeHistoryRecord, summarizeAssessment, targetStepsForLength, gameLevel,
  rankSkills, currentDateKey,
} from './workouts.js';
import { PROGRAM_MAP } from './programs.js';

const NOW = new Date('2026-12-24T10:00:00Z');

function baseData(over = {}) {
  return {
    sessions: [],
    gameStats: {},
    settings: { dailyGoal: 20, sessionLength: 8 },
    setup: { done: true, startLevel: 3, timezone: 'UTC' },
    focus: [],
    plan: null,
    ...over,
  };
}

function session(slug, skill, { correct = 6, total = 12, date = NOW.toISOString() } = {}) {
  return { id: 's' + Math.random().toString(36).slice(2), gameSlug: slug, skill, correct, total, date };
}

describe('workout sizing and levels', () => {
  it('fits more exercises into a longer session', () => {
    expect(targetStepsForLength(3)).toBe(3);
    expect(targetStepsForLength(4)).toBe(3);
    expect(targetStepsForLength(5)).toBe(4);
    expect(targetStepsForLength(8)).toBe(4);
    expect(targetStepsForLength(9)).toBe(4);
    expect(targetStepsForLength(10)).toBe(5);
    expect(targetStepsForLength(14)).toBe(5);
    expect(targetStepsForLength(15)).toBe(6);
    expect(targetStepsForLength(45)).toBe(6);
    expect(targetStepsForLength('bad')).toBe(4);
  });

  it('opens each game at its own best level, else the setup starting level', () => {
    expect(gameLevel(baseData(), 'mental-math')).toBe(3);
    expect(gameLevel(baseData({ gameStats: { 'mental-math': { bestLevel: 6 } } }), 'mental-math')).toBe(6);
    expect(gameLevel(baseData({ setup: { startLevel: 2 } }), 'mental-math')).toBe(2);
    expect(gameLevel(baseData({ gameStats: { 'mental-math': { bestLevel: 99 } } }), 'mental-math')).toBe(10);
  });

  it('gives a date key in the saved time zone', () => {
    expect(currentDateKey(new Date('2026-12-24T23:30:00Z'), 'UTC')).toBe('2026-12-24');
    expect(currentDateKey(new Date('2026-12-24T23:30:00Z'), 'Asia/Tokyo')).toBe('2026-12-25');
  });
});

describe('daily workout builder', () => {
  it('builds a balanced set with unique exercises and different skills', () => {
    const w = buildDailyWorkout(baseData(), NOW);
    expect(w.steps).toHaveLength(4);
    expect(w.date).toBe('2026-12-24');
    expect(new Set(w.steps.map((s) => s.slug)).size).toBe(w.steps.length);
    expect(new Set(w.steps.map((s) => s.skill)).size).toBe(w.steps.length);
    for (const step of w.steps) {
      expect(GAME_MAP[step.slug]).toBeTruthy();
      expect(step.level).toBeGreaterThanOrEqual(1);
      expect(step.reason).toMatch(/no sessions yet|at \d+%|not trained/);
    }
    expect(w.totalMinutes).toBe(w.steps.reduce((a, s) => a + s.minutes, 0));
  });

  it('changes the number of exercises with the session length setting', () => {
    expect(buildDailyWorkout(baseData({ settings: { sessionLength: 3 } }), NOW).steps).toHaveLength(3);
    expect(buildDailyWorkout(baseData({ settings: { sessionLength: 8 } }), NOW).steps).toHaveLength(4);
    expect(buildDailyWorkout(baseData({ settings: { sessionLength: 14 } }), NOW).steps).toHaveLength(5);
    expect(buildDailyWorkout(baseData({ settings: { sessionLength: 15 } }), NOW).steps).toHaveLength(6);
    expect(buildDailyWorkout(baseData({ settings: { sessionLength: 30 } }), NOW).steps).toHaveLength(6);
  });

  it('uses sleep/movement and preferred weekly days to adjust the daily workout size', () => {
    const standard = buildDailyWorkout(baseData({ settings: { dailyGoal: 20, sessionLength: 15 } }), NOW);
    const lighter = buildDailyWorkout(baseData({
      settings: { dailyGoal: 20, sessionLength: 15 },
      personalize: { sleep: '4 hours or less', movement: 'A few times per week' },
    }), NOW);
    expect(standard.targetSteps).toBe(6);
    expect(lighter.targetSteps).toBe(5);
    expect(lighter.steps.length).toBeLessThan(standard.steps.length);

    const shortStandard = buildDailyWorkout(baseData({ settings: { dailyGoal: 20, sessionLength: 3 } }), NOW);
    const threeDays = buildDailyWorkout(baseData({
      settings: { dailyGoal: 20, sessionLength: 3 },
      personalize: { days: '3 days a week' },
    }), NOW);
    expect(shortStandard.targetSteps).toBe(3);
    expect(threeDays.targetSteps).toBe(4);
  });

  it('puts a weak skill in the set and picks an exercise not already played today', () => {
    const attentionGames = GAMES.filter((g) => g.skill === 'attention');
    const avoid = 'go-no-go';
    const playedToday = attentionGames.filter((g) => g.slug !== avoid).map((g) => session(g.slug, 'attention', { correct: 0, total: 12 }));
    const data = baseData({ sessions: playedToday, focus: ['working-memory'] });
    const ranked = rankSkills(data, NOW);
    expect(ranked[0].id).toBe('working-memory');
    expect(ranked[1].id).toBe('attention');
    const w = buildDailyWorkout(data, NOW);
    const attentionStep = w.steps.find((s) => s.skill === 'attention');
    expect(attentionStep).toBeTruthy();
    expect(attentionStep.slug).toBe(avoid);
    expect(w.steps.some((s) => s.skill === 'working-memory')).toBe(true);
    expect(attentionStep.reason).toMatch(/0%/);
  });

  it('returns the same set for the same day and a different order on another day', () => {
    const a = buildDailyWorkout(baseData(), NOW);
    const b = buildDailyWorkout(baseData(), NOW);
    expect(a.steps.map((s) => s.slug)).toEqual(b.steps.map((s) => s.slug));
    const tomorrow = buildDailyWorkout(baseData(), new Date('2026-12-25T10:00:00Z'));
    expect(tomorrow.steps.map((s) => s.slug)).not.toEqual(a.steps.map((s) => s.slug));
  });

  it('uses the game best level for each step', () => {
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 7 } }, sessions: [session('mental-math', 'number-skills', { correct: 0 })] });
    const w = buildDailyWorkout(data, NOW);
    const math = w.steps.find((s) => s.slug === 'mental-math');
    if (math) expect(math.level).toBe(7);
    // Even if the picker chose another number-skills game, the plan builder honours the saved level.
    const plan = buildPlanWorkout(baseData({ plan: { date: '2026-12-24', items: [{ type: 'drill', slug: 'mental-math', minutes: 2, reason: 'Lowest skill.' }] }, gameStats: { 'mental-math': { bestLevel: 7 } } }), NOW);
    expect(plan.steps[0].level).toBe(7);
  });
});

describe('plan workout builder', () => {
  const data = baseData({
    plan: {
      date: '2026-12-24',
      items: [
        { type: 'drill', slug: 'mental-math', minutes: 2, reason: 'Reason A' },
        { type: 'learn', lessonKey: 'c1:0', label: 'Lesson', minutes: 3 },
        { type: 'drill', slug: 'memory-matrix', minutes: 2, reason: 'Reason B' },
        { type: 'drill', slug: 'mental-math', minutes: 2, reason: 'Duplicate' },
      ],
    },
  });

  it("runs every drill in today's plan in order and leaves the lesson out", () => {
    const w = buildPlanWorkout(data, NOW);
    expect(w.source).toBe('plan');
    expect(w.steps.map((s) => s.slug)).toEqual(['mental-math', 'memory-matrix']);
    expect(w.steps[0].reason).toBe('Reason A');
    expect(w.steps[1].reason).toBe('Reason B');
    expect(w.steps.every((s) => s.reason !== 'Duplicate')).toBe(true);
    expect(w.totalMinutes).toBe(4);
  });

  it('falls back to the daily workout when the plan is missing or from another day', () => {
    const fallback = buildPlanWorkout(baseData({ plan: { date: '2026-12-20', items: [{ type: 'drill', slug: 'mental-math' }] } }), NOW);
    expect(fallback.source).toBe('plan');
    expect(fallback.steps.length).toBeGreaterThan(0);
    expect(fallback.steps.some((s) => s.slug === 'mental-math')).toBe(false);
  });
});

describe('program workouts and assessments', () => {
  const program = PROGRAM_MAP['memory-foundations'];

  it('builds a session from real exercises at the difficulty level and raises the level later', () => {
    const s0 = buildProgramWorkout(program, 0, 'standard', baseData());
    const s4 = buildProgramWorkout(program, 4, 'standard', baseData());
    expect(s0.steps).toHaveLength(3);
    expect(s0.steps.every((s) => s.level === 3 && GAME_MAP[s.slug])).toBe(true);
    expect(s4.steps.every((s) => s.level === 4)).toBe(true);
    expect(buildProgramWorkout(program, 0, 'foundation', baseData()).steps[0].level).toBe(2);
    expect(buildProgramWorkout(program, 0, 'advanced', baseData()).steps[0].level).toBe(5);
    expect(s0.source).toBe('program');
    expect(s0.programId).toBe('memory-foundations');
  });

  it('builds the pre and post assessments from the same fixed-level exercises', () => {
    const pre = buildProgramAssessmentSteps(program, 'pre', 'standard', baseData());
    const post = buildProgramAssessmentSteps(program, 'post', 'standard', baseData());
    expect(pre.map((s) => s.slug)).toEqual(program.assessment.pre);
    expect(post.map((s) => s.slug)).toEqual(program.assessment.post);
    expect(post.map((s) => s.slug)).toEqual(pre.map((s) => s.slug));
    expect(pre.every((s) => s.level === 3)).toBe(true);
    expect(buildProgramAssessmentSteps(program, 'pre', 'foundation', baseData()).every((s) => s.level === 2)).toBe(true);
  });
});

describe('active workout, history and assessment records', () => {
  const steps = buildDailyWorkout(baseData(), NOW).steps;

  it('creates pending steps and sums finished steps into a history record', () => {
    const active = makeActiveWorkout({ kind: 'workout', source: 'daily', title: 'Test workout', steps }, NOW);
    expect(active.steps.every((s) => s.status === 'pending' && s.result === null)).toBe(true);
    expect(active.currentIndex).toBe(0);
    const doneSteps = active.steps.map((s, i) => (i === 0
      ? { ...s, status: 'done', result: { score: 30, accuracy: 0.75, correct: 9, total: 12, level: 4, finalLevel: 4, medianMs: 700, minutes: 2 } }
      : i === 1
        ? { ...s, status: 'done', result: { score: 20, accuracy: 0.5, correct: 6, total: 12, level: 3, finalLevel: 3, medianMs: 800, minutes: 2 } }
        : { ...s, status: 'skipped' }));
    const rec = makeHistoryRecord({ ...active, steps: doneSteps }, 'partial', NOW);
    expect(rec.status).toBe('partial');
    expect(rec.doneCount).toBe(2);
    expect(rec.totalSteps).toBe(4);
    expect(rec.totalScore).toBe(50);
    expect(rec.totalCorrect).toBe(15);
    expect(rec.totalTrials).toBe(24);
    expect(rec.accuracy).toBeCloseTo(15 / 24);
    expect(rec.minutes).toBe(4);
    expect(rec.steps[2].status).toBe('skipped');
    expect(rec.steps[2].result).toBeNull();
  });

  it('sums assessment steps into one accuracy and score', () => {
    const doneSteps = steps.slice(0, 3).map((s, i) => ({
      ...s,
      status: 'done',
      result: { score: (i + 1) * 10, accuracy: 0.5 + i * 0.1, correct: 6 + i, total: 12, minutes: 2 },
    }));
    const res = summarizeAssessment(doneSteps, NOW);
    expect(res.games).toHaveLength(3);
    expect(res.score).toBe(60);
    expect(res.correct).toBe(21);
    expect(res.total).toBe(36);
    expect(res.accuracy).toBeCloseTo(21 / 36);
    expect(res.date).toBe(NOW.toISOString());
  });
});
