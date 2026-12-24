import { describe, it, expect } from 'vitest';
import { SKILLS, GAME_MAP } from './data.js';
import {
  ASSESSMENT_LEVEL, ASSESSMENT_DISCLAIMER, ASSESSMENT_MODES, ASSESSMENT_SKILL_EXERCISES,
  buildAssessmentSteps, summarizeSkillAssessment, compareSkillAssessments, previousAssessmentFor,
  skillAssessmentSeries, skillAssessmentStatus, startingProfile, formatMs, assessmentHistory,
  assessmentExerciseSlugs,
} from './skillAssessments.js';

function makeDrills(mode, accuracy = 0.75, medianMs = 600) {
  return buildAssessmentSteps(mode).map((step, i) => ({
    slug: step.slug,
    skill: step.skill,
    total: 12,
    correct: Math.round(12 * accuracy),
    accuracy,
    score: 100 + i,
    medianMs,
    finalLevel: ASSESSMENT_LEVEL,
    seconds: 120,
  }));
}

function makeRecord(mode = 'short', overrides = {}) {
  const completedAt = overrides.completedAt || '2026-01-10T10:00:00.000Z';
  return summarizeSkillAssessment({
    id: overrides.id || `sa_${mode}_${completedAt}`,
    mode,
    startedAt: '2026-01-10T09:40:00.000Z',
    completedAt,
    drills: overrides.drills || makeDrills(mode, overrides.accuracy ?? 0.75, overrides.medianMs ?? 600),
  });
}

describe('12-skill assessment definitions', () => {
  it('covers all 12 skills with two valid exercises per skill', () => {
    expect(ASSESSMENT_SKILL_EXERCISES).toHaveLength(12);
    expect(ASSESSMENT_SKILL_EXERCISES.map((e) => e.skill)).toEqual(SKILLS.map((s) => s.id));
    for (const entry of ASSESSMENT_SKILL_EXERCISES) {
      expect(entry.exercises).toHaveLength(2);
      for (const slug of entry.exercises) {
        const game = GAME_MAP[slug];
        expect(game, slug).toBeTruthy();
        expect(game.skill, `${slug} should train ${entry.skill}`).toBe(entry.skill);
      }
    }
    const all = ASSESSMENT_SKILL_EXERCISES.flatMap((e) => e.exercises);
    expect(new Set(all).size).toBe(24);
    expect(assessmentExerciseSlugs('number-skills')).toEqual(['mental-math', 'estimation']);
  });

  it('short check has 12 steps and extended check has 24 steps, at one fixed level', () => {
    const short = buildAssessmentSteps('short');
    const extended = buildAssessmentSteps('extended');
    expect(short).toHaveLength(12);
    expect(extended).toHaveLength(24);
    expect(new Set(short.map((s) => s.skill)).size).toBe(12);
    expect(new Set(extended.map((s) => s.skill)).size).toBe(12);
    for (const sk of SKILLS) {
      expect(short.filter((s) => s.skill === sk.id)).toHaveLength(1);
      expect(extended.filter((s) => s.skill === sk.id)).toHaveLength(2);
      expect(extended.filter((s) => s.skill === sk.id).map((s) => s.slug)).toEqual(assessmentExerciseSlugs(sk.id));
    }
    expect([...short, ...extended].every((s) => s.level === ASSESSMENT_LEVEL)).toBe(true);
    expect(new Set(short.map((s) => s.slug)).size).toBe(12);
    expect(new Set(extended.map((s) => s.slug)).size).toBe(24);
    expect(ASSESSMENT_MODES.short.count).toBe(12);
    expect(ASSESSMENT_MODES.extended.count).toBe(24);
    expect(() => buildAssessmentSteps('weekly')).toThrow();
  });

  it('keeps copy clear that results are in-app performance checks', () => {
    const text = `${ASSESSMENT_DISCLAIMER} ${ASSESSMENT_MODES.short.description} ${ASSESSMENT_MODES.extended.description}`.toLowerCase();
    expect(text).toContain('not a clinical test');
    expect(text).toContain('an iq test');
    expect(text).toContain('not prove');
    for (const word of ['diagnosis', 'brain-age', 'performance check']) expect(text).toContain(word);
  });
});

