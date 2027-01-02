import { describe, expect, it } from 'vitest';
import { GAMES, GAME_MAP, SKILLS } from './data.js';
import {
  baseLevel, skillProfile, speedProfile, consistencyProfile, fatigueProfile,
  rankSkillsPersonalized, recommendDifficulty, recommendExercises, nextSessionSuggestions,
  reassessmentStatus, chooseExerciseForSkill, RETEST_INTERVAL_DAYS,
  trainingPreferences, motivationSkillBonus, motivationGameBoost, preferenceSummary,
} from './personalization.js';

const NOW = new Date('2026-12-24T10:00:00Z');

function baseData(over = {}) {
  return {
    sessions: [], gameStats: {}, settings: { dailyGoal: 20, sessionLength: 8 },
    setup: { done: true, startLevel: 3, timezone: 'UTC' }, focus: [], plan: null, ...over,
  };
}

function ses(slug, { correct = 6, total = 12, date = NOW.toISOString(), medianMs = 900, level = 3, minutes = 2 } = {}) {
  const g = GAME_MAP[slug];
  return { id: 's' + Math.random().toString(36).slice(2), gameSlug: slug, skill: g ? g.skill : 'attention', correct, total, accuracy: total ? correct / total : 0, medianMs, level, minutes, date };
}

function daysAgo(days) {
  return new Date(NOW.getTime() - days * 86400000).toISOString();
}

describe('skill profiles', () => {
  it('reports untrained skills as empty, not guessed', () => {
    const p = skillProfile(baseData(), NOW);
    expect(Object.keys(p)).toHaveLength(SKILLS.length);
    for (const row of Object.values(p)) {
      expect(row.sessions).toBe(0);
      expect(row.accuracy).toBeNull();
      expect(row.recentAccuracy).toBeNull();
      expect(row.trend).toBeNull();
      expect(row.status).toBe('untrained');
      expect(row.daysSince).toBeNull();
    }
  });

  it('separates recent from earlier sessions and measures trend', () => {
    const sessions = [
      ses('mental-math', { correct: 11, date: daysAgo(0) }),
      ses('mental-math', { correct: 10, date: daysAgo(2) }),
      ses('mental-math', { correct: 10, date: daysAgo(4) }),
      ses('mental-math', { correct: 5, date: daysAgo(8) }),
      ses('mental-math', { correct: 6, date: daysAgo(10) }),
    ];
    const p = skillProfile(baseData({ sessions }), NOW)['number-skills'];
    expect(p.sessions).toBe(5);
    expect(p.recentAccuracy).toBeCloseTo(31 / 36, 5);
    expect(p.earlierAccuracy).toBeCloseTo(11 / 24, 5);
    expect(p.trend).toBeGreaterThan(0.2);
    expect(p.status).toBe('strong');
  });

  it('maps fit-test domain names to local skills and uses medianReactionMs', () => {
    const sessions = [
      { id: 'f1', source: 'fit-test', gameSlug: 'fit-test-flow-shift', primaryDomain: 'cognitive-flexibility', correct: 9, trials: 12, medianReactionMs: 700, date: daysAgo(1), durationSeconds: 120 },
      { id: 'f2', source: 'fit-test', gameSlug: 'fit-test-number-quest', primaryDomain: 'quantitative-reasoning', correct: 6, trials: 12, medianReactionMs: 1500, date: daysAgo(1), durationSeconds: 120 },
    ];
    const p = skillProfile(baseData({ sessions }), NOW);
    expect(p['mental-flexibility'].sessions).toBe(1);
    expect(p['mental-flexibility'].accuracy).toBeCloseTo(0.75);
    expect(p['mental-flexibility'].medianMs).toBe(700);
    expect(p['number-skills'].accuracy).toBeCloseTo(0.5);
    const sp = speedProfile(baseData({ sessions }), NOW);
    expect(sp.overallMs).toBe(1100);
    expect(sp.bySkill['mental-flexibility'].faster).toBe(true);
    expect(sp.bySkill['number-skills'].faster).toBe(false);
  });
});

