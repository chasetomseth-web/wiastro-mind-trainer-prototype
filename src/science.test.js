import { describe, expect, it } from 'vitest';
import * as data from './data.js';

// Collect every user-facing string from the content module (static data only; functions skipped).
function collectStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
  return out;
}

const CONTENT_STRINGS = Object.entries(data)
  .filter(([name]) => !['GAME_MAP', 'SKILL_MAP', 'ARTICLE_MAP'].includes(name))
  .flatMap(([, value]) => collectStrings(value));

const NEGATION = /\b(not|no|never|without|cannot|nothing)\b|n['’]t\b/i;

// Phrases that must not be claimed as fact. A sentence may mention one only with a
// negation ("not a higher IQ", "no single habit guarantees").
const CLAIM_RULES = [
  { name: 'IQ claim', re: /\bIQ\b/i },
  { name: 'brain age claim', re: /brain[- ]age/i },
  { name: 'dementia or Alzheimer claim', re: /\b(dementia|alzheimer'?s?)\b/i },
  { name: 'prevention or cure claim', re: /\b(prevents?|cures?|reverses?|stops?)\s+(dementia|alzheimer|memory loss|cognitive decline|age[- ]related)/i },
  { name: 'clinical validation claim', re: /clinically (proven|validated|effective|tested)/i },
  { name: 'scientific proof claim', re: /scientifically proven/i },
  { name: 'medical approval claim', re: /\bmedically (proven|approved)\b/i },
  { name: 'guarantee claim', re: /\bguarantee[sd]?\b/i },
  { name: 'boost intelligence claim', re: /\b(boost|raise|increase)[sd]?\s+(your\s+)?(IQ|intelligence|brainpower)\b/i },
  { name: 'validated test claim', re: /\bvalidated (cognitive|brain|clinical)\s+(test|assessment)/i },
  { name: 'fake competition claim', re: /\b(podium|top three of|leaderboard)\b/i },
];

function findClaimViolations(strings) {
  const violations = [];
  for (const raw of strings) {
    // Split into sentences so an honest negation in the same sentence is respected.
    const sentences = String(raw).split(/(?<=[.!?])\s+|\n+/);
    for (const sentence of sentences) {
      for (const rule of CLAIM_RULES) {
        if (rule.re.test(sentence) && !NEGATION.test(sentence)) {
          violations.push({ rule: rule.name, sentence: sentence.trim().slice(0, 180) });
        }
      }
    }
  }
  return violations;
}

// A summary shaped exactly like computeMetrics() in src/store.jsx.
function baseSummary() {
  return {
    sessions: 0, minutes: 0, accuracy: 0, skillsTrained: 0, daysTrained: 0,
    currentStreak: 0, longestStreak: 0, bestAccuracy: 0, fastestMedian: Infinity,
    reactionMs: Infinity, quickHands: false, sharpSession: false, domainMastery: false,
    lessonsDone: 0, articlesRead: 0, reviews: 0, records: 0, sessionsToday: [],
    sessionsWeek: 0, memoryDue: { due: 0, started: 0, total: 0, decks: 0 },
    sessionDates: [], challenges: [], badges: 0, earned: [], points: 0, level: 1,
    levelName: 'Newcomer', nextLevelName: 'Finding a rhythm', pointsToNext: 50,
  };
}
function fullSummary() {
  return {
    ...baseSummary(),
    sessions: 60, minutes: 500, accuracy: 0.9, skillsTrained: 10, daysTrained: 40,
    currentStreak: 40, longestStreak: 45, bestAccuracy: 1, fastestMedian: 100,
    reactionMs: 100, quickHands: true, sharpSession: true, domainMastery: true,
    lessonsDone: 10, articlesRead: 12, reviews: 120, records: 6, sessionsWeek: 5,
    challenges: [{ id: 'c1', met: true }, { id: 'c2', met: false }],
  };
}

describe('content claims', () => {
  it('contains no unsupported medical, IQ, brain-age, guarantee or fake-ranking claims', () => {
    expect(CONTENT_STRINGS.length).toBeGreaterThan(500);
    expect(findClaimViolations(CONTENT_STRINGS)).toEqual([]);
  });

  it('the claim guard catches violating sentences and allows honest negations', () => {
    const bad = [
      'Your IQ will grow with this app.',
      'Our training targets dementia in older adults.',
      'Our training prevents memory loss.',
      'Clinically proven to sharpen focus.',
      'You can climb the podium today.',
    ];
    expect(findClaimViolations(bad).map((v) => v.rule)).toEqual([
      'IQ claim', 'dementia or Alzheimer claim', 'prevention or cure claim', 'clinical validation claim', 'fake competition claim',
    ]);
    const fine = [
      'The honest promise is sharper specific skills, not a higher IQ.',
      'No single habit guarantees how memory changes.',
      'Memory loss is not proven to be prevented by this app.',
    ];
    expect(findClaimViolations(fine)).toEqual([]);
  });
});

describe('trophies', () => {
  const ICONS = ['Flag', 'Repeat', 'CalendarCheck', 'Flame', 'Trophy', 'Target', 'Zap', 'Award', 'Layers', 'BookOpen', 'Medal'];

  it('has 15 trophies with unique ids and names, and uses only known icons', () => {
    expect(data.ACHIEVEMENTS).toHaveLength(15);
    expect(new Set(data.ACHIEVEMENTS.map((a) => a.id)).size).toBe(15);
    expect(new Set(data.ACHIEVEMENTS.map((a) => a.name)).size).toBe(15);
    for (const a of data.ACHIEVEMENTS) {
      expect(a.desc.length).toBeGreaterThan(8);
      expect(a.threshold.length).toBeGreaterThan(2);
      expect(ICONS).toContain(a.icon);
      expect(typeof a.check).toBe('function');
    }
  });

  it('every check returns a boolean for an empty summary and is false with no training', () => {
    for (const a of data.ACHIEVEMENTS) {
      expect(typeof a.check(baseSummary())).toBe('boolean');
      expect(a.check(baseSummary())).toBe(false);
    }
  });

  it('every trophy is reachable with real training numbers', () => {
    for (const a of data.ACHIEVEMENTS) expect(a.check(fullSummary())).toBe(true);
  });

  it('the challenge trophy fires only when a real challenge target is met', () => {
    const trophy = data.ACHIEVEMENTS.find((a) => a.id === 'challenge-met');
    expect(trophy).toBeTruthy();
    expect(trophy.icon).toBe('Medal');
    expect(trophy.check(baseSummary())).toBe(false);
    expect(trophy.check({ ...baseSummary(), challenges: [{ met: false }] })).toBe(false);
    expect(trophy.check({ ...baseSummary(), challenges: [{ met: true }] })).toBe(true);
  });

  it('has no trophy based on a podium, leaderboard or top-three placement', () => {
    for (const a of data.ACHIEVEMENTS) {
      const text = `${a.id} ${a.name} ${a.desc} ${a.threshold}`.toLowerCase();
      expect(text).not.toMatch(/podium|leaderboard|top three/);
    }
  });
});

describe('profile card collection', () => {
  it('has 24 cards and every card has an attainable training unlock rule', () => {
    expect(data.PROFILE_CARDS).toHaveLength(24);
    for (const card of data.PROFILE_CARDS) {
      expect(['sessions', 'streak', 'domain-sessions']).toContain(card.unlock.type);
      expect(card.unlock.threshold).toBeGreaterThanOrEqual(1);
      expect(card.need.length).toBeGreaterThan(8);
    }
  });
});

describe('exercise library data', () => {
  it('has 126 exercises with unique slugs and names across 12 skills', () => {
    expect(data.GAMES).toHaveLength(126);
    expect(new Set(data.GAMES.map((g) => g.slug)).size).toBe(126);
    expect(new Set(data.GAMES.map((g) => g.name)).size).toBe(126);
    expect(data.SKILLS).toHaveLength(12);
    for (const g of data.GAMES) {
      expect(data.SKILLS.some((s) => s.id === g.skill)).toBe(true);
      expect(g.desc.length).toBeGreaterThan(15);
      expect([2, 3]).toContain(g.minutes);
    }
  });

  it('maps every exercise to one of the 16 engines exactly once', () => {
    const groups = data.ENGINE_GROUPS;
    expect(Object.keys(groups)).toHaveLength(16);
    const listed = Object.values(groups).flat();
    expect(listed).toHaveLength(126);
    expect(new Set(listed).size).toBe(126);
    for (const g of data.GAMES) {
      expect(groups[g.engine]).toContain(g.name);
    }
  });

  it('does not present placeholder lessons or articles as finished content', () => {
    expect(data.ALL_LESSONS).toHaveLength(15);
    expect(data.ALL_LESSONS.every((l) => l.live === true)).toBe(true);
    expect(data.ARTICLES).toHaveLength(24);
    expect(data.ARTICLES.every((a) => a.live === true)).toBe(true);
  });
});
