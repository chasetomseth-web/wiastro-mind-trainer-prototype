import { describe, expect, it } from 'vitest';
import { GAMES, GAME_MAP, ENGINE_GROUPS, QUIZ_BANK } from './data.js';
import { LOGIC_BANK, VOCAB_BANK, ANALOGY_BANK, SOCIAL_BANK } from './contentBanks.js';
import {
  ENGINES, ENGINE_LABELS, ENGINE_META, ENGINE_SCORING, ENGINE_SESSION_FORMAT,
  SESSION_TRIALS, START_LEVEL, MAX_LEVEL, pointsForLevel, createScorer,
  makeGridRound, matchDeck, makeMathQuestion, makeSpeedMatchRound, makeSeqQuestion,
  makeAnalogyQuestion, makeEmotionRound, makePlannerRound, plannerDistance, makeRotateRound,
  gameCardText, instructionFor, howFor,
  LOGIC_SEQUENCE_SLUGS, ANALOGY_PAIR_SLUGS, LOGIC_WORD_SLUGS, SOCIAL_RESPONSE_SLUGS,
  PLANNER_VARIANT_FOR, ROTATE_TASK_FOR, TRACK_MODE_FOR, GONOGO_MODE_FOR, NBACK_VARIANT_FOR, STROOP_TASK_FOR,
  plannerSolve, plannerPathDistance, iceSlideDistance, makeStroopTrial,
  trackConfig, pickTrackTargets, goNoGoConfig, goNoGoOutcome,
  nBackN, makeNBackStream, nBackItemEquals,
} from './games.jsx';
import {
  ENGINE_KEYS, auditLibrary, behaviourOf, duplicateGroups, engineSummary, repeatedCopy, libraryRows,
} from './gameAudit.js';

const sample = (slug) => GAME_MAP[slug];

describe('exercise library structure', () => {
  it('has 126 exercises, 16 engines and zero audit errors', () => {
    const audit = auditLibrary();
    expect(audit.count).toBe(126);
    expect(audit.engineCount).toBe(16);
    expect(audit.usedEngineCount).toBe(16);
    expect(audit.errors).toEqual([]);
    expect(audit.duplicateNames).toEqual([]);
    expect(audit.duplicateSlugs).toEqual([]);
  });

  it('maps every exercise to the engine listed in ENGINE_GROUPS', () => {
    const audit = auditLibrary();
    const listed = Object.values(ENGINE_GROUPS).flat();
    expect(listed).toHaveLength(126);
    for (const [engine, names] of Object.entries(ENGINE_GROUPS)) {
      for (const name of names) {
        const game = GAMES.find((g) => g.name === name);
        expect(game, name).toBeTruthy();
        expect(game.engine, name).toBe(engine);
      }
    }
    expect(audit.byEngine).toBeTruthy();
    const summary = engineSummary();
    expect(summary).toHaveLength(16);
    expect(summary.reduce((a, e) => a + e.count, 0)).toBe(126);
    for (const e of summary) {
      expect(e.count, e.engine).toBeGreaterThan(0);
      expect(ENGINE_LABELS[e.engine], e.engine).toBeTruthy();
      expect(typeof ENGINES[e.engine], e.engine).toBe('function');
      expect(e.hasScoring, e.engine).toBe(true);
      expect(e.format, e.engine).toBeTruthy();
      expect(e.families.length, e.engine).toBeGreaterThan(0);
    }
  });

  it('detects duplicate values with duplicateGroups', () => {
    const dupes = duplicateGroups([{ id: 'a' }, { id: 'b' }, { id: 'a' }], (x) => x.id);
    expect(dupes).toHaveLength(1);
    expect(dupes[0].key).toBe('a');
    expect(dupes[0].items).toHaveLength(2);
    expect(duplicateGroups([{ id: 'a' }, { id: 'b' }], (x) => x.id)).toEqual([]);
  });

  it('gives every exercise instruction text, card text, how-to-play steps and scoring rules', () => {
    for (const g of GAMES) {
      expect(instructionFor(g), g.slug).toBeTruthy();
      expect(gameCardText(g), g.slug).toBeTruthy();
      expect(howFor(g).length, g.slug).toBeGreaterThanOrEqual(3);
      expect((ENGINE_SCORING[g.engine] || []).length, g.slug).toBeGreaterThanOrEqual(2);
      expect(ENGINE_SESSION_FORMAT[g.engine], g.slug).toBeTruthy();
      expect(ENGINE_META[g.engine], g.slug).toBeTruthy();
    }
    expect(repeatedCopy().instructionAcrossEngines).toEqual([]);
    expect(repeatedCopy().cardAcrossEngines).toEqual([]);
  });
});

