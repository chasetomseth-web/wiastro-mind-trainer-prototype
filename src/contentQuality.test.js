import { describe, expect, it } from 'vitest';
import { GAMES, SKILLS } from './data.js';
import { LANDING_SKILLS } from './landingData.js';
import { VOCAB_BANK, ANALOGY_BANK, LOGIC_BANK, SOCIAL_BANK, READING_BANK, makeBankQuestion } from './contentBanks.js';
import { recordRecent, pickFreshGenerated, tierForLevel, RECENT_LIMIT } from './antiRepetition.js';
import { makeAnalogyQuestion } from './games.jsx';

const BANKS = { vocab: VOCAB_BANK, analogy: ANALOGY_BANK, logic: LOGIC_BANK, social: SOCIAL_BANK, reading: READING_BANK };
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

function seeded(seed = 12345) {
  let x = seed >>> 0;
  return () => {
    x = (1664525 * x + 1013904223) >>> 0;
    return x / 4294967296;
  };
}

function questionText(item) {
  if (item.q) return item.q;
  if (item.question) return item.question;
  if (item.a) return `${item.a} is to ${item.b} as ${item.c} is to`;
  return '';
}

function optionList(item) {
  if (Array.isArray(item.options)) return item.options;
  return [item.answer, ...(item.wrong || [])];
}

