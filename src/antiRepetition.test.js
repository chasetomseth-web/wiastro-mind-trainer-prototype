import { describe, it, expect } from 'vitest';
import {
  recordRecent, pickFresh, recentCoverage, tierForLevel, pickFromBank, mergeAntiRepetition,
  buildOptions, RECENT_LIMIT,
} from './antiRepetition.js';
import { VOCAB_BANK, LOGIC_BANK, ANALOGY_BANK, SOCIAL_BANK, READING_BANK, choiceFromItem } from './contentBanks.js';

const items = Array.from({ length: 10 }, (_, i) => ({ id: 'q' + i, level: (i % 5) + 1 }));
const key = (x) => x.id;

describe('anti-repetition core', () => {
  it('records newest first, removes old duplicates and caps the list', () => {
    let h = [];
    for (let i = 0; i < RECENT_LIMIT + 5; i++) h = recordRecent(h, 'k' + i);
    expect(h).toHaveLength(RECENT_LIMIT);
    expect(h[0]).toBe('k' + (RECENT_LIMIT + 4));
    expect(h).not.toContain('k0');
    expect(recordRecent(['a', 'b', 'c'], 'c')).toEqual(['c', 'a', 'b']);
    expect(recordRecent(['a'], '')).toEqual(['a']);
  });

  it('does not repeat recent items while fresh items remain', () => {
    const recent = ['q0', 'q1', 'q2'];
    for (let n = 0; n < 50; n++) {
      const got = pickFresh(items, recent, key);
      expect(recent).not.toContain(got.id);
    }
    // Across a full run, every fresh item can be selected.
    const seen = new Set();
    for (let n = 0; n < 200; n++) seen.add(pickFresh(items, recent, key).id);
    expect([...seen].sort()).toEqual(['q3', 'q4', 'q5', 'q6', 'q7', 'q8', 'q9']);
  });

  it('handles an exhausted bank without repeating the immediate last item', () => {
    const allRecent = items.map((x) => x.id);
    const recent = [...allRecent, 'old1', 'old2'];
    for (let n = 0; n < 100; n++) {
      const got = pickFresh(items, recent, key);
      expect(got).toBeTruthy();
      expect(got.id).not.toBe(recent[0]);
    }
    const one = [{ id: 'only' }];
    expect(pickFresh(one, ['only'], key).id).toBe('only');
    expect(pickFresh([], ['x'], key)).toBeNull();
  });

  it('reports fresh and seen counts for a bank', () => {
    const cov = recentCoverage(items, ['q0', 'q1', 'nope'], key);
    expect(cov).toEqual({ total: 10, seen: 2, fresh: 8 });
  });

  it('maps player level 1..10 to five difficulty tiers', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(tierForLevel)).toEqual([1, 1, 2, 2, 3, 3, 4, 4, 5, 5]);
    expect(tierForLevel(undefined)).toBe(2);
  });

  it('prefers items in the current difficulty tier and widens when needed', () => {
    for (let n = 0; n < 50; n++) {
      const got = pickFromBank(items, 10, [], key);
      expect(got.level).toBe(5);
    }
    const tierEmpty = items.filter((x) => x.level !== 3);
    for (let n = 0; n < 50; n++) {
      expect([2, 4]).toContain(pickFromBank(tierEmpty, 5, [], key).level);
    }
    const allSeen = items.map((x) => x.id);
    expect(pickFromBank(items, 10, allSeen, key)).toBeTruthy();
    expect(pickFromBank([], 5, [], key)).toBeNull();
  });

  it('merges synced history per bank, unique and capped', () => {
    const merged = mergeAntiRepetition({ a: ['old', 'x'] }, { a: ['new', 'x'], b: ['p'] }, { a: ['remote', 'new'] });
    expect(merged.a).toEqual(['new', 'x', 'remote', 'old']);
    expect(merged.b).toEqual(['p']);
    const big = mergeAntiRepetition({}, { a: Array.from({ length: 60 }, (_, i) => 'l' + i) }, {});
    expect(big.a).toHaveLength(40);
    expect(mergeAntiRepetition(null, null, null)).toEqual({});
  });

  it('builds options from answer text and randomizes position', () => {
    const item = { answer: 'right', wrong: ['w1', 'w2', 'w3'] };
    const a = buildOptions(item, (x) => x);
    expect(a.options).toEqual(['right', 'w1', 'w2', 'w3']);
    expect(a.options[a.answer]).toBe('right');
    const b = buildOptions(item, (x) => x.slice().reverse());
    expect(b.options[b.answer]).toBe('right');
    expect(b.answer).toBe(3);
  });
});

describe('content banks and difficulty progression', () => {
  const banks = [
    ['vocabulary', VOCAB_BANK],
    ['logic', LOGIC_BANK],
    ['analogy', ANALOGY_BANK],
    ['social', SOCIAL_BANK],
  ];

  for (const [name, bank] of banks) {
    it(`${name} bank is valid, unique and covers all five difficulty tiers`, () => {
      expect(bank.length).toBeGreaterThanOrEqual(100);
      const ids = bank.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      const qs = bank.map((x) => (x.q || `${x.a}|${x.b}|${x.c}`).toLowerCase().replace(/\s+/g, ' ').trim());
      expect(new Set(qs).size).toBe(qs.length);
      for (const tier of [1, 2, 3, 4, 5]) {
        expect(bank.filter((x) => x.level === tier).length, `${name} tier ${tier}`).toBeGreaterThanOrEqual(15);
      }
      for (const item of bank) {
        expect(item.answer, item.id).toBeTruthy();
        expect(item.wrong, item.id).toHaveLength(3);
        expect(item.wrong, item.id).not.toContain(item.answer);
        expect(new Set([item.answer, ...item.wrong]).size, item.id).toBe(4);
        expect(item.explanation, item.id).toBeTruthy();
        expect(item.explanation.length, item.id).toBeGreaterThan(10);
        const made = choiceFromItem(item, (x) => x);
        expect(made.options[made.answer], item.id).toBe(item.answer);
        expect(made.options, item.id).toHaveLength(4);
        expect(made.key, item.id).toBeTruthy();
        expect(made.explanation, item.id).toBe(item.explanation);
      }
    });
  }

  it('reading bank covers at least 100 original passages with unique ids and all five tiers', () => {
    expect(READING_BANK.length).toBeGreaterThanOrEqual(100);
    expect(new Set(READING_BANK.map((x) => x.id)).size).toBe(READING_BANK.length);
    expect(new Set(READING_BANK.map((x) => x.passage)).size).toBe(READING_BANK.length);
    for (const tier of [1, 2, 3, 4, 5]) expect(READING_BANK.filter((x) => x.level === tier).length, `tier ${tier}`).toBeGreaterThanOrEqual(15);
  });

  it('social bank keeps feeling and response families separate, 50 each', () => {
    expect(SOCIAL_BANK.filter((x) => x.kind === 'feeling')).toHaveLength(50);
    expect(SOCIAL_BANK.filter((x) => x.kind === 'response')).toHaveLength(50);
  });

  it('higher logic tiers are harder on average by text length and not copies', () => {
    const low = LOGIC_BANK.filter((x) => x.level <= 2);
    const high = LOGIC_BANK.filter((x) => x.level >= 4);
    const avg = (list) => list.reduce((a, x) => a + x.q.length, 0) / list.length;
    expect(avg(high)).toBeGreaterThan(avg(low));
    expect(high.filter((x) => /always|must|only|unless|every|if/i.test(x.q)).length).toBeGreaterThan(low.filter((x) => /always|must|only|unless|every|if/i.test(x.q)).length);
  });
});