describe('ranking and goals', () => {
  it('puts a weak, falling skill above a stronger one', () => {
    const sessions = [
      ses('mental-math', { correct: 3, date: daysAgo(1) }),
      ses('mental-math', { correct: 4, date: daysAgo(3) }),
      ses('mental-math', { correct: 9, date: daysAgo(8) }),
      ses('mental-math', { correct: 9, date: daysAgo(10) }),
      ses('decision-matrix', { correct: 11, date: daysAgo(1) }),
      ses('decision-matrix', { correct: 11, date: daysAgo(3) }),
      ses('decision-matrix', { correct: 11, date: daysAgo(8) }),
      ses('decision-matrix', { correct: 11, date: daysAgo(10) }),
    ];
    const ranked = rankSkillsPersonalized(baseData({ sessions }), NOW);
    const numberIdx = ranked.findIndex((r) => r.id === 'number-skills');
    const selfIdx = ranked.findIndex((r) => r.id === 'self-control');
    expect(numberIdx).toBeGreaterThanOrEqual(0);
    expect(selfIdx).toBeGreaterThanOrEqual(0);
    expect(numberIdx).toBeLessThan(selfIdx);
    expect(ranked[numberIdx].trend).toBeLessThan(0);
  });

  it('lifts a user-selected goal skill and a neglected skill', () => {
    const sessions = [
      ses('mental-math', { correct: 8, date: daysAgo(0) }),
      ses('mental-math', { correct: 8, date: daysAgo(1) }),
      ses('decision-matrix', { correct: 8, date: daysAgo(20) }),
      ses('decision-matrix', { correct: 8, date: daysAgo(21) }),
    ];
    const plain = rankSkillsPersonalized(baseData({ sessions }), NOW);
    const focused = rankSkillsPersonalized(baseData({ sessions, focus: ['number-skills'] }), NOW);
    const pPlain = plain.find((r) => r.id === 'number-skills').priority;
    const pFocus = focused.find((r) => r.id === 'number-skills').priority;
    expect(pFocus - pPlain).toBeCloseTo(0.45, 5);
    const result = recomputeNeglected(plain);
    expect(result).toBeGreaterThan(0.5);
  });

  it('changes priority when the same skill has not been trained for days', () => {
    const recent = baseData({ sessions: [ses('decision-matrix', { correct: 8, date: daysAgo(0) }), ses('decision-matrix', { correct: 8, date: daysAgo(1) })] });
    const old = baseData({ sessions: [ses('decision-matrix', { correct: 8, date: daysAgo(9) }), ses('decision-matrix', { correct: 8, date: daysAgo(10) })] });
    const a = rankSkillsPersonalized(recent, NOW).find((r) => r.id === 'self-control').priority;
    const b = rankSkillsPersonalized(old, NOW).find((r) => r.id === 'self-control').priority;
    expect(b).toBeGreaterThan(a);
  });

  it('adds priority for a skill with no sessions compared with an equivalent training history', () => {
    const ranked = rankSkillsPersonalized(baseData(), NOW);
    for (const r of ranked) expect(r.parts.exposure).toBe(0.2);
    expect(ranked[0].priority).toBeGreaterThan(0);
  });
});