describe('summarizeSkillAssessment', () => {
  it('scores per-skill accuracy, response time, overall results and explains them', () => {
    const rec = makeRecord('short', { accuracy: 0.75, medianMs: 640 });
    expect(rec.mode).toBe('short');
    expect(rec.version).toBe('skill-assessment-v1');
    expect(rec.level).toBe(ASSESSMENT_LEVEL);
    expect(rec.skills).toHaveLength(12);
    expect(rec.drills).toHaveLength(12);
    expect(rec.overall.correct).toBe(12 * 9);
    expect(rec.overall.total).toBe(12 * 12);
    expect(rec.overall.accuracy).toBeCloseTo(0.75, 3);
    expect(rec.overall.medianMs).toBe(640);
    expect(rec.disclaimer).toBe(ASSESSMENT_DISCLAIMER);
    for (const s of rec.skills) {
      expect(s.correct).toBe(9);
      expect(s.total).toBe(12);
      expect(s.accuracy).toBeCloseTo(0.75, 3);
      expect(s.medianMs).toBe(640);
      expect(s.slugs).toHaveLength(1);
    }
  });

  it('extended check combines two drills per skill', () => {
    const drills = buildAssessmentSteps('extended').map((step, i) => ({
      slug: step.slug, skill: step.skill, total: 10, correct: step.round === 1 ? 4 : 8,
      score: 50, medianMs: step.round === 1 ? 900 : 500, seconds: 90,
    }));
    const rec = summarizeSkillAssessment({ mode: 'extended', completedAt: '2026-02-01T10:00:00Z', startedAt: '2026-02-01T09:00:00Z', drills });
    expect(rec.skills).toHaveLength(12);
    for (const s of rec.skills) {
      expect(s.total).toBe(20);
      expect(s.correct).toBe(12);
      expect(s.accuracy).toBeCloseTo(0.6, 3);
      expect(s.medianMs).toBe(700);
      expect(s.meanMs).toBe(700);
      expect(s.drills).toBe(2);
    }
    expect(rec.overall.total).toBe(240);
    expect(rec.overall.correct).toBe(144);
  });

  it('rejects partial or mismatched checks', () => {
    const short = makeDrills('short');
    expect(() => summarizeSkillAssessment({ mode: 'short' })).toThrow();
    expect(() => summarizeSkillAssessment({ mode: 'short', drills: short.slice(0, 11) })).toThrow();
    const missingSkill = short.map((d, i) => (i === 0 ? { ...d, skill: 'attention' } : d));
    expect(() => summarizeSkillAssessment({ mode: 'short', drills: missingSkill })).toThrow();
    const badCorrect = short.map((d, i) => (i === 0 ? { ...d, correct: 99 } : d));
    expect(() => summarizeSkillAssessment({ mode: 'short', drills: badCorrect })).toThrow();
    const shortForExtended = [...short, ...short];
    expect(() => summarizeSkillAssessment({ mode: 'extended', drills: shortForExtended })).toThrow();
    expect(() => summarizeSkillAssessment({ mode: 'long', drills: short })).toThrow();
  });
});

describe('starting profile and recommendations', () => {
  it('names strongest skills and sets focus on the two lowest skills', () => {
    const drills = buildAssessmentSteps('short').map((step, i) => ({
      slug: step.slug, skill: step.skill, total: 10, correct: Math.max(1, Math.min(10, 3 + (i % 8))),
      medianMs: 500 + i * 20, score: 10, seconds: 60,
    }));
    const rec = summarizeSkillAssessment({ mode: 'short', completedAt: '2026-03-01T10:00:00Z', startedAt: '2026-03-01T09:40:00Z', drills });
    const profile = startingProfile(rec);
    expect(profile.focusIds).toHaveLength(2);
    expect(profile.strengths).toHaveLength(2);
    const lowest = rec.skills.slice().sort((a, b) => a.accuracy - b.accuracy)[0].skill;
    expect(profile.focusIds).toContain(lowest);
    expect(profile.summary).toContain('starting point');
    expect(profile.summary).not.toMatch(/diagnos|IQ|brain age/i);
    expect(profile.tips).toHaveLength(2);
    for (const tip of profile.tips) {
      expect(GAME_MAP[tip.slug]).toBeTruthy();
      expect(tip.reason).toContain('lowest accuracy');
    }
    expect(startingProfile(null).focusIds).toEqual([]);
  });
});

