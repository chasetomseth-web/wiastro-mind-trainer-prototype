// Audit helpers for the WIASTRO exercise library.
// These functions read the real GAMES list and the real engine registry, so tests
// fail if an exercise is missing an engine, instructions, scoring rules or a
// distinct behaviour family.

import { GAMES, ENGINE_GROUPS, SKILL_MAP } from './data.js';
import {
  ENGINES, ENGINE_LABELS, ENGINE_META, ENGINE_SCORING, ENGINE_SESSION_FORMAT,
  gameCardText, instructionFor, howFor,
  LOGIC_SEQUENCE_SLUGS, ANALOGY_PAIR_SLUGS, LOGIC_WORD_SLUGS, SOCIAL_RESPONSE_SLUGS,
  MATCH_POOL_FOR, SEARCH_POOL_FOR, LARGE_GRID_SLUGS,
  PLANNER_VARIANT_FOR, PLANNER_BEHAVIOUR, ROTATE_TASK_FOR, TRACK_MODE_FOR,
  GONOGO_MODE_FOR, NBACK_VARIANT_FOR, STROOP_TASK_FOR,
} from './games.jsx';

export const ENGINE_KEYS = Object.keys(ENGINES);

// Which exercise names run in a distinct content variant inside their engine.
// Exercises with the same behaviour value share one gameplay template.
const MATH_VARIANT = {
  'mental-math': 'arithmetic', 'math-blitz': 'arithmetic', estimation: 'estimation',
  'probability-challenge': 'probability', percentages: 'percentages', 'equation-solver': 'equations',
  'quantitative-reasoning': 'word-problems', 'ratio-reasoning': 'ratios',
};

export function behaviourOf(game) {
  const slug = game.slug;
  switch (game.engine) {
    case 'sequence-recall':
      if (slug === 'reverse-sequence') return 'reverse-tile-sequence';
      if (slug === 'number-recall') return 'number-tile-sequence';
      if (slug === 'letter-recall') return 'letter-tile-sequence';
      return 'tile-sequence';
    case 'memory-matrix':
      return LARGE_GRID_SLUGS.includes(slug) ? 'large-grid-recall' : 'grid-recall';
    case 'memory-match':
      return (MATCH_POOL_FOR[slug] || 'icons') + '-pair-match';
    case 'visual-search':
      return (SEARCH_POOL_FOR[slug] || 'mixed') + '-search';
    case 'rule-switch':
      return slug === 'reverse-rules' ? 'reverse-rule-switch' : 'rule-switch';
    case 'speed-match':
      if (slug === 'quick-compare') return 'number-equality';
      if (slug === 'rapid-categorization') return 'word-category-match';
      if (['sound-sweeps', 'rapid-recognition'].includes(slug)) return 'symbol-equality';
      if (['flash-glance', 'visual-sweeps'].includes(slug)) return 'digit-string-equality';
      return 'letter-string-equality';
    case 'mental-math':
      return MATH_VARIANT[slug] || 'arithmetic';
    case 'sequence-logic':
      return LOGIC_SEQUENCE_SLUGS.includes(slug) ? 'logic-problem' : 'number-sequence';
    case 'word-analogy':
      if (slug === 'reading-comprehension') return 'reading-passage';
      if (LOGIC_WORD_SLUGS.includes(slug)) return 'logic-problem';
      if (ANALOGY_PAIR_SLUGS.includes(slug)) return 'word-analogy';
      return 'vocab-question';
    case 'emotion-recognition':
      return SOCIAL_RESPONSE_SLUGS.includes(slug) ? 'social-response' : 'emotion-reading';
    case 'path-planner':
      return PLANNER_BEHAVIOUR[PLANNER_VARIANT_FOR[slug] || 'classic'];
    case 'spatial-rotation':
      return { rotation: 'rotation-match', mirror: 'mirror-match', odd: 'odd-rotation-out' }[ROTATE_TASK_FOR[slug] || 'rotation'];
    case 'target-tracker':
      return { single: 'track-single-target', preview: 'track-preview-target', two: 'track-two-targets', nocue: 'track-no-colour-cue', decoy: 'track-two-plus-decoy' }[TRACK_MODE_FOR[slug] || 'single'];
    case 'go-no-go':
      return 'go-no-go-' + (GONOGO_MODE_FOR[slug] || 'classic');
    case 'n-back':
      return 'n-back-' + (NBACK_VARIANT_FOR[slug] || 'letters');
    case 'stroop':
      return STROOP_TASK_FOR[slug] === 'word' ? 'stroop-word-reading' : 'stroop-ink-colour';
    default:
      return game.engine;
  }
}

// Find values that appear more than once. Used for names, slugs and behaviour families.
export function duplicateGroups(items, keyFn) {
  const map = new Map();
  for (const item of items) {
    const key = keyFn(item);
    if (key === undefined || key === null || key === '') continue;
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
  }
  return [...map.entries()].filter(([, list]) => list.length > 1).map(([key, list]) => ({ key, items: list }));
}

export function libraryRows(games = GAMES) {
  return games.map((game) => ({
    slug: game.slug,
    name: game.name,
    skill: game.skill,
    skillName: (SKILL_MAP[game.skill] || {}).name || game.skill,
    engine: game.engine,
    engineLabel: ENGINE_LABELS[game.engine] || game.engine,
    variant: behaviourOf(game),
    instruction: instructionFor(game),
    card: gameCardText(game),
    howCount: howFor(game).length,
    scoringLines: (ENGINE_SCORING[game.engine] || []).length,
    format: ENGINE_SESSION_FORMAT[game.engine] || '',
    hasEngine: typeof ENGINES[game.engine] === 'function',
    hasMeta: !!ENGINE_META[game.engine],
  }));
}