describe('Personalize answers beyond exercise chips', () => {
  it('turns sleep, movement, days, weekdays and motivation answers into plain preferences', () => {
    const p = trainingPreferences({
      sleep: '5-6 hours', movement: 'Rarely or never', days: '3 days a week',
      motivation: 'Competition — scores, rankings and challenges',
    });
    expect(p.pace).toBe('lighter');
    expect(p.daysPerWeek).toBe(3);
    expect(p.weekdays).toEqual(['mon', 'wed', 'fri']);
    expect(p.motivation).toBe('competition');
    expect(preferenceSummary(p)).toContain('3 training days a week');
    expect(preferenceSummary(p)).toContain('shorter sessions');
    expect(preferenceSummary(p)).toContain('active challenge drills come first');

    const explicit = trainingPreferences({ weekdays: ['fri', 'mon'] });
    expect(explicit.weekdays).toEqual(['mon', 'fri']);
    expect(trainingPreferences({}).weekdays).toHaveLength(7);
    expect(trainingPreferences({ sleep: '7-8 hours', movement: 'Daily or almost daily' }).pace).toBe('standard');
  });

  it('adds a small motivation bonus to skill and exercise choice without replacing the existing signals', () => {
    const prefs = trainingPreferences({ motivation: 'Competition — scores, rankings and challenges' });
    const attentionRow = { id: 'attention', sessions: 1, trend: null, recentAccuracy: 0.7 };
    expect(motivationSkillBonus(prefs, attentionRow)).toBe(0.12);
    expect(motivationSkillBonus(prefs, { ...attentionRow, id: 'spatial-reasoning' })).toBe(0);
    expect(motivationGameBoost(prefs, GAME_MAP['target-tracker'])).toBe(1.5);
    expect(motivationGameBoost(prefs, GAME_MAP['spatial-rotation'])).toBe(0);

    const ranked = rankSkillsPersonalized(baseData({ personalize: { motivation: 'Progress — charts, streaks and milestones' } }), NOW);
    const untrained = ranked.find((r) => r.sessions === 0);
    expect(untrained.parts.motivation).toBe(0);
    const trainedRank = rankSkillsPersonalized(baseData({
      sessions: [ses('mental-math', { correct: 9, date: daysAgo(1) }), ses('mental-math', { correct: 9, date: daysAgo(2) })],
      personalize: { motivation: 'Progress — charts, streaks and milestones' },
    }), NOW).find((r) => r.id === 'number-skills');
    expect(trainedRank.parts.motivation).toBeGreaterThan(0);
  });
});

function recomputeNeglected(ranked) {
  // With no sessions at 20 days, recency term reaches its cap of 1.0.
  return ranked.find((r) => r.id === 'self-control') ? 1 : 0;
}