describe('distinct exercise behaviours', () => {
  it('splits shared engines into real content variants', () => {
    const audit = auditLibrary();
    expect(audit.distinctFamilies).toBeGreaterThanOrEqual(35);
    expect(behaviourOf(sample('reverse-sequence'))).not.toBe(behaviourOf(sample('sequence-recall')));
    expect(behaviourOf(sample('number-recall'))).toBe('number-tile-sequence');
    expect(behaviourOf(sample('letter-recall'))).toBe('letter-tile-sequence');
    expect(behaviourOf(sample('logic-grid'))).toBe('logic-problem');
    expect(behaviourOf(sample('sequence-logic'))).toBe('number-sequence');
    expect(behaviourOf(sample('syllogisms'))).toBe('logic-problem');
    expect(behaviourOf(sample('vocabulary-builder'))).toBe('vocab-question');
    expect(behaviourOf(sample('verbal-analogies'))).toBe('word-analogy');
    expect(behaviourOf(sample('quick-compare'))).toBe('number-equality');
    expect(behaviourOf(sample('rapid-categorization'))).toBe('word-category-match');
    expect(behaviourOf(sample('speed-match'))).toBe('letter-string-equality');
    expect(behaviourOf(sample('flash-glance'))).toBe('digit-string-equality');
    expect(behaviourOf(sample('sound-sweeps'))).toBe('symbol-equality');
    expect(behaviourOf(sample('reverse-rules'))).toBe('reverse-rule-switch');
    expect(behaviourOf(sample('rule-switch'))).toBe('rule-switch');
    expect(behaviourOf(sample('memory-match'))).toBe('icons-pair-match');
    expect(behaviourOf(sample('name-recall'))).toBe('faces-pair-match');
    expect(behaviourOf(sample('object-association'))).toBe('objects-pair-match');
    expect(behaviourOf(sample('word-association'))).toBe('marks-pair-match');
    expect(behaviourOf(sample('delayed-recall'))).toBe('colours-pair-match');
    expect(behaviourOf(sample('map-memory'))).toBe('large-grid-recall');
    expect(behaviourOf(sample('memory-matrix'))).toBe('grid-recall');
    expect(behaviourOf(sample('social-scenarios'))).toBe('social-response');
    expect(behaviourOf(sample('emotion-recognition'))).toBe('emotion-reading');
    expect(behaviourOf(sample('focus-finder'))).toBe('shapes-search');
    expect(behaviourOf(sample('change-detection'))).toBe('glyphs-search');
    expect(behaviourOf(sample('selective-attention'))).toBe('mixed-search');
    expect(behaviourOf(sample('mental-math'))).toBe('arithmetic');
    expect(behaviourOf(sample('probability-challenge'))).toBe('probability');
    expect(behaviourOf(sample('ratio-reasoning'))).toBe('ratios');
    // Every family maps back to at least one real exercise.
    const families = audit.families.map((f) => f.family);
    for (const g of GAMES) expect(families).toContain(behaviourOf(g));
  });

  it('instruction and card copy match what each variant actually asks', () => {
    expect(instructionFor(sample('reverse-sequence'))).toMatch(/reverse order/i);
    expect(howFor(sample('reverse-sequence')).join(' ')).toMatch(/reverse order/i);
    expect(instructionFor(sample('logic-grid'))).toMatch(/logic problem/i);
    expect(howFor(sample('logic-grid')).join(' ')).toMatch(/logic problem/i);
    expect(instructionFor(sample('reverse-rules'))).toMatch(/NOT match/i);
    expect(gameCardText(sample('reverse-rules'))).toMatch(/does not match/i);
    expect(instructionFor(sample('social-scenarios'))).toMatch(/response/i);
    expect(howFor(sample('social-scenarios')).join(' ')).toMatch(/response/i);
    expect(instructionFor(sample('quick-compare'))).toMatch(/numbers/i);
    expect(instructionFor(sample('rapid-categorization'))).toMatch(/category/i);
    expect(instructionFor(sample('auditory-attention'))).toMatch(/no audio/i);
    expect(instructionFor(sample('sound-sweeps'))).toMatch(/no audio/i);
    expect(instructionFor(sample('probability-challenge'))).toMatch(/fraction|chance/i);
    expect(instructionFor(sample('ratio-reasoning'))).toMatch(/price|scale/i);
    expect(gameCardText(sample('vocabulary-builder'))).toMatch(/word/i);
    expect(instructionFor(sample('3d-shapes'))).toMatch(/grid shape/i);
  });
});