export function auditLibrary(games = GAMES) {
  const rows = libraryRows(games);
  const errors = [];
  const seenSlugs = new Set();
  for (const g of games) {
    if (!g || typeof g.slug !== 'string' || !g.slug) errors.push('A game has no slug.');
    else if (seenSlugs.has(g.slug)) errors.push(`Duplicate slug: ${g.slug}`);
    else seenSlugs.add(g.slug);
    if (!g || typeof g.name !== 'string' || !g.name.trim()) errors.push(`Game ${g && g.slug} has no name.`);
    if (!SKILL_MAP[g.skill]) errors.push(`${g.slug} uses unknown skill ${g.skill}`);
    if (typeof ENGINES[g.engine] !== 'function') errors.push(`${g.slug} uses unknown engine ${g.engine}`);
    if (!ENGINE_META[g.engine]) errors.push(`${g.slug} has no engine meta.`);
    if (!ENGINE_LABELS[g.engine]) errors.push(`${g.slug} has no engine label.`);
    if (!instructionFor(g) || !String(instructionFor(g)).trim()) errors.push(`${g.slug} has no instruction text.`);
    if (!gameCardText(g) || !String(gameCardText(g)).trim()) errors.push(`${g.slug} has no card text.`);
    if (!howFor(g).length) errors.push(`${g.slug} has no how-to-play steps.`);
    if (!(ENGINE_SCORING[g.engine] || []).length) errors.push(`${g.slug} has no scoring rules.`);
    if (!ENGINE_SESSION_FORMAT[g.engine]) errors.push(`${g.slug} has no session format.`);
  }
  const slugDupes = duplicateGroups(games, (g) => g.slug);
  const nameDupes = duplicateGroups(games, (g) => String(g.name || '').trim().toLowerCase());
  if (slugDupes.length) errors.push(`Duplicate slugs: ${slugDupes.map((d) => d.key).join(', ')}`);
  if (nameDupes.length) errors.push(`Duplicate names: ${nameDupes.map((d) => d.key).join(', ')}`);

  // Every exercise named in ENGINE_GROUPS must exist and use that engine.
  const byName = new Map(games.map((g) => [g.name, g]));
  for (const [engine, names] of Object.entries(ENGINE_GROUPS)) {
    for (const name of names) {
      const g = byName.get(name);
      if (!g) errors.push(`ENGINE_GROUPS names missing exercise: ${name}`);
      else if (g.engine !== engine) errors.push(`${name} is listed under ${engine} but uses ${g.engine}`);
    }
  }
  for (const g of games) {
    const listed = Object.values(ENGINE_GROUPS).some((names) => names.includes(g.name));
    if (!listed) errors.push(`${g.name} is not listed in ENGINE_GROUPS.`);
  }

  const familyMap = new Map();
  for (const r of rows) {
    if (!familyMap.has(r.variant)) familyMap.set(r.variant, []);
    familyMap.get(r.variant).push(r);
  }
  const families = [...familyMap.entries()].map(([family, items]) => ({ family, count: items.length, slugs: items.map((x) => x.slug) }));
  const byEngine = {};
  for (const r of rows) (byEngine[r.engine] ||= []).push(r);

  return {
    count: rows.length,
    engineCount: ENGINE_KEYS.length,
    usedEngineCount: Object.keys(byEngine).length,
    errors,
    rows,
    byEngine,
    families: families.sort((a, b) => b.count - a.count || a.family.localeCompare(b.family)),
    distinctFamilies: families.length,
    duplicateNames: nameDupes.map((d) => d.key),
    duplicateSlugs: slugDupes.map((d) => d.key),
  };
}

// Engine-level summary for the audit document and tests.
export function engineSummary(games = GAMES) {
  const audit = auditLibrary(games);
  return ENGINE_KEYS.map((engine) => {
    const list = audit.byEngine[engine] || [];
    return {
      engine,
      label: ENGINE_LABELS[engine] || engine,
      count: list.length,
      games: list.map((r) => r.name),
      slugs: list.map((r) => r.slug),
      families: [...new Set(list.map((r) => r.variant))],
      hasScoring: (ENGINE_SCORING[engine] || []).length > 0,
      format: ENGINE_SESSION_FORMAT[engine] || '',
    };
  });
}

// Plain text duplication check for instruction and card copy across the whole library.
export function repeatedCopy(games = GAMES) {
  const rows = libraryRows(games);
  const instructionDupes = duplicateGroups(rows, (r) => String(r.instruction || '').trim().toLowerCase())
    .filter((d) => new Set(d.items.map((x) => x.engine)).size > 1);
  const cardDupes = duplicateGroups(rows, (r) => String(r.card || '').trim().toLowerCase())
    .filter((d) => new Set(d.items.map((x) => x.engine)).size > 1);
  return {
    instructionAcrossEngines: instructionDupes.map((d) => ({ text: d.items[0].instruction, slugs: d.items.map((x) => x.slug) })),
    cardAcrossEngines: cardDupes.map((d) => ({ text: d.items[0].card, slugs: d.items.map((x) => x.slug) })),
  };
}