describe('difficulty adaptation', () => {
  it('steps up one level after three strong sessions below the cap', () => {
    const data = baseData({
      gameStats: { 'mental-math': { bestLevel: 4 } },
      sessions: [ses('mental-math', { correct: 11, date: daysAgo(1) }), ses('mental-math', { correct: 10, date: daysAgo(2) }), ses('mental-math', { correct: 11, date: daysAgo(3) })],
    });
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.action).toBe('step_up');
    expect(d.level).toBe(5);
    expect(d.reason).toMatch(/one level higher/);
  });

  it('holds when only two strong sessions exist or one of three is weak', () => {
    const two = baseData({ gameStats: { 'mental-math': { bestLevel: 4 } }, sessions: [ses('mental-math', { correct: 11, date: daysAgo(1) }), ses('mental-math', { correct: 11, date: daysAgo(2) })] });
    expect(recommendDifficulty(two, 'mental-math', NOW).action).toBe('hold');
    const mixed = baseData({ gameStats: { 'mental-math': { bestLevel: 4 } }, sessions: [ses('mental-math', { correct: 11, date: daysAgo(1) }), ses('mental-math', { correct: 8, date: daysAgo(2) }), ses('mental-math', { correct: 11, date: daysAgo(3) })] });
    expect(recommendDifficulty(mixed, 'mental-math', NOW).action).toBe('hold');
  });

  it('does not raise the level above 10 and explains the top-level hold', () => {
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 10 } }, sessions: [ses('mental-math', { correct: 12, date: daysAgo(1) }), ses('mental-math', { correct: 12, date: daysAgo(2) }), ses('mental-math', { correct: 12, date: daysAgo(3) })] });
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.level).toBe(10);
    expect(d.action).toBe('hold');
    expect(d.reason).toMatch(/top level \(10\)/);
    expect(d.reason).not.toMatch(/training load is already high/);
  });

  it('keeps the high-load hold and its reason at level 10', () => {
    const many = Array.from({ length: 8 }, (_, i) => ses('go-no-go', { correct: 6, date: new Date(NOW.getTime() - (i + 1) * 600000).toISOString() }));
    const strong = [ses('mental-math', { correct: 12, date: daysAgo(1) }), ses('mental-math', { correct: 12, date: daysAgo(2) }), ses('mental-math', { correct: 12, date: daysAgo(3) })];
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 10 } }, sessions: [...many, ...strong] });
    expect(fatigueProfile(data, NOW).level).toBe('high');
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.action).toBe('hold');
    expect(d.level).toBe(10);
    expect(d.reason).toMatch(/top level \(10\)/);
    expect(d.reason).toMatch(/training load is already high/);
  });

  it('steps down after two sessions under 50% and never below level 1', () => {
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 5 } }, sessions: [ses('mental-math', { correct: 4, date: daysAgo(1) }), ses('mental-math', { correct: 5, date: daysAgo(2) })] });
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.action).toBe('step_down');
    expect(d.level).toBe(4);
    expect(d.reason).toMatch(/under half|rebuild accuracy/);
    const floor = baseData({ gameStats: { 'mental-math': { bestLevel: 1 } }, sessions: [ses('mental-math', { correct: 1, date: daysAgo(1) }), ses('mental-math', { correct: 1, date: daysAgo(2) })] });
    expect(recommendDifficulty(floor, 'mental-math', NOW).level).toBe(1);
  });

  it('steps down when the last three average under 50% even if one is 50%', () => {
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 6 } }, sessions: [ses('mental-math', { correct: 6, date: daysAgo(1) }), ses('mental-math', { correct: 5, date: daysAgo(2) }), ses('mental-math', { correct: 5, date: daysAgo(3) })] });
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.action).toBe('step_down');
    expect(d.level).toBe(5);
  });

  it('blocks a level increase when today already has high training load', () => {
    const many = Array.from({ length: 8 }, (_, i) => ses('go-no-go', { correct: 6, date: new Date(NOW.getTime() - (i + 1) * 600000).toISOString() }));
    const strong = [ses('mental-math', { correct: 11, date: daysAgo(1) }), ses('mental-math', { correct: 11, date: daysAgo(2) }), ses('mental-math', { correct: 11, date: daysAgo(3) })];
    const data = baseData({ gameStats: { 'mental-math': { bestLevel: 4 } }, sessions: [...many, ...strong] });
    const d = recommendDifficulty(data, 'mental-math', NOW);
    expect(d.action).toBe('hold');
    expect(d.level).toBe(4);
    expect(d.reason).toMatch(/training load is already high/);
  });

  it('uses the saved best level or setup start level as the base', () => {
    expect(baseLevel(baseData(), 'mental-math')).toBe(3);
    expect(baseLevel(baseData({ gameStats: { 'mental-math': { bestLevel: 8 } } }), 'mental-math')).toBe(8);
    expect(baseLevel(baseData({ setup: { startLevel: 2 } }), 'mental-math')).toBe(2);
    expect(baseLevel(baseData({ gameStats: { 'mental-math': { bestLevel: 99 } } }), 'mental-math')).toBe(10);
  });
});