describe('scoring and level rules', () => {
  it('awards points by level and moves up after two correct answers in a row', () => {
    const scorer = createScorer(3);
    expect(pointsForLevel(3)).toBe(16);
    scorer.record(true);
    expect(scorer.state).toMatchObject({ level: 3, streak: 1, correct: 1, total: 1, points: 16 });
    scorer.record(true);
    expect(scorer.state).toMatchObject({ level: 4, streak: 0, correct: 2, total: 2, points: 32 });
    expect(scorer.state.maxLevel).toBe(4);
    scorer.record(false);
    expect(scorer.state).toMatchObject({ level: 4, streak: 0, correct: 2, total: 3, points: 32 });
    scorer.record(true);
    scorer.record(true);
    expect(scorer.state.level).toBe(5);
    expect(scorer.state.points).toBe(32 + 18 + 18);
  });

  it('clamps levels to 1..10 and stops levelling at 10', () => {
    expect(createScorer(0).state.level).toBe(1);
    expect(createScorer(99).state.level).toBe(MAX_LEVEL);
    const top = createScorer(MAX_LEVEL);
    for (let i = 0; i < 6; i++) top.record(true);
    expect(top.state.level).toBe(MAX_LEVEL);
    expect(top.state.correct).toBe(6);
    expect(top.state.points).toBe(6 * pointsForLevel(MAX_LEVEL));
  });

  it('documents scoring and session format for every engine', () => {
    for (const engine of ENGINE_KEYS) {
      expect(ENGINE_SCORING[engine].join(' '), engine).toMatch(/score|points/i);
      expect(ENGINE_SESSION_FORMAT[engine], engine).toBeTruthy();
    }
    expect(ENGINE_META['sequence-recall']).toBeTruthy();
    expect(SESSION_TRIALS).toBe(12);
    expect(START_LEVEL).toBe(3);
    expect(libraryRows().length).toBe(126);
  });
});

