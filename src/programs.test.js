import { describe, expect, it } from 'vitest';
import { GAME_MAP, SKILL_MAP } from './data.js';
import {
  PROGRAMS, PROGRAM_MAP, DIFFICULTIES, DIFFICULTY_KEYS,
  validatePrograms, programProgress, programRecommendation, completionCriteria, getDifficulty,
} from './programs.js';

describe('program catalogue', () => {
  it('has exactly 12 complete programs with only real exercises and skills', () => {
    expect(PROGRAMS).toHaveLength(12);
    expect(new Set(PROGRAMS.map((p) => p.id)).size).toBe(12);
    expect(validatePrograms()).toEqual([]);
    for (const p of PROGRAMS) {
      expect(PROGRAM_MAP[p.id]).toBe(p);
      expect(p.weeks).toBeGreaterThan(0);
      expect(p.sessionsPerWeek).toBeGreaterThan(0);
      expect(p.sessions).toHaveLength(12);
      expect(p.assessment.pre.length).toBeGreaterThanOrEqual(2);
      expect(p.assessment.post).toEqual(p.assessment.pre);
      for (const s of p.skills) expect(SKILL_MAP[s]).toBeTruthy();
      expect(p.objective.length).toBeGreaterThan(60);
      for (const session of p.sessions) {
        expect(new Set(session.steps.map((x) => x.slug)).size).toBe(session.steps.length);
        for (const step of session.steps) {
          expect(GAME_MAP[step.slug]).toBeTruthy();
          expect(step.name).toBe(GAME_MAP[step.slug].name);
        }
      }
      for (const slug of [...p.assessment.pre, ...p.assessment.post]) expect(GAME_MAP[slug]).toBeTruthy();
    }
  });

  it('covers all three difficulty levels', () => {
    expect(DIFFICULTY_KEYS).toEqual(['foundation', 'standard', 'advanced']);
    expect(DIFFICULTIES.foundation.baseLevel).toBeLessThan(DIFFICULTIES.standard.baseLevel);
    expect(DIFFICULTIES.standard.baseLevel).toBeLessThan(DIFFICULTIES.advanced.baseLevel);
    expect(DIFFICULTIES.foundation.sessionsRequired).toBeLessThan(DIFFICULTIES.standard.sessionsRequired);
    expect(getDifficulty('nope').key).toBe('standard');
    expect(getDifficulty('nope', false)).toBeNull();
  });

  it('gives every program some variety rather than repeating one exercise all the time', () => {
    for (const p of PROGRAMS) {
      const slugs = new Set(p.sessions.flatMap((s) => s.steps.map((x) => x.slug)));
      expect(slugs.size).toBeGreaterThanOrEqual(6);
    }
  });
});

describe('program progress and completion', () => {
  const program = PROGRAM_MAP['focus-reset'];
  const state = (over = {}) => ({
    programId: program.id,
    difficulty: 'standard',
    enrolledAt: '2026-12-01T09:00:00.000Z',
    baseline: null,
    final: null,
    completedSessions: [],
    completedAt: null,
    ...over,
  });

  it('needs the initial assessment before sessions unlock', () => {
    const p = programProgress(program, state());
    expect(p.baselineDone).toBe(false);
    expect(p.finalUnlocked).toBe(false);
    expect(p.required).toBe(12);
    expect(p.nextSession).toBe(0);
    expect(p.completed).toBe(false);
  });

  it('tracks sessions in order and unlocks the final assessment after all of them', () => {
    const st = state({ baseline: { accuracy: 0.5, games: [] }, completedSessions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] });
    let p = programProgress(program, st);
    expect(p.completedCount).toBe(11);
    expect(p.nextSession).toBe(11);
    expect(p.finalUnlocked).toBe(false);
    st.completedSessions = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    p = programProgress(program, st);
    expect(p.finalUnlocked).toBe(true);
    expect(p.completed).toBe(false);
    expect(p.percent).toBe(1);
  });

  it('resets progress with the initial assessment if called again', () => {
    const old = state({ baseline: {}, completedSessions: [0, 1] });
    const fresh = state();
    expect(programProgress(program, old).completedCount).toBe(2);
    expect(programProgress(program, fresh).completedCount).toBe(0);
  });

  it('is complete only when the baseline, all sessions and the final assessment exist', () => {
    const done = state({
      baseline: { accuracy: 0.5, games: [] },
      completedSessions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      final: { accuracy: 0.6, games: [] },
      completedAt: '2026-12-24T09:00:00.000Z',
    });
    expect(programProgress(program, done).completed).toBe(true);
    expect(programProgress(program, { ...done, final: null }).completed).toBe(false);
    expect(programProgress(program, { ...done, baseline: null }).completed).toBe(false);
  });

  it('uses the Foundation schedule length when the player chose Foundation', () => {
    const st = state({ difficulty: 'foundation', baseline: { accuracy: 0.5, games: [] }, completedSessions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] });
    const p = programProgress(program, st);
    expect(p.required).toBe(10);
    expect(p.finalUnlocked).toBe(true);
    expect(p.completed).toBe(false);
  });

  it('lists the three completion criteria for the chosen level', () => {
    const c = completionCriteria(program, 'foundation');
    expect(c.map((x) => x.key)).toEqual(['baseline', 'sessions', 'final']);
    expect(c[1].label).toContain('10 scheduled sessions');
    expect(completionCriteria(program, 'advanced')[1].label).toContain('12 scheduled sessions');
    expect(completionCriteria(program, 'advanced')[1].label).toContain('Advanced');
  });
});

describe('program recommendations come from real results', () => {
  const program = PROGRAM_MAP['focus-reset'];
  const baseState = (over = {}) => ({
    programId: program.id,
    difficulty: 'standard',
    baseline: null,
    final: null,
    completedSessions: [],
    ...over,
  });

  it('asks for the initial assessment before anything else', () => {
    expect(programRecommendation(program, null)).toMatch(/Enroll/);
    expect(programRecommendation(program, baseState())).toMatch(/initial assessment/);
  });

  it('reports session progress and the next session', () => {
    const text = programRecommendation(program, baseState({ baseline: { accuracy: 0.5, games: [] }, completedSessions: [0, 1, 2] }));
    expect(text).toMatch(/3 of 12 sessions done/);
    expect(text).toMatch(/Session 4/);
  });

  it('celebrates a real improvement and suggests a next program from the weakest skill', () => {
    const st = baseState({
      baseline: { accuracy: 0.5, games: [] },
      completedSessions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
      final: { accuracy: 0.65, games: [] },
    });
    const text = programRecommendation(program, st, [{ id: 'number-skills' }, { id: 'attention' }]);
    expect(text).toMatch(/rose by 15 points/);
    expect(text).toMatch(/Number Confidence/);
  });

  it('suggests repeating the program after a drop and a higher level after a steady result', () => {
    const done = { baseline: { accuracy: 0.6, games: [] }, completedSessions: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] };
    const drop = programRecommendation(program, baseState({ ...done, final: { accuracy: 0.45, games: [] } }));
    expect(drop).toMatch(/fell by 15 points/);
    expect(drop).toMatch(/Repeat this program/);
    const steady = programRecommendation(program, baseState({ ...done, final: { accuracy: 0.61, games: [] } }));
    expect(steady).toMatch(/held steady/);
  });
});