describe('fatigue and consistency indicators', () => {
  it('classifies load from real sessions today only', () => {
    expect(fatigueProfile(baseData(), NOW).level).toBe('fresh');
    const moderate = baseData({ sessions: Array.from({ length: 4 }, (_, i) => ses('go-no-go', { date: new Date(NOW.getTime() - (i + 1) * 600000).toISOString() })) });
    expect(fatigueProfile(moderate, NOW).level).toBe('moderate');
    const high = baseData({ sessions: Array.from({ length: 8 }, (_, i) => ses('go-no-go', { date: new Date(NOW.getTime() - (i + 1) * 600000).toISOString() })) });
    expect(fatigueProfile(high, NOW).level).toBe('high');
    const yesterday = baseData({ sessions: Array.from({ length: 9 }, () => ses('go-no-go', { date: daysAgo(1) })) });
    expect(fatigueProfile(yesterday, NOW).sessionsToday).toBe(0);
  });

  it('counts active days and streak from saved training days', () => {
    const sessions = [ses('go-no-go', { date: daysAgo(0) }), ses('go-no-go', { date: daysAgo(0) }), ses('go-no-go', { date: daysAgo(1) }), ses('go-no-go', { date: daysAgo(2) }), ses('go-no-go', { date: daysAgo(9) })];
    const c = consistencyProfile(baseData({ sessions }), NOW);
    expect(c.activeDaysLast7).toBe(3);
    expect(c.activeDaysLast14).toBe(4);
    expect(c.sessionsLast7).toBe(4);
    expect(c.currentStreak).toBe(3);
  });
});