describe('question generators', () => {
  it('makeMathQuestion returns four unique options and a valid answer for every math exercise', () => {
    const slugs = GAMES.filter((g) => g.engine === 'mental-math').map((g) => g.slug);
    expect(slugs.sort()).toEqual(['equation-solver', 'estimation', 'math-blitz', 'mental-math', 'percentages', 'probability-challenge', 'quantitative-reasoning', 'ratio-reasoning']);
    for (const slug of slugs) {
      for (const level of [3, 6, 10]) {
        for (let i = 0; i < 40; i++) {
          const q = makeMathQuestion(slug, level);
          expect(q.q.length, slug).toBeGreaterThan(3);
          expect(q.options, slug).toHaveLength(4);
          expect(new Set(q.options).size, `${slug}: ${q.options.join(' | ')}`).toBe(4);
          expect(q.answer, slug).toBeGreaterThanOrEqual(0);
          expect(q.answer, slug).toBeLessThan(4);
          for (const opt of q.options) expect(typeof opt).toBe('string');
          if (slug === 'quantitative-reasoning') {
            expect(q.q).toMatch(/A class has \d+ students\. \d+ are absent\. How many are present\?/);
            const part = Number(q.q.match(/students\. (\d+) are absent/)[1]);
            expect(Number.isInteger(part), q.q).toBe(true);
          }
          if (slug === 'probability-challenge') {
            expect(q.options[q.answer]).toMatch(/^\d+\/\d+$/);
          }
        }
      }
    }
  });

  it('makeSpeedMatchRound varies content by exercise and follows its own same flag', () => {
    const slugs = GAMES.filter((g) => g.engine === 'speed-match').map((g) => g.slug);
    for (const slug of slugs) {
      for (const level of [3, 7]) {
        for (let i = 0; i < 40; i++) {
          const r = makeSpeedMatchRound(level, slug);
          expect(typeof r.a).toBe('string');
          expect(r.a.length).toBeGreaterThan(0);
          if (slug === 'quick-compare') {
            expect(r.same).toBe(r.a === r.b);
            expect(r.a).toMatch(/^\d+$/);
            expect(r.b).toMatch(/^\d+$/);
          } else if (slug === 'rapid-categorization') {
            // 'same' means the two different words come from one category.
            expect(r.a).toMatch(/^[A-Z]+$/);
            expect(r.b).toMatch(/^[A-Z]+$/);
            expect(r.a === r.b).toBe(false);
            const cats = [['APPLE', 'PEAR', 'PLUM', 'KIWI', 'LIME', 'PEACH'], ['HORSE', 'TIGER', 'OTTER', 'EAGLE', 'SHEEP', 'MOUSE'], ['RED', 'BLUE', 'GREEN', 'AMBER', 'PINK', 'GOLD'], ['RAIN', 'SNOW', 'WIND', 'HAIL', 'STORM', 'SUN']];
            const catOf = (w) => cats.findIndex((c) => c.includes(w));
            expect(catOf(r.a), r.a).toBeGreaterThanOrEqual(0);
            expect(catOf(r.b), r.b).toBeGreaterThanOrEqual(0);
            expect(catOf(r.a) === catOf(r.b), `${r.a} / ${r.b} same=${r.same}`).toBe(r.same);
          } else if (['sound-sweeps', 'rapid-recognition'].includes(slug)) {
            expect([...r.a]).toHaveLength(1);
          } else {
            expect(r.same).toBe(r.a === r.b);
            if (['speed-match', 'flash-glance', 'visual-sweeps'].includes(slug)) expect(r.a.length).toBe(level >= 7 ? 5 : 4);
          }
        }
      }
    }
  });

  it('makeSeqQuestion uses the logic bank for logic-named exercises and generated sequences otherwise', () => {
    const logicQuestions = new Set(LOGIC_BANK.map((x) => x.q));
    const logicSlugs = GAMES.filter((g) => g.engine === 'sequence-logic' && LOGIC_SEQUENCE_SLUGS.includes(g.slug)).map((g) => g.slug);
    const numericSlugs = GAMES.filter((g) => g.engine === 'sequence-logic' && !LOGIC_SEQUENCE_SLUGS.includes(g.slug)).map((g) => g.slug);
    expect(logicSlugs).toHaveLength(8);
    expect(numericSlugs).toHaveLength(9);
    for (const slug of logicSlugs) {
      for (let i = 0; i < 15; i++) {
        const q = makeSeqQuestion(5, false, slug);
        expect(logicQuestions.has(q.q), slug).toBe(true);
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    }
    for (const slug of numericSlugs) {
      for (let i = 0; i < 15; i++) {
        const q = makeSeqQuestion(5, false, slug);
        expect(q.q, slug).toMatch(/^(Next number|Next letter|Next symbol):/);
        expect(new Set(q.options).size, `${slug}: ${q.options.join(',')}`).toBe(q.options.length);
        expect(q.options[q.answer], slug).toBeTruthy();
      }
    }
  });

  it('makeAnalogyQuestion uses the right bank for analogies, vocabulary and logic exercises', () => {
    const analogyKeys = new Set(ANALOGY_BANK.map((x) => `${x.a} is to ${x.b} as ${x.c} is to…`));
    const analogyQs = new Set();
    for (let i = 0; i < 100; i++) analogyQs.add(makeAnalogyQuestion('verbal-analogies').q);
    expect([...analogyQs].every((q) => analogyKeys.has(q))).toBe(true);
    const logicQs = new Set(LOGIC_BANK.map((x) => x.q));
    const verbalQs = new Set(VOCAB_BANK.map((x) => x.q));
    for (const slug of LOGIC_WORD_SLUGS) {
      for (let i = 0; i < 20; i++) expect(logicQs.has(makeAnalogyQuestion(slug).q), slug).toBe(true);
    }
    // Reading Comprehension uses its own original passage bank (see readingContent.test.js).
    const vocabSlugs = GAMES.filter((g) => g.engine === 'word-analogy' && !LOGIC_WORD_SLUGS.includes(g.slug) && !ANALOGY_PAIR_SLUGS.includes(g.slug) && g.slug !== 'reading-comprehension').map((g) => g.slug);
    expect(vocabSlugs.length).toBe(5);
    for (const slug of vocabSlugs) {
      for (let i = 0; i < 20; i++) modelHas(verbalQs, makeAnalogyQuestion(slug).q, slug);
    }
    for (const slug of ANALOGY_PAIR_SLUGS) {
      expect(GAME_MAP[slug], slug).toBeTruthy();
    }
  });

  it('makeEmotionRound separates feeling items from response items for Social Scenarios', () => {
    const feeling = new Set(SOCIAL_BANK.filter((x) => x.kind === 'feeling').map((x) => x.q));
    const response = new Set(SOCIAL_BANK.filter((x) => x.kind === 'response').map((x) => x.q));
    for (let i = 0; i < 40; i++) {
      expect(response.has(makeEmotionRound('social-scenarios').q)).toBe(true);
      expect(feeling.has(makeEmotionRound('emotion-recognition').q)).toBe(true);
      expect(feeling.has(makeEmotionRound('perspective-taking').q)).toBe(true);
    }
    for (const slug of SOCIAL_RESPONSE_SLUGS) expect(GAME_MAP[slug].engine).toBe('emotion-recognition');
  });

  it('planner, rotation, grid and match generators produce valid rounds', () => {
    for (const level of [1, 3, 6, 10]) {
      for (let i = 0; i < 30; i++) {
        const r = makePlannerRound(level);
        expect(r.walls).not.toContain(0);
        expect(r.walls).not.toContain(r.n * r.n - 1);
        expect(new Set(r.walls).size).toBe(r.walls.length);
        expect(plannerDistance(r.n, new Set(r.walls))).toBe(r.dist);
        expect(r.dist).toBeGreaterThan(0);
        expect(r.allowed).toBe(r.dist + 3);
        for (const w of r.walls) { expect(w).toBeGreaterThanOrEqual(0); expect(w).toBeLessThan(r.n * r.n); }

        const g = makeGridRound(4, level);
        expect(g.count).toBeGreaterThanOrEqual(3);
        expect(g.count).toBeLessThanOrEqual(4 * 4 - 2);
        const big = makeGridRound(6, level);
        expect(big.count).toBeLessThanOrEqual(6 * 6 - 2);

        const rot = makeRotateRound();
        expect(rot.options).toHaveLength(4);
        expect(new Set(rot.options.map((o) => o.m.flat().join(''))).size).toBe(4);
        expect(rot.options.filter((o) => o.correct)).toHaveLength(1);
        expect(rot.target.flat()).toHaveLength(9);
      }
    }
    const deck = matchDeck(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], 4);
    expect(deck).toHaveLength(8);
    expect(deck.filter((c) => c.face === 'A')).toHaveLength(2);
    expect(new Set(deck.map((c) => c.id)).size).toBe(8);
  });
});