describe('Batch 2 content quality audit', () => {
  it('keeps the lightweight landing skill list in sync with the catalog', () => {
    expect(LANDING_SKILLS.map((s) => [s.id, s.name, s.blurb, s.count])).toEqual(
      SKILLS.map((s) => [s.id, s.name, s.blurb, GAMES.filter((g) => g.skill === s.id).length]),
    );
  });

  it('reconciles all 126 exercises: 45 question-based, 81 procedural, 16 engines', () => {
    expect(GAMES).toHaveLength(126);
    const engines = new Set(GAMES.map((g) => g.engine));
    expect(engines.size).toBe(16);
    const byEngine = {};
    for (const g of GAMES) byEngine[g.engine] = (byEngine[g.engine] || 0) + 1;
    expect(byEngine['mental-math']).toBe(8);
    expect(byEngine['path-planner']).toBe(13);
    const questionEngines = ['sequence-logic', 'word-analogy', 'mental-math', 'emotion-recognition'];
    const questionCount = questionEngines.reduce((n, e) => n + byEngine[e], 0);
    expect(questionCount).toBe(45);
    expect(126 - questionCount).toBe(81);
  });

  it('has 100 or more items in every subject bank and full tier coverage', () => {
    for (const [name, bank] of Object.entries(BANKS)) {
      expect(bank.length, name).toBeGreaterThanOrEqual(100);
      const tiers = {};
      for (const item of bank) {
        expect(item.level, name).toBeGreaterThanOrEqual(1);
        expect(item.level, name).toBeLessThanOrEqual(5);
        tiers[item.level] = (tiers[item.level] || 0) + 1;
      }
      for (let t = 1; t <= 5; t++) expect(tiers[t], `${name} tier ${t}`).toBeGreaterThanOrEqual(15);
    }
    const total = Object.values(BANKS).reduce((n, b) => n + b.length, 0);
    expect(total).toBeGreaterThanOrEqual(500);
  });

  it('has unique ids, prompts, passages and options, with no repeated distractor', () => {
    for (const [name, bank] of Object.entries(BANKS)) {
      const ids = new Set();
      const prompts = new Set();
      const passages = new Set();
      const titles = new Set();
      for (const item of bank) {
        expect(ids.has(item.id), `${name} id ${item.id}`).toBe(false);
        ids.add(item.id);
        const q = questionText(item);
        expect(typeof q === 'string' && q.trim().length > 5, `${name} ${item.id} question`).toBe(true);
        expect(prompts.has(norm(q)), `${name} duplicate prompt ${item.id}`).toBe(false);
        prompts.add(norm(q));
        if (name === 'reading') {
          expect(passages.has(norm(item.passage)), `duplicate passage ${item.id}`).toBe(false);
          passages.add(norm(item.passage));
          expect(titles.has(norm(item.title)), `duplicate title ${item.id}`).toBe(false);
          titles.add(norm(item.title));
          expect(item.passage.length).toBeGreaterThan(250);
        }
        const options = optionList(item);
        expect(options, `${name} ${item.id} options`).toHaveLength(4);
        const normOpts = options.map(norm);
        expect(new Set(normOpts).size, `${name} ${item.id} unique options`).toBe(4);
        for (const o of options) expect(String(o).trim().length).toBeGreaterThan(0);
        expect(typeof item.explanation === 'string' && item.explanation.trim().length > 20, `${name} ${item.id} explanation`).toBe(true);
        if (name === 'reading') {
          expect(Number.isInteger(item.answer) && item.answer >= 0 && item.answer < 4, `${name} ${item.id} answer index`).toBe(true);
        } else {
          expect(item.wrong, `${name} ${item.id} wrong`).toHaveLength(3);
          expect(new Set(item.wrong.map(norm)).size, `${name} ${item.id} unique wrong`).toBe(3);
          expect(item.wrong.map(norm), `${name} ${item.id} answer not in wrong`).not.toContain(norm(item.answer));
        }
      }
    }
  });

  it('keeps corrected logic items sound', () => {
    const byId = Object.fromEntries(LOGIC_BANK.map((x) => [x.id, x]));
    expect(byId['logic-25'].answer).toBe('Priya did not travel by train');
    expect(byId['logic-28'].answer).toBe('It is not a biography');
    expect(byId['logic-42'].answer).toBe('Gus');
    expect(byId['logic-58'].answer).toBe('1');
    expect(byId['logic-48'].q).toMatch(/exactly one key/);
    expect(byId['logic-48'].q).toMatch(/different keys/);
    expect(byId['logic-52'].answer).toBe('No launch in the report used an untested backup');
    for (const id of ['logic-45', 'logic-58']) {
      expect(byId[id].explanation.length, id).toBeGreaterThan(60);
    }
  });

  it('does not pick an immediate repeat and gives four unique options in normal play', () => {
    const rng = seeded(7);
    const draw = (name, level, recent) => {
      if (name === 'reading') return makeAnalogyQuestion('reading-comprehension', level, recent, rng);
      if (name === 'analogy') return makeAnalogyQuestion('verbal-analogies', level, recent, rng);
      return makeBankQuestion(BANKS[name], level, recent, rng);
    };
    for (const name of Object.keys(BANKS)) {
      let recent = [];
      let prev = null;
      for (let i = 0; i < 120; i++) {
        const q = draw(name, 5, recent);
        expect(q, name).toBeTruthy();
        expect(new Set(q.options).size, `${name} options`).toBe(4);
        expect(q.key, name).not.toBe(prev);
        recent = recordRecent(recent, q.key);
        prev = q.key;
      }
    }
  });

  it('simulates 60 days of daily sessions with no repeat inside the 30-item window', () => {
    const rng = seeded(2026);
    const days = 60;
    const picksPerDay = 24;
    const draw = (name, level, recent) => {
      if (name === 'reading') return makeAnalogyQuestion('reading-comprehension', level, recent, rng);
      if (name === 'analogy') return makeAnalogyQuestion('verbal-analogies', level, recent, rng);
      return makeBankQuestion(BANKS[name], level, recent, rng);
    };
    for (const [name, bank] of Object.entries(BANKS)) {
      let recent = [];
      const seen = new Set();
      const draws = [];
      for (let day = 0; day < days; day++) {
        for (let i = 0; i < picksPerDay; i++) {
          // Move through levels 1..10 across the day, like mixed training.
          const level = 1 + ((day + i) % 10);
          const q = draw(name, level, recent);
          expect(q, `${name} draw ${day}/${i}`).toBeTruthy();
          const window = draws.slice(-RECENT_LIMIT);
          expect(window.includes(q.key), `${name} repeated ${q.key} inside the recent window`).toBe(false);
          draws.push(q.key);
          seen.add(q.key);
          recent = recordRecent(recent, q.key);
        }
      }
      expect(seen.size, `${name} coverage over 60 days`).toBe(bank.length);
    }
  });

  it('stores at most one key per item in recent history and keeps tier mapping stable', () => {
    let recent = [];
    for (let i = 0; i < 80; i++) recent = recordRecent(recent, `k-${i % 10}`);
    expect(recent).toHaveLength(10);
    expect(new Set(recent).size).toBe(10);
    expect(tierForLevel(1)).toBe(1);
    expect(tierForLevel(4)).toBe(2);
    expect(tierForLevel(10)).toBe(5);
  });

  it('gives every item a full explanation with no draft markers', () => {
    const draft = /wait\s*[—-]|TODO|FIXME|intended inference|lorem ipsum|placeholder/i;
    for (const [name, bank] of Object.entries(BANKS)) {
      for (const item of bank) {
        const text = String(item.explanation || '').trim();
        expect(text.length, `${name} ${item.id} explanation is at least 45 characters`).toBeGreaterThanOrEqual(45);
        expect(draft.test(text), `${name} ${item.id} has no draft marker`).toBe(false);
      }
    }
  });

  it('keeps all 126 exercise ids and avoids names that promise a different engine', () => {
    const renames = {
      'face-recall': 'Symbol Recall',
      'face-recognition': 'Symbol Pairs',
      'face-facts': 'Social Cues',
      'memory-palace': 'Pathway Grid',
      'sound-sweeps': 'Symbol Sweeps',
      '3d-shapes': 'Grid Shape Rotation',
      'cube-rotation': 'Mirror Finder',
      'synonym-search': 'Word Relation',
      'antonym-challenge': 'Pair Relation',
    };
    expect(GAMES).toHaveLength(126);
    for (const [slug, name] of Object.entries(renames)) {
      const game = GAMES.find((g) => g.slug === slug);
      expect(game, `${slug} still exists`).toBeTruthy();
      expect(game.name, `${slug} display name`).toBe(name);
    }
  });

  it('procedural helper avoids recent round keys and falls back safely', () => {
    const generated = [];
    const round = pickFreshGenerated(['same'], (i) => {
      generated.push(i);
      return { key: i < 3 ? 'same' : 'new' };
    }, (x) => x.key);
    expect(round.key).toBe('new');
    expect(generated.length).toBe(4);
    const fallback = pickFreshGenerated(['only'], () => ({ key: 'only' }), (x) => x.key, 3);
    expect(fallback.key).toBe('only');
    expect(pickFreshGenerated([], () => null)).toBeNull();
  });
});