describe('history comparison and reassessment', () => {
  it('compares accuracy and response time against the previous check', () => {
    const first = makeRecord('short', { id: 'a1', completedAt: '2026-01-01T10:00:00Z', accuracy: 0.5, medianMs: 800 });
    const second = makeRecord('short', { id: 'a2', completedAt: '2026-01-29T10:00:00Z', accuracy: 0.75, medianMs: 600 });
    const prev = previousAssessmentFor([first, second], second);
    expect(prev.id).toBe('a1');
    const cmp = compareSkillAssessments(second, prev);
    expect(cmp.hasPrevious).toBe(true);
    expect(cmp.sameMode).toBe(true);
    expect(cmp.overall.accuracyDeltaPts).toBe(25);
    expect(cmp.overall.msDelta).toBe(-200);
    expect(cmp.skills).toHaveLength(12);
    for (const s of cmp.skills) {
      expect(s.accuracyDeltaPts).toBe(25);
      expect(s.msDelta).toBe(-200);
      expect(s.status).toBe('higher');
    }
  });

  it('prefers the newest earlier check of the same mode, then falls back to the other mode', () => {
    const shortOld = makeRecord('short', { id: 's1', completedAt: '2026-01-01T10:00:00Z', accuracy: 0.5, medianMs: 800 });
    const extended = makeRecord('extended', { id: 'e1', completedAt: '2026-01-15T10:00:00Z', accuracy: 0.6, medianMs: 700 });
    const shortNew = makeRecord('short', { id: 's2', completedAt: '2026-02-01T10:00:00Z', accuracy: 0.8, medianMs: 500 });
    expect(previousAssessmentFor([shortOld, extended, shortNew], shortNew).id).toBe('s1');
    const extendedNew = makeRecord('extended', { id: 'e2', completedAt: '2026-02-05T10:00:00Z', accuracy: 0.7, medianMs: 600 });
    const prev = previousAssessmentFor([shortOld, extended, shortNew, extendedNew], extendedNew);
    expect(prev.id).toBe('e1');
    const onlyShort = previousAssessmentFor([shortNew], makeRecord('extended', { id: 'e3', completedAt: '2026-02-09T10:00:00Z' }));
    expect(onlyShort.id).toBe('s2');
    const cmp = compareSkillAssessments(extendedNew, onlyShort);
    expect(cmp.sameMode).toBe(false);
    expect(compareSkillAssessments(shortNew, null).hasPrevious).toBe(false);
  });

  it('returns per-skill history in date order and finds the first assessment', () => {
    const first = makeRecord('short', { id: 'a1', completedAt: '2026-01-01T10:00:00Z', accuracy: 0.5, medianMs: 800 });
    const second = makeRecord('short', { id: 'a2', completedAt: '2026-02-01T10:00:00Z', accuracy: 1, medianMs: 400 });
    const series = skillAssessmentSeries([second, first], 'number-skills');
    expect(series.map((s) => s.id)).toEqual(['a1', 'a2']);
    expect(series[1].accuracy).toBe(1);
    expect(series[1].medianMs).toBe(400);
    expect(assessmentHistory([first, second]).map((r) => r.id)).toEqual(['a2', 'a1']);
  });

  it('marks a reassessment due after 28 days and reports days since', () => {
    const rec = makeRecord('short', { completedAt: '2026-01-01T12:00:00Z' });
    const before = skillAssessmentStatus([rec], new Date('2026-01-20T12:00:00Z'));
    expect(before.hasAssessment).toBe(true);
    expect(before.daysSince).toBe(19);
    expect(before.due).toBe(false);
    expect(before.nextDate).toBe('2026-01-29');
    expect(before.intervalDays).toBe(28);
    const after = skillAssessmentStatus([rec], new Date('2026-01-30T12:00:00Z'));
    expect(after.daysSince).toBe(29);
    expect(after.due).toBe(true);
    expect(after.note).toContain('Take a new check');
    const none = skillAssessmentStatus([], new Date('2026-01-30T12:00:00Z'));
    expect(none.hasAssessment).toBe(false);
    expect(none.due).toBe(false);
    expect(none.note).toContain('No 12-skill check');
  });

  it('formats response times for results', () => {
    expect(formatMs(450)).toBe('450 ms');
    expect(formatMs(1234)).toBe('1.2 s');
    expect(formatMs(0)).toBe('—');
  });
});