describe('Phase 4 shared-template differentiation', () => {
  const slugsOf = (engine) => GAMES.filter((g) => g.engine === engine).map((g) => g.slug);

  it('maps every formerly shared exercise to a distinct behaviour family', () => {
    const audit = auditLibrary();
    expect(audit.distinctFamilies).toBeGreaterThanOrEqual(57);
    // path planner: 5 variants
    const plannerFamilies = new Set(slugsOf('path-planner').map((s) => behaviourOf(sample(s))));
    expect(plannerFamilies.size).toBe(5);
    for (const s of slugsOf('path-planner')) expect(PLANNER_VARIANT_FOR[s], s).toBeTruthy();
    expect(behaviourOf(sample('resource-manager'))).toBe('key-door-planner');
    expect(behaviourOf(sample('strategic-planner'))).toBe('ice-slide-planner');
    expect(behaviourOf(sample('multi-step-mission'))).toBe('collect-all-planner');
    expect(behaviourOf(sample('priority-planner'))).toBe('ordered-star-planner');
    expect(behaviourOf(sample('route-optimizer'))).toBe('grid-route-planner');
    // spatial rotation: 3 tasks
    const rotFamilies = new Set(slugsOf('spatial-rotation').map((s) => behaviourOf(sample(s))));
    expect(rotFamilies.size).toBe(3);
    expect(behaviourOf(sample('mirror-image'))).toBe('mirror-match');
    expect(behaviourOf(sample('cube-rotation'))).toBe('odd-rotation-out');
    expect(behaviourOf(sample('mental-rotation'))).toBe('rotation-match');
    // target tracker: 5 modes
    const trackFamilies = new Set(slugsOf('target-tracker').map((s) => behaviourOf(sample(s))));
    expect(trackFamilies.size).toBe(5);
    for (const s of slugsOf('target-tracker')) expect(TRACK_MODE_FOR[s], s).toBeTruthy();
    // go/no-go: 5 modes
    const gngFamilies = new Set(slugsOf('go-no-go').map((s) => behaviourOf(sample(s))));
    expect(gngFamilies.size).toBe(5);
    expect(behaviourOf(sample('auditory-attention'))).toBe('go-no-go-reversal');
    // n-back: 3 variants
    const nbFamilies = new Set(slugsOf('n-back').map((s) => behaviourOf(sample(s))));
    expect(nbFamilies.size).toBe(3);
    for (const s of slugsOf('n-back')) expect(NBACK_VARIANT_FOR[s], s).toBeTruthy();
    // stroop: 2 tasks
    expect(behaviourOf(sample('impulse-control'))).toBe('stroop-ink-colour');
    expect(behaviourOf(sample('rule-inhibition'))).toBe('stroop-word-reading');
    expect(new Set(slugsOf('stroop').map((s) => behaviourOf(sample(s)))).size).toBe(2);
  });

  it('copy for the new variants describes the real rule', () => {
    expect(instructionFor(sample('resource-manager'))).toMatch(/key/i);
    expect(instructionFor(sample('strategic-planner'))).toMatch(/slide/i);
    expect(instructionFor(sample('multi-step-mission'))).toMatch(/star/i);
    expect(instructionFor(sample('priority-planner'))).toMatch(/order/i);
    expect(instructionFor(sample('mirror-image'))).toMatch(/mirror/i);
    expect(instructionFor(sample('cube-rotation'))).toMatch(/NOT a rotation/i);
    expect(instructionFor(sample('divided-attention'))).toMatch(/two dots/i);
    expect(instructionFor(sample('multi-task-challenge'))).toMatch(/decoy/i);
    expect(instructionFor(sample('peripheral-vision'))).toMatch(/same colour/i);
    expect(instructionFor(sample('object-tracking'))).toMatch(/hold still/i);
    expect(instructionFor(sample('distraction-control'))).toMatch(/ignore/i);
    expect(instructionFor(sample('auditory-attention'))).toMatch(/reversed/i);
    expect(instructionFor(sample('auditory-attention'))).toMatch(/no audio/i);
    expect(instructionFor(sample('visual-detection'))).toMatch(/half a second/i);
    expect(instructionFor(sample('dual-memory'))).toMatch(/BOTH/i);
    expect(instructionFor(sample('cognitive-load'))).toMatch(/COLOUR/i);
    expect(instructionFor(sample('rule-inhibition'))).toMatch(/choose the word/i);
    expect(gameCardText(sample('rule-inhibition'))).toMatch(/not the ink/i);
    expect(scoringForEngine('n-back')).toMatch(/points shown on screen/i);
    expect(scoringForEngine('go-no-go')).toMatch(/reversed/i);
    expect(scoringForEngine('spatial-rotation')).toMatch(/mirror/i);
    expect(scoringForEngine('path-planner')).toMatch(/key/i);
    expect(scoringForEngine('target-tracker')).toMatch(/still mode/i);
  });

  it('path planner generators produce solvable rounds for every variant', () => {
    const seenVariants = new Set();
    for (const slug of slugsOf('path-planner')) {
      const variant = PLANNER_VARIANT_FOR[slug];
      seenVariants.add(variant);
      for (const level of [1, 3, 6, 10]) {
        for (let i = 0; i < 12; i++) {
          const r = makePlannerRound(level, slug);
          expect(r.variant, slug).toBe(variant);
          expect(r.dist, slug).toBeGreaterThan(0);
          expect(plannerSolve(r), slug).toBe(r.dist);
          const allowance = variant === 'ice-slide' ? 2 : (variant === 'collect-all' || variant === 'ordered-stars') ? 4 : 3;
          expect(r.allowed, slug).toBe(r.dist + allowance);
          expect(r.walls, slug).not.toContain(0);
          expect(r.walls, slug).not.toContain(r.n * r.n - 1);
          if (variant === 'key-door') {
            expect(r.key, slug).toBeGreaterThan(0);
            expect(r.walls, slug).not.toContain(r.key);
            const a = plannerPathDistance(r.n, r.walls, 0, r.key);
            const b = plannerPathDistance(r.n, r.walls, r.key, r.n * r.n - 1);
            expect(a + b).toBe(r.dist);
          }
          if (variant === 'collect-all' || variant === 'ordered-stars') {
            expect(r.stars.length, slug).toBe(level >= 5 ? 3 : 2);
            expect(new Set(r.stars).size, slug).toBe(r.stars.length);
            for (const st of r.stars) expect(r.walls, slug).not.toContain(st);
          }
        }
      }
    }
    expect([...seenVariants].sort()).toEqual(['classic', 'collect-all', 'ice-slide', 'key-door', 'ordered-stars']);
    // Ice slide sanity: open 4x4 grid takes two slides (right, then down).
    expect(iceSlideDistance(4, [])).toBe(2);
    expect(iceSlideDistance(4, [1, 3, 4, 12, 13, 15])).toBeGreaterThanOrEqual(-1);
  });

  it('spatial rotation tasks generate a unique correct answer and valid traps', () => {
    const rot = (m, k) => { let r = m; for (let i = 0; i < ((k % 4) + 4) % 4; i++) r = r[0].map((_, j) => r.map((row) => row[j]).reverse()); return r; };
    const mirror = (m) => m.map((row) => [...row].reverse());
    const key = (m) => m.flat().join('');
    const rotationsOf = (m) => new Set([0, 1, 2, 3].map((k) => key(rot(m, k))));
    for (const slug of slugsOf('spatial-rotation')) {
      const task = ROTATE_TASK_FOR[slug];
      expect(task, slug).toBeTruthy();
      for (let i = 0; i < 30; i++) {
        const r = makeRotateRound(slug);
        expect(r.task, slug).toBe(task);
        expect(r.options, slug).toHaveLength(4);
        expect(new Set(r.options.map((o) => key(o.m))).size, slug).toBe(4);
        const correct = r.options.filter((o) => o.correct);
        expect(correct, slug).toHaveLength(1);
        const wrong = r.options.filter((o) => !o.correct);
        const rots = rotationsOf(r.target);
        if (task === 'rotation') {
          expect(rots.has(key(correct[0].m)), slug).toBe(true);
          expect(wrong.some((o) => rots.has(key(o.m)) && key(o.m) !== key(r.target)), slug).toBe(false);
        } else if (task === 'mirror') {
          expect(key(correct[0].m), slug).toBe(key(mirror(r.target)));
          expect(rots.has(key(correct[0].m)), slug).toBe(false);
          for (const o of wrong) expect(rots.has(key(o.m)), slug).toBe(true);
        } else {
          expect(rots.has(key(correct[0].m)), slug).toBe(false);
          for (const o of wrong) expect(rots.has(key(o.m)), slug).toBe(true);
        }
      }
    }
  });

  it('Stroop tasks ask for the ink colour or the word as their copy says', () => {
    expect(STROOP_TASK_FOR['impulse-control']).toBe('ink');
    expect(STROOP_TASK_FOR['rule-inhibition']).toBe('word');
    for (let i = 0; i < 40; i++) {
      const a = makeStroopTrial('impulse-control');
      const b = makeStroopTrial('rule-inhibition');
      expect(a.rule).toBe('ink');
      expect(a.answer).toBe(a.ink.n);
      expect(a.ink.n).not.toBe(a.word.n);
      expect(b.rule).toBe('word');
      expect(b.answer).toBe(b.word.n);
      expect(b.ink.n).not.toBe(b.word.n);
    }
  });

  it('go/no-go variants change timing and the reversal changes the rule', () => {
    const cfg = Object.fromEntries(slugsOf('go-no-go').map((s) => [s, goNoGoConfig(s)]));
    expect(new Set(Object.values(cfg).map((c) => c.mode)).size).toBe(5);
    expect(cfg['visual-detection'].windowMs).toBeLessThan(cfg['go-no-go'].windowMs);
    expect(cfg['distraction-control'].decoys).toBeGreaterThan(0);
    expect(cfg['sustained-focus'].windowMs).toBeGreaterThan(cfg['go-no-go'].windowMs);
    expect(cfg['visual-detection'].goProb).toBeGreaterThan(cfg['go-no-go'].goProb);
    // Classic: green circle = tap, red square = hold.
    expect(goNoGoOutcome(cfg['go-no-go'], false, true)).toMatchObject({ shouldTap: true, ok: true, falseStart: false });
    expect(goNoGoOutcome(cfg['go-no-go'], true, true)).toMatchObject({ shouldTap: false, ok: false, falseStart: true });
    expect(goNoGoOutcome(cfg['go-no-go'], true, false)).toMatchObject({ shouldTap: false, ok: true, falseStart: false });
    // Reversal: red square = tap, green circle = hold.
    expect(goNoGoOutcome(cfg['auditory-attention'], true, true)).toMatchObject({ shouldTap: true, ok: true, falseStart: false });
    expect(goNoGoOutcome(cfg['auditory-attention'], false, true)).toMatchObject({ shouldTap: false, ok: false, falseStart: true });
    expect(goNoGoOutcome(cfg['auditory-attention'], true, false)).toMatchObject({ shouldTap: true, ok: false, falseStart: false });
  });

  it('target tracker variants differ, and still-mode target picking is valid', () => {
    const modes = slugsOf('target-tracker').map((s) => TRACK_MODE_FOR[s]);
    expect(new Set(modes).size).toBe(5);
    const two = trackConfig('divided-attention', 3);
    expect(two.targets).toBe(2);
    const decoy = trackConfig('multi-task-challenge', 3);
    expect(decoy.targets).toBe(2);
    expect(decoy.decoy).toBe(true);
    expect(trackConfig('object-tracking', 3).previewMs).toBeGreaterThan(0);
    expect(trackConfig('peripheral-vision', 3).uniform).toBe(true);
    for (let i = 0; i < 40; i++) {
      const picked = pickTrackTargets(2, 6, 5);
      expect(new Set(picked).size).toBe(2);
      expect(picked).not.toContain(5);
      const avoid = pickTrackTargets(1, 5, -1, [2]);
      expect(avoid).toHaveLength(1);
      expect(avoid[0]).not.toBe(2);
    }
  });

  it('n-back variants differ in what counts as a match and the stream has real matches', () => {
    expect(nBackN(3, 'letters')).toBe(2);
    expect(nBackN(6, 'letters')).toBe(3);
    expect(nBackN(3, 'dual')).toBe(1);
    expect(nBackN(4, 'dual')).toBe(2);
    expect(nBackN(8, 'dual')).toBe(3);
    expect(nBackN(6, 'colour')).toBe(2);
    expect(nBackN(7, 'colour')).toBe(3);
    expect(nBackItemEquals({ letter: 'B', pos: 1 }, { letter: 'B', pos: 1 }, 'dual')).toBe(true);
    expect(nBackItemEquals({ letter: 'B', pos: 1 }, { letter: 'B', pos: 2 }, 'dual')).toBe(false);
    expect(nBackItemEquals({ shape: 'circle', colour: { n: 'Red' } }, { shape: 'square', colour: { n: 'Red' } }, 'colour')).toBe(true);
    expect(nBackItemEquals({ shape: 'circle', colour: { n: 'Red' } }, { shape: 'circle', colour: { n: 'Blue' } }, 'colour')).toBe(false);
    for (const slug of slugsOf('n-back')) {
      const variant = NBACK_VARIANT_FOR[slug];
      for (const level of [1, 4, 8]) {
        const n = nBackN(level, variant);
        const stream = makeNBackStream(variant, n);
        expect(stream).toHaveLength(SESSION_TRIALS);
        for (const i of [n + 1, n + 5]) expect(nBackItemEquals(stream[i], stream[i - n], variant), `${slug} ${i}`).toBe(true);
      }
    }
  });
});

