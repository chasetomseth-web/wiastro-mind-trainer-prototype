import { describe, expect, it } from 'vitest';
import { mergeProgress, mergeCounter } from './merge.js';

const stamp = (n) => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`;

function baseDoc() {
  return {
    sessions: [{ id: 's1', gameSlug: 'mental-math', skill: 'number-skills', score: 20, accuracy: 0.5, date: stamp(1) }],
    gameStats: { 'mental-math': { best: 20, sessions: 1, bestLevel: 3, favorite: false } },
    records: 0,
    trophies: { first: stamp(1) },
    lessonsDone: { 'c1:0': stamp(1) },
    articlesRead: {},
    cards: { deck1: { 0: { reps: 1, interval: 1, ease: 2.5, due: stamp(5), last: 'good' } } },
    reviews: [{ deckId: 'deck1', cardIndex: 0, rating: 'good', before: 0, after: 1, date: stamp(1) }],
    customDecks: [],
    coach: [],
    tests: {},
    fitTest: null,
    brainProfile: null,
    settings: { dailyGoal: 20, sessionLength: 8 },
    setup: { done: true, timezone: 'UTC', startLevel: 3 },
    personalize: { done: true, memory: ['Names'] },
    profile: { createdAt: stamp(1), dailyGoal: 20, setUp: true },
    focus: ['memory'],
    plan: { date: '2026-12-01', items: [{ type: 'drill', slug: 'mental-math', minutes: 2 }] },
    unknownLegacy: 'keep',
  };
}

describe('mergeProgress', () => {
  it('keeps sessions added on both devices and rebuilds counts without loss', () => {
    const base = baseDoc();
    const local = {
      ...base,
      sessions: [{ id: 's-local', gameSlug: 'mental-math', score: 40, accuracy: 0.8, date: stamp(3) }, ...base.sessions],
      gameStats: { 'mental-math': { best: 40, sessions: 2, bestLevel: 4, favorite: false } },
      records: 1,
    };
    const remote = {
      ...base,
      sessions: [{ id: 's-remote', gameSlug: 'mental-math', score: 30, accuracy: 0.6, date: stamp(2) }, ...base.sessions],
      gameStats: { 'mental-math': { best: 30, sessions: 2, bestLevel: 3, favorite: true } },
      records: 0,
    };
    const m = mergeProgress(base, local, remote);
    expect(m.sessions.map((s) => s.id)).toEqual(['s-local', 's-remote', 's1']);
    expect(m.gameStats['mental-math']).toMatchObject({ best: 40, sessions: 3, bestLevel: 4, favorite: true });
    expect(m.records).toBe(1);
  });

  it('does not double count when both sides are the same save', () => {
    const base = baseDoc();
    const m = mergeProgress(base, base, base);
    expect(m.sessions).toHaveLength(1);
    expect(m.gameStats['mental-math'].sessions).toBe(1);
    expect(m.reviews).toHaveLength(1);
  });

  it('joins assessment runs, fit-test history, trophies, lessons, articles, decks and coach', () => {
    const base = baseDoc();
    const local = {
      ...base,
      tests: { 'trail-making-a': [{ takenAt: stamp(2), score: 12 }, { takenAt: stamp(1), score: 14 }] },
      fitTest: { date: stamp(1), overall: 60, history: [{ date: stamp(1), overall: 60 }] },
      trophies: { ...base.trophies, streak3: stamp(2) },
      lessonsDone: { ...base.lessonsDone, 'c1:1': stamp(3) },
      articlesRead: { 'a-one': stamp(2) },
      customDecks: [{ id: 'c-local', name: 'Mine', cards: [['q', 'a']] }],
      coach: [{ role: 'you', text: 'hi', date: stamp(2) }],
      brainProfile: { recordedAt: stamp(2), overall: 55 },
    };
    const remote = {
      ...base,
      tests: { 'trail-making-a': [{ takenAt: stamp(3), score: 10 }, { takenAt: stamp(1), score: 14 }], 'digit-span-forward': [{ takenAt: stamp(2), score: 5 }] },
      fitTest: { date: stamp(2), overall: 70, history: [{ date: stamp(2), overall: 70 }, { date: stamp(1), overall: 60 }] },
      trophies: { ...base.trophies, focus1: stamp(1) },
      lessonsDone: { ...base.lessonsDone, 'c1:2': stamp(2) },
      articlesRead: { 'a-two': stamp(3) },
      customDecks: [{ id: 'c-remote', name: 'Theirs', cards: [['x', 'y']] }],
      coach: [{ role: 'coach', text: 'hello', date: stamp(2) }],
      brainProfile: { recordedAt: stamp(4), overall: 72 },
    };
    const m = mergeProgress(base, local, remote);
    expect(m.tests['trail-making-a'].map((r) => r.takenAt)).toEqual([stamp(3), stamp(2), stamp(1)]);
    expect(m.tests['digit-span-forward']).toHaveLength(1);
    expect(m.fitTest.history.map((r) => r.date)).toEqual([stamp(2), stamp(1)]);
    expect(m.fitTest.overall).toBe(70);
    expect(Object.keys(m.trophies).sort()).toEqual(['first', 'focus1', 'streak3']);
    expect(Object.keys(m.lessonsDone).sort()).toEqual(['c1:0', 'c1:1', 'c1:2']);
    expect(Object.keys(m.articlesRead).sort()).toEqual(['a-one', 'a-two']);
    expect(m.customDecks.map((d) => d.id).sort()).toEqual(['c-local', 'c-remote']);
    expect(m.coach.map((c) => c.text).sort()).toEqual(['hello', 'hi']);
    expect(m.brainProfile).toMatchObject({ recordedAt: stamp(4), overall: 72 });
  });

  it('keeps the newest flashcard review from either side', () => {
    const base = baseDoc();
    const local = { ...base, cards: { deck1: { 0: { reps: 2, interval: 2, ease: 2.5, due: stamp(8), last: 'good' } } } };
    const remote = { ...base, cards: { deck1: { 0: { reps: 2, interval: 3, ease: 2.6, due: stamp(9), last: 'easy' } } } };
    const m = mergeProgress(base, local, remote);
    expect(m.cards.deck1[0]).toMatchObject({ last: 'easy', due: stamp(9) });
  });

  it('uses a three-way pick for settings and setup so a new device does not erase local edits', () => {
    const base = baseDoc();
    const local = { ...base, settings: { dailyGoal: 45, sessionLength: 8 }, setup: { done: true, timezone: 'UTC', startLevel: 5 } };
    const remote = { ...base, settings: { dailyGoal: 20, sessionLength: 15 }, setup: { done: true, timezone: 'UTC', startLevel: 3 }, profile: { createdAt: stamp(1), setUp: true, dailyGoal: 20 } };
    const m = mergeProgress(base, local, remote);
    expect(m.settings).toEqual({ dailyGoal: 45, sessionLength: 15 });
    expect(m.setup.startLevel).toBe(5);
    expect(m.profile.dailyGoal).toBe(20);
  });

  it('keeps the newer daily plan and joins items from the same day', () => {
    const base = baseDoc();
    const local = { ...base, plan: { date: '2026-12-02', items: [{ type: 'drill', slug: 'mental-math', minutes: 2 }] } };
    const remote = { ...base, plan: { date: '2026-12-02', items: [{ type: 'drill', slug: 'n-back', minutes: 3 }, { type: 'learn', lessonKey: 'c1:0', minutes: 3 }] } };
    const m = mergeProgress(base, local, remote);
    expect(m.plan.date).toBe('2026-12-02');
    expect(m.plan.items.map((i) => i.slug || i.lessonKey).sort()).toEqual(['c1:0', 'mental-math', 'n-back']);
    const newer = mergeProgress(base, local, { ...remote, plan: { date: '2026-12-03', items: [] } });
    expect(newer.plan.date).toBe('2026-12-03');
  });

  it('keeps legacy unknown fields and accepts missing or empty inputs', () => {
    const m = mergeProgress(null, { sessions: [{ id: 'a', date: stamp(1) }], legacyFlag: true }, null);
    expect(m.legacyFlag).toBe(true);
    expect(m.sessions).toHaveLength(1);
    expect(mergeProgress(undefined, undefined, undefined).sessions).toEqual([]);
  });

  it('adds counter changes from both sides', () => {
    expect(mergeCounter(2, 3, 4)).toBe(5);
    expect(mergeCounter(undefined, 2, 3)).toBe(3);
    expect(mergeCounter(5, 1, 2)).toBe(2);
  });

  it('joins workout history and keeps the latest program progress from both devices', () => {
    const base = {
      ...baseDoc(),
      workouts: [{ id: 'w1', date: '2026-12-01', completedAt: stamp(1), totalScore: 40, steps: [] }],
      activeWorkout: null,
      programs: {},
    };
    const local = {
      ...base,
      workouts: [{ id: 'w2', date: '2026-12-02', completedAt: stamp(2), totalScore: 55, steps: [] }, ...base.workouts],
      activeWorkout: { id: 'aw1', updatedAt: stamp(2), source: 'daily', steps: [{ slug: 'mental-math', status: 'pending' }] },
      programs: { 'memory-boost': { programId: 'memory-boost', difficulty: 'standard', baseline: { date: stamp(1), score: 30 }, final: null, completedSessions: [0], updatedAt: stamp(2) } },
    };
    const remote = {
      ...base,
      workouts: [{ id: 'w3', date: '2026-12-03', completedAt: stamp(3), totalScore: 61, steps: [] }, ...base.workouts],
      activeWorkout: null,
      programs: {
        'memory-boost': { programId: 'memory-boost', difficulty: 'standard', baseline: { date: stamp(1), score: 30 }, final: { date: stamp(4), score: 70 }, completedSessions: [1], completedAt: stamp(4), updatedAt: stamp(4) },
        'focus-reset': { programId: 'focus-reset', difficulty: 'foundation', baseline: { date: stamp(2), score: 20 }, final: null, completedSessions: [], updatedAt: stamp(2) },
      },
    };
    const m = mergeProgress(base, local, remote);
    expect(m.workouts.map((w) => w.id)).toEqual(['w3', 'w2', 'w1']);
    // Local started a workout while remote did not change the base: keep it.
    expect(m.activeWorkout).toMatchObject({ id: 'aw1', source: 'daily' });
    expect(m.programs['memory-boost'].completedSessions).toEqual([0, 1]);
    expect(m.programs['memory-boost'].baseline).toMatchObject({ score: 30 });
    expect(m.programs['memory-boost'].final).toMatchObject({ score: 70 });
    expect(m.programs['memory-boost'].completedAt).toBe(stamp(4));
    expect(m.programs['focus-reset'].difficulty).toBe('foundation');
  });

  it('keeps a newer active workout and lets a deliberate discard win over an unchanged remote', () => {
    const base = { ...baseDoc(), activeWorkout: { id: 'aw-old', updatedAt: stamp(1), steps: [] } };
    const newer = { ...baseDoc(), activeWorkout: { id: 'aw-new', updatedAt: stamp(3), steps: [] } };
    expect(mergeProgress(base, base, newer).activeWorkout.id).toBe('aw-new');
    expect(mergeProgress(base, newer, base).activeWorkout.id).toBe('aw-new');
    const localActive = { ...base, activeWorkout: { id: 'aw-local', updatedAt: stamp(2), steps: [] } };
    const remoteActive = { ...base, activeWorkout: { id: 'aw-remote', updatedAt: stamp(4), steps: [] } };
    expect(mergeProgress(base, localActive, remoteActive).activeWorkout.id).toBe('aw-remote');
    // Discard on this browser (base had a workout, local cleared it, remote unchanged).
    const discarded = { ...base, activeWorkout: null };
    expect(mergeProgress(base, discarded, base).activeWorkout).toBeNull();
  });

  it('merges anti-repetition history per bank without duplicates and keeps it capped', () => {
    const base = { ...baseDoc(), antiRepetition: { vocab: ['vocab-1', 'vocab-2'] } };
    const local = { ...base, antiRepetition: { vocab: ['vocab-3', 'vocab-1'], reading: ['harbour-fog'] } };
    const remote = { ...base, antiRepetition: { vocab: ['vocab-4', 'vocab-3'], reading: ['bakery-queue'] } };
    const merged = mergeProgress(base, local, remote);
    expect(merged.antiRepetition.vocab).toEqual(['vocab-3', 'vocab-1', 'vocab-4', 'vocab-2']);
    expect(merged.antiRepetition.reading).toEqual(['harbour-fog', 'bakery-queue']);
    expect(mergeProgress({ ...baseDoc(), antiRepetition: {} }, { ...baseDoc(), antiRepetition: {} }, { ...baseDoc(), antiRepetition: {} }).antiRepetition).toEqual({});
  });

  it('keeps onboarding completion and per-tour history across devices', () => {
    const base = { ...baseDoc(), onboarding: { completed: false, seen: {} } };
    const local = { ...base, onboarding: { completed: true, seen: { dashboard: { status: 'finished', at: stamp(2) } } } };
    const remote = { ...base, onboarding: { completed: false, seen: { coach: { status: 'skipped', at: stamp(3) } } } };
    const merged = mergeProgress(base, local, remote);
    expect(merged.onboarding.completed).toBe(true);
    expect(merged.onboarding.seen.dashboard.status).toBe('finished');
    expect(merged.onboarding.seen.coach.status).toBe('skipped');
    expect(mergeProgress({ ...baseDoc(), onboarding: undefined }, { ...baseDoc(), onboarding: undefined }, { ...baseDoc(), onboarding: { completed: true, seen: {} } }).onboarding.completed).toBe(true);
  });
});
