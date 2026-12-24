import { describe, expect, it } from 'vitest';
import { buildAnalyticsReport, speedChangeText } from './analytics.js';

const NOW = new Date('2026-12-24T10:00:00Z');
const day = (n) => new Date(NOW.getTime() - n * 86400000).toISOString();

function ses(slug, { correct = 6, total = 12, date = day(0), medianMs = 900, level = 3, minutes = 2, skill = 'attention' } = {}) {
  return { id: 's' + Math.random().toString(36).slice(2), gameSlug: slug, skill, correct, total, accuracy: correct / total, medianMs, level, minutes, date };
}

function base(over = {}) {
  return { sessions: [], gameStats: {}, programs: {}, fitTest: null, setup: { timezone: 'UTC' }, settings: {}, focus: [], ...over };
}

describe('analytics report', () => {
  it('returns meaningful empty states and never invents history', () => {
    const r = buildAnalyticsReport(base(), NOW);
    expect(r.empty).toBe(true);
    expect(r.totals.sessions).toBe(0);
    expect(r.totals.minutes).toBe(0);
    expect(r.totals.accuracy).toBeNull();
    expect(r.totals.medianMs).toBeNull();
    expect(r.personalBests).toEqual([]);
    expect(r.strengths).toEqual([]);
    expect(r.improvementAreas).toEqual([]);
    expect(r.programComparisons).toEqual([]);
    expect(r.weeklySummary.sessions).toBe(0);
    expect(r.weeklySummary.accuracy).toBeNull();
    expect(r.monthlySummary.sessions).toBe(0);
    expect(r.weeklyTrend).toHaveLength(8);
    expect(r.weeklyTrend.every((w) => w.sessions === 0 && w.accuracy === null)).toBe(true);
    expect(r.monthlyTrend).toHaveLength(6);
    expect(r.monthlyTrend.every((m) => m.sessions === 0)).toBe(true);
    expect(r.calendar).toHaveLength(84);
    expect(r.calendar.every((d) => d.sessions === 0 && d.level === 0)).toBe(true);
    expect(r.difficulty.enoughData).toBe(false);
    expect(r.skillTrends.every((s) => s.sessions === 0 && s.accuracy === null)).toBe(true);
    expect(r.reassessments === undefined).toBe(true);
    expect(r.reassessment.due).toBe(true);
  });

  it('computes totals, weekly and monthly summaries from real sessions only', () => {
    const data = base({
      sessions: [
        ses('go-no-go', { correct: 9, date: day(0), medianMs: 500, minutes: 3 }),
        ses('go-no-go', { correct: 8, date: day(2), medianMs: 600, minutes: 2 }),
        ses('mental-math', { correct: 6, date: day(6), medianMs: 1200, minutes: 2, skill: 'number-skills' }),
        ses('mental-math', { correct: 5, date: day(20), medianMs: 1500, minutes: 2, skill: 'number-skills' }),
        ses('decision-matrix', { correct: 11, date: day(45), medianMs: 0, minutes: 2, skill: 'self-control' }),
      ],
      gameStats: { 'go-no-go': { best: 120, sessions: 2, bestLevel: 4 }, 'mental-math': { best: 90, sessions: 2, bestLevel: 5 } },
    });
    const r = buildAnalyticsReport(data, NOW);
    expect(r.empty).toBe(false);
    expect(r.totals.sessions).toBe(5);
    expect(r.totals.minutes).toBe(11);
    expect(r.totals.activeDays).toBe(5);
    expect(r.totals.bestScore).toBe(120);
    expect(r.weeklySummary.sessions).toBe(3);
    expect(r.weeklySummary.minutes).toBe(7);
    expect(r.weeklySummary.activeDays).toBe(3);
    expect(r.weeklySummary.accuracy).toBeCloseTo(23 / 36, 3);
    expect(r.weeklySummary.medianMs).toBe(600);
    expect(r.weeklySummary.topSkill.id).toBe('attention');
    expect(r.monthlySummary.sessions).toBe(4);
    expect(r.monthlySummary.activeDays).toBe(4);
    expect(r.weeklyTrend[7].sessions).toBe(2); // current week: day 0 and day 2
    expect(r.weeklyTrend.find((w) => w.sessions === 1)).toBeTruthy();
    expect(r.calendar.filter((d) => d.sessions > 0).length).toBe(5); // last 84 days: days 0,2,6,20,45 are all inside
  });

  it('computes per-skill trends, speed change, strengths and improvement areas', () => {
    const data = base({
      sessions: [
        ses('go-no-go', { correct: 11, date: day(0), medianMs: 400, skill: 'attention' }),
        ses('go-no-go', { correct: 11, date: day(1), medianMs: 420, skill: 'attention' }),
        ses('go-no-go', { correct: 11, date: day(2), medianMs: 450, skill: 'attention' }),
        ses('go-no-go', { correct: 7, date: day(9), medianMs: 700, skill: 'attention' }),
        ses('go-no-go', { correct: 7, date: day(10), medianMs: 720, skill: 'attention' }),
        ses('go-no-go', { correct: 7, date: day(11), medianMs: 710, skill: 'attention' }),
        ses('mental-math', { correct: 4, date: day(0), medianMs: 1400, skill: 'number-skills' }),
        ses('mental-math', { correct: 4, date: day(1), medianMs: 1300, skill: 'number-skills' }),
        ses('mental-math', { correct: 4, date: day(2), medianMs: 1350, skill: 'number-skills' }),
        ses('mental-math', { correct: 9, date: day(9), medianMs: 1100, skill: 'number-skills' }),
        ses('mental-math', { correct: 9, date: day(10), medianMs: 1150, skill: 'number-skills' }),
        ses('mental-math', { correct: 9, date: day(12), medianMs: 1050, skill: 'number-skills' }),
      ],
    });
    const r = buildAnalyticsReport(data, NOW);
    const att = r.skillTrends.find((s) => s.id === 'attention');
    const num = r.skillTrends.find((s) => s.id === 'number-skills');
    expect(att.recentAccuracy).toBeCloseTo(11 / 12, 3);
    expect(att.earlierAccuracy).toBeCloseTo(7 / 12, 3);
    expect(att.trend).toBeGreaterThan(0.3);
    expect(att.medianMs).toBe(423);
    expect(att.previousMedianMs).toBe(710);
    expect(att.speedDeltaPct).toBeLessThan(-30);
    expect(att.status).toBe('strong');
    expect(num.recentAccuracy).toBeCloseTo(4 / 12, 3);
    expect(num.trend).toBeLessThan(-0.3);
    expect(num.status).toBe('needs-practice');
    expect(r.strengths[0].id).toBe('attention');
    expect(r.improvementAreas[0].id).toBe('number-skills');
  });

  it('builds personal bests from game stats and real session accuracy', () => {
    const data = base({
      sessions: [ses('go-no-go', { correct: 9, skill: 'attention' }), ses('go-no-go', { correct: 3, skill: 'attention' })],
      gameStats: { 'go-no-go': { best: 120, sessions: 2, bestLevel: 4 }, unknown: { best: 50, sessions: 1 } },
    });
    const r = buildAnalyticsReport(data, NOW);
    expect(r.personalBests).toHaveLength(1);
    expect(r.personalBests[0].name).toBe('Go No-Go');
    expect(r.personalBests[0].best).toBe(120);
    expect(r.personalBests[0].accuracy).toBeCloseTo(0.5, 3);
    expect(r.personalBests[0].bestLevel).toBe(4);
  });

  it('reports difficulty progression only when at least 3 recent and 3 earlier leveled sessions exist', () => {
    const few = base({ sessions: Array.from({ length: 4 }, (_, i) => ses('go-no-go', { date: day(i), level: 3 + i })) });
    expect(buildAnalyticsReport(few, NOW).difficulty.enoughData).toBe(false);
    const sessions = [
      ...Array.from({ length: 5 }, (_, i) => ses('go-no-go', { date: day(i), level: 5 })),
      ...Array.from({ length: 5 }, (_, i) => ses('go-no-go', { date: day(i + 6), level: 3 })),
    ];
    const r = buildAnalyticsReport(base({ sessions }), NOW);
    expect(r.difficulty.enoughData).toBe(true);
    expect(r.difficulty.recentAverage).toBe(5);
    expect(r.difficulty.previousAverage).toBe(3);
    expect(r.difficulty.delta).toBe(2);
    expect(r.difficulty.highestLevel).toBe(5);
  });

  it('builds before-and-after comparisons from saved program assessments', () => {
    const data = base({
      programs: {
        'word-power': {
          difficulty: 'foundation', completedAt: day(1),
          baseline: { accuracy: 3 / 12, score: 40 }, final: { accuracy: 6 / 12, score: 70 },
        },
        'focus-reset': { baseline: { accuracy: 0.5 }, final: null },
      },
    });
    const r = buildAnalyticsReport(data, NOW);
    expect(r.programComparisons).toHaveLength(1);
    const c = r.programComparisons[0];
    expect(c.id).toBe('word-power');
    expect(c.name).toBe('Word Power');
    expect(c.preAccuracy).toBe(0.25);
    expect(c.postAccuracy).toBe(0.5);
    expect(c.deltaPoints).toBe(25);
    expect(c.preScore).toBe(40);
    expect(c.postScore).toBe(70);
  });

  it('offers recommendations from real priorities and a reassessment note', () => {
    const r = buildAnalyticsReport(base({ fitTest: { history: [{ date: day(3) }] } }), NOW);
    expect(r.recommendations).toHaveLength(3);
    for (const x of r.recommendations) expect(x.reason).toBeTruthy();
    expect(r.reassessment.hasBaseline).toBe(true);
    expect(r.reassessment.due).toBe(false);
  });

  it('formats speed change text plainly', () => {
    expect(speedChangeText(null)).toMatch(/needs more timed sessions/);
    expect(speedChangeText(0)).toMatch(/same speed/);
    expect(speedChangeText(-120)).toBe('120 ms faster than before');
    expect(speedChangeText(80)).toBe('80 ms slower than before');
  });
});