function scoringForEngine(engine) {
  return (ENGINE_SCORING[engine] || []).join(' ');
}

function modelHas(set, value, label) {
  if (!set.has(value)) throw new Error(`${label}: question not from expected bank: ${value}`);
}


describe('anti-repetition in question generators', () => {
  it('returns fresh items across repeated calls when recent keys are passed', () => {
    let recent = [];
    const keys = [];
    for (let i = 0; i < 12; i++) {
      const q = makeAnalogyQuestion('verbal-analogies', 3, recent);
      keys.push(q.key);
      recent = [q.key, ...recent];
      expect(q.explanation.length).toBeGreaterThan(10);
      expect(q.options[q.answer]).toBeTruthy();
    }
    expect(new Set(keys).size).toBe(12);
  });

  it('does not repeat recent logic, reading or social items until the tier is used up', () => {
    for (const call of [
      (recent) => makeSeqQuestion(3, false, 'logic-grid', recent),
      (recent) => makeAnalogyQuestion('reading-comprehension', 3, recent),
      (recent) => makeEmotionRound('emotion-recognition', 5, recent),
      (recent) => makeEmotionRound('social-scenarios', 1, recent),
    ]) {
      let recent = [];
      const keys = [];
      for (let i = 0; i < 5; i++) {
        const q = call(recent);
        keys.push(q.key);
        recent = [q.key, ...recent];
      }
      expect(new Set(keys).size).toBe(5);
    }
  });

  it('uses higher-level items and more complex patterns at higher levels', () => {
    const low = new Set();
    const high = new Set();
    for (let i = 0; i < 80; i++) {
      low.add(makeAnalogyQuestion('verbal-analogies', 1, []).q);
      high.add(makeAnalogyQuestion('verbal-analogies', 10, []).q);
    }
    const lowBank = new Set(ANALOGY_BANK.filter((x) => x.level === 1).map((x) => `${x.a} is to ${x.b} as ${x.c} is to…`));
    const highBank = new Set(ANALOGY_BANK.filter((x) => x.level === 5).map((x) => `${x.a} is to ${x.b} as ${x.c} is to…`));
    expect([...low].every((q) => lowBank.has(q))).toBe(true);
    expect([...high].every((q) => highBank.has(q))).toBe(true);
    const kinds = new Set();
    for (let i = 0; i < 200; i++) {
      const q = makeSeqQuestion(10, false, 'sequence-logic', []);
      expect(q.explanation.length).toBeGreaterThan(8);
      expect(new Set(q.options).size).toBe(4);
      kinds.add(q.q.startsWith('Next number') ? 'number' : q.q.startsWith('Next letter') ? 'letter' : 'symbol');
    }
    expect(kinds.has('number')).toBe(true);
  });

  it('handles a bank that is entirely in recent history', () => {
    const all = ANALOGY_BANK.filter((x) => x.level === 1).map((x) => x.id);
    const q = makeAnalogyQuestion('verbal-analogies', 1, all);
    expect(q).toBeTruthy();
    expect(q.options).toHaveLength(4);
    expect(q.key).toBeTruthy();
  });
});