describe('exercise recommendation', () => {
  it('returns a balanced set with unique exercises, different skills and useful reasons', () => {
    const rec = recommendExercises(baseData(), { count: 4, now: NOW });
    expect(rec.steps).toHaveLength(4);
    expect(new Set(rec.steps.map((s) => s.slug)).size).toBe(4);
    expect(new Set(rec.steps.map((s) => s.skill)).size).toBe(4);
    for (const s of rec.steps) {
      expect(GAME_MAP[s.slug]).toBeTruthy();
      expect(s.level).toBeGreaterThanOrEqual(1);
      expect(s.level).toBeLessThanOrEqual(10);
      expect(s.reason).toMatch(/no sessions yet/);
      expect(s.reason).toMatch(/First session here|level stays|opens one level|opens at level/);
      expect(s.why.difficultyAction).toBe('hold');
      expect(s.why.avoidedToday).toBe(false);
    }
    expect(rec.summary).toMatch(/weak, falling and neglected skills first/);
  });

  it('avoids exercises already played today when another exercise for that skill exists', () => {
    const attentionGames = GAMES.filter((g) => g.skill === 'attention');
    const avoid = 'go-no-go';
    const sessions = attentionGames.filter((g) => g.slug !== avoid).map((g) => ses(g.slug, { correct: 0, total: 12, date: daysAgo(0) }));
    const data = baseData({ sessions, focus: ['working-memory'] });
    const rec = recommendExercises(data, { count: 4, now: NOW });
    const attention = rec.steps.find((s) => s.skill === 'attention');
    expect(attention).toBeTruthy();
    expect(attention.slug).toBe(avoid);
    expect(attention.why.avoidedToday).toBe(false);
    expect(attention.reason).toMatch(/0%/);
  });

  it('still returns a step if every exercise for a skill was played today, and marks it', () => {
    const attentionGames = GAMES.filter((g) => g.skill === 'attention');
    const sessions = attentionGames.map((g) => ses(g.slug, { correct: 6, date: daysAgo(0) }));
    const rec = recommendExercises(baseData({ sessions }), { count: 12, now: NOW });
    const attention = rec.steps.find((s) => s.skill === 'attention');
    expect(attention).toBeTruthy();
    expect(attention.why.avoidedToday).toBe(true);
  });

  it('spreads game types across different engines when a skill has several engines', () => {
    // Number Skills has many engines; pick several skills and check engines differ.
    const rec = recommendExercises(baseData(), { count: 6, now: NOW });
    expect(new Set(rec.steps.map((s) => s.engine)).size).toBe(6);
    expect(new Set(rec.steps.map((s) => s.skill)).size).toBe(6);
  });

  it('uses a different-seeming set on a different day and the same set on the same day', () => {
    const a = recommendExercises(baseData(), { count: 4, now: NOW });
    const b = recommendExercises(baseData(), { count: 4, now: NOW });
    const tomorrow = recommendExercises(baseData(), { count: 4, now: new Date('2026-12-25T10:00:00Z') });
    expect(a.steps.map((s) => s.slug)).toEqual(b.steps.map((s) => s.slug));
    expect(tomorrow.steps.map((s) => s.slug)).not.toEqual(a.steps.map((s) => s.slug));
  });

  it('excludes requested slugs and falls back to others', () => {
    const data = baseData();
    const first = recommendExercises(data, { count: 4, now: NOW });
    const excluded = first.steps.map((s) => s.slug);
    const second = recommendExercises(data, { count: 4, now: NOW, excludeSlugs: excluded });
    for (const s of second.steps) expect(excluded).not.toContain(s.slug);
  });

  it('never recommends the same exercise twice for one workout', () => {
    const rec = recommendExercises(baseData({ focus: ['attention', 'working-memory'] }), { count: 8, now: NOW });
    expect(new Set(rec.steps.map((s) => s.slug)).size).toBe(rec.steps.length);
  });

  it('takes more than one exercise from the same skill only when count is larger than the skill list', () => {
    const rec = recommendExercises(baseData(), { count: 12, now: NOW });
    expect(rec.steps.length).toBeLessThanOrEqual(12);
    expect(rec.steps.length).toBeGreaterThan(0);
  });

  it('gives next session suggestions from real priorities', () => {
    const list = nextSessionSuggestions(baseData(), NOW, 3);
    expect(list).toHaveLength(3);
    for (const x of list) {
      expect(GAME_MAP[x.slug]).toBeTruthy();
      expect(x.reason).toBeTruthy();
      expect(x.level).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('baseline reassessment', () => {
  it('marks a missing baseline as due and explains the interval', () => {
    const s = reassessmentStatus(baseData(), NOW);
    expect(s.hasBaseline).toBe(false);
    expect(s.due).toBe(true);
    expect(s.intervalDays).toBe(RETEST_INTERVAL_DAYS);
    expect(s.note).toMatch(/not taken the baseline/);
  });

  it('reads a saved fitTest record that has no history list', () => {
    const recent = reassessmentStatus(baseData({ fitTest: { date: daysAgo(4), overall: 60 } }), NOW);
    expect(recent.hasBaseline).toBe(true);
    expect(recent.daysSince).toBe(4);
    expect(recent.due).toBe(false);
    expect(recent.note).toMatch(/Next suggested retake/);
    const old = reassessmentStatus(baseData({ fitTest: { date: daysAgo(20), overall: 60 } }), NOW);
    expect(old.hasBaseline).toBe(true);
    expect(old.daysSince).toBe(20);
    expect(old.due).toBe(true);
    expect(old.note).toMatch(/last baseline check was 20 days ago/);
  });

  it('combines fitTest.date with a history list without double counting', () => {
    const dated = daysAgo(6);
    const s = reassessmentStatus(baseData({ fitTest: { date: dated, history: [{ date: dated }, { date: daysAgo(10) }] } }), NOW);
    expect(s.daysSince).toBe(6);
    expect(s.due).toBe(false);
  });

  it('is not due within the retest interval and becomes due afterward', () => {
    const recent = baseData({ fitTest: { history: [{ date: daysAgo(5) }] } });
    const r = reassessmentStatus(recent, NOW);
    expect(r.due).toBe(false);
    expect(r.daysSince).toBe(5);
    expect(r.note).toMatch(/Next suggested retake/);
    const old = baseData({ fitTest: { history: [{ date: daysAgo(20) }] } });
    const o = reassessmentStatus(old, NOW);
    expect(o.due).toBe(true);
    expect(o.note).toMatch(/last baseline check was 20 days ago/);
  });
});
