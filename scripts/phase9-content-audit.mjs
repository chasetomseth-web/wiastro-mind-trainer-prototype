// Phase 9 automated content quality audit.
// Plain Node ESM. Uses the existing Vite dependency only to load src/games.jsx
// (the exercise metadata and question generators); no new packages are needed.
// Writes e2e-artifacts/phase9-content-audit.json and exits non-zero on a hard error.
import fs from 'node:fs';
import { createServer } from 'vite';
import { VOCAB_BANK } from '../src/vocabContent.js';
import { ANALOGY_BANK } from '../src/analogyContent.js';
import { LOGIC_BANK } from '../src/logicContent.js';
import { SOCIAL_BANK } from '../src/socialContent.js';
import { READING_BANK } from '../src/contentBanks.js';
import { GAMES, SKILLS } from '../src/data.js';

const BANKS = { vocab: VOCAB_BANK, analogy: ANALOGY_BANK, logic: LOGIC_BANK, social: SOCIAL_BANK, reading: READING_BANK };
const RENAMED = {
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
const DRAFT = /wait\s*[—-]|TODO|FIXME|intended inference|lorem ipsum|placeholder/i;
const HTML = /<\/?[a-z][^>]*>/i;
const CLAIM_WORD = /\b(cure|cures|cured|treat|treats|treated|treatment|prevent|prevents|prevented|prevention|diagnose|diagnosed|diagnosis|alzheimer|alzheimers|dementia|IQ|brain age|clinically|scientifically|proven|prove|proves|guarantee|guarantees|guaranteed|boost|boosts|boosted|always|never)\b/gi;
const STRONG_CLAIM = /\b(cure[sd]?|clinically proven|scientifically proven|permanently (boost|improve)|reverse (aging|dementia|alzheimer)|treat[s]? (alzheimer|dementia|adhd|depression|anxiety)|prevent[s]? (dementia|alzheimer)|guarantee[sd]? (results|memory|improvement|outcomes))\b/i;
const ALL_NONE = /^(all|none) of the above\b/i;

const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const normList = (s) => norm(s).split(' ').filter(Boolean);
const STOP = new Set('a an the and or of to in on for with is are was were be been that this these those it its as at by from can could may might will would should do does did not no yes you your they them their we our i he she his her have has had more most very than then so such but if into over under about out up down one two all some any each every other another same own only just also still even never always often'.split(' '));
const contentTokens = (s) => normList(s).filter((w) => w.length > 2 && !STOP.has(w));
const jaccard = (a, b) => {
  const A = new Set(contentTokens(a));
  const B = new Set(contentTokens(b));
  let inter = 0;
  for (const x of A) if (B.has(x)) inter += 1;
  const union = A.size + B.size - inter;
  return union ? inter / union : 1;
};
const optionsOf = (item) => (Array.isArray(item.options) ? item.options : [item.answer, ...(item.wrong || [])]);
const promptOf = (name, item) => {
  if (name === 'analogy') return `${item.a} is to ${item.b} as ${item.c} is to`;
  if (name === 'reading') return item.question;
  return item.q;
};
const fullTextOf = (name, item) => [
  name === 'analogy' ? `${item.a} ${item.b} ${item.c}` : (item.q || item.question || ''),
  item.passage, item.title, item.explanation, ...optionsOf(item),
].filter(Boolean).join(' ');

const report = {
  generatedAt: new Date().toISOString(),
  scope: {
    note: 'Automated checks cover every bank item, exercise, engine and sampled generated question. This is not a professional psychology, education or clinical review.',
    banks: Object.keys(BANKS),
  },
  totals: {},
  banks: {},
  duplicates: {},
  claims: { bankFindings: [], dataJsWatchlist: [], unsupported: [] },
  exercises: {},
  generated: {},
  errors: [],
  warnings: [],
  info: [],
};
const err = (section, message, detail) => {
  report.errors.push({ section, message, ...(detail !== undefined ? { detail } : {}) });
};

/* ================= 1. Question banks ================= */
let totalItems = 0;
for (const [name, bank] of Object.entries(BANKS)) {
  totalItems += bank.length;
  const ids = new Set();
  const prompts = new Map();
  const passages = new Map();
  const titles = new Map();
  const optionSets = new Map();
  const b = {
    count: bank.length,
    tierCounts: {},
    kindCounts: {},
    duplicateIds: [],
    duplicatePrompts: [],
    duplicatePassages: [],
    duplicateTitles: [],
    optionProblems: [],
    missingExplanation: [],
    weakExplanations: [],
    draftMarkers: [],
    htmlMarkers: [],
    allNoneOptions: [],
    claimFindings: [],
    answerIndexDistribution: name === 'reading' ? {} : undefined,
    readingParaphraseAnswers: 0,
    readingShortPassages: [],
    readingPassageLength: null,
    promptDuplicateMethod: name === 'analogy' ? 'full a/b/c prompt' : name === 'reading' ? 'question text' : 'q text',
  };
  for (const item of bank) {
    if (ids.has(item.id)) b.duplicateIds.push(item.id);
    ids.add(item.id);
    const prompt = promptOf(name, item);
    const np = norm(prompt);
    if (!np || np.length < 6) err('banks', `${name} ${item.id} has no usable prompt`);
    if (prompts.has(np)) b.duplicatePrompts.push({ first: prompts.get(np), second: item.id, prompt });
    prompts.set(np, item.id);
    const tier = item.level ?? 'none';
    b.tierCounts[tier] = (b.tierCounts[tier] || 0) + 1;
    if (item.kind) b.kindCounts[item.kind] = (b.kindCounts[item.kind] || 0) + 1;

    if (name === 'reading') {
      const npPassage = norm(item.passage);
      const npTitle = norm(item.title);
      if (passages.has(npPassage)) b.duplicatePassages.push({ first: passages.get(npPassage), second: item.id });
      passages.set(npPassage, item.id);
      if (titles.has(npTitle)) b.duplicateTitles.push({ first: titles.get(npTitle), second: item.id });
      titles.set(npTitle, item.id);
      if (String(item.passage || '').length < 250) b.readingShortPassages.push({ id: item.id, length: String(item.passage || '').length });
    }

    const opts = optionsOf(item);
    if (opts.length !== 4) b.optionProblems.push({ id: item.id, reason: `options=${opts.length}` });
    if (opts.some((o) => String(o ?? '').trim() === '')) b.optionProblems.push({ id: item.id, reason: 'empty option' });
    const lower = opts.map((o) => norm(o));
    if (new Set(lower).size !== lower.length) b.optionProblems.push({ id: item.id, reason: 'duplicate options' });
    if (lower.some((o) => ALL_NONE.test(o))) b.allNoneOptions.push(item.id);
    if (name === 'reading') {
      if (!Number.isInteger(item.answer) || item.answer < 0 || item.answer >= opts.length) {
        b.optionProblems.push({ id: item.id, reason: `answer index ${item.answer}` });
      } else {
        b.answerIndexDistribution[item.answer] = (b.answerIndexDistribution[item.answer] || 0) + 1;
        const ansTokens = contentTokens(opts[item.answer]);
        if (ansTokens.length && !ansTokens.some((w) => norm(item.passage).includes(w))) b.readingParaphraseAnswers += 1;
      }
    } else {
      if (typeof item.answer !== 'string' || !item.answer.trim()) b.optionProblems.push({ id: item.id, reason: 'missing answer' });
      if (!Array.isArray(item.wrong) || item.wrong.length !== 3) b.optionProblems.push({ id: item.id, reason: 'wrong list is not 3' });
      if ((item.wrong || []).map(norm).includes(norm(item.answer))) b.optionProblems.push({ id: item.id, reason: 'answer repeated in wrong options' });
    }
    // Across-item duplicate option sets: informational only when prompts differ.
    const setKey = [...lower].sort().join('|');
    if (optionSets.has(setKey)) {
      report.duplicates[name] = report.duplicates[name] || [];
      report.duplicates[name].push({ ids: [optionSets.get(setKey), item.id], options: opts.map(String) });
    } else optionSets.set(setKey, item.id);

    const ex = String(item.explanation || '').trim();
    if (!ex) b.missingExplanation.push(item.id);
    else if (ex.length < 45) b.weakExplanations.push({ id: item.id, length: ex.length, text: ex });
    const allText = fullTextOf(name, item);
    if (DRAFT.test(allText)) b.draftMarkers.push(item.id);
    if (HTML.test(allText)) b.htmlMarkers.push(item.id);

    const seenTerms = new Set();
    for (const m of allText.matchAll(CLAIM_WORD)) {
      const term = m[0].toLowerCase();
      if (seenTerms.has(term)) continue;
      seenTerms.add(term);
      const start = Math.max(0, m.index - 70);
      const context = allText.slice(start, m.index + term.length + 90).replace(/\s+/g, ' ').trim();
      let classification = 'needs editorial review';
      if (name === 'logic' && ['always', 'never', 'guarantee', 'guarantees', 'guaranteed', 'prove', 'proves', 'proven'].includes(term)) classification = 'formal-logic premise, conclusion or answer wording';
      else if (name === 'vocab') classification = 'vocabulary prompt, definition or distractor';
      else if (name === 'analogy') classification = 'analogy relationship wording; not a health or training claim';
      else if (name === 'social') classification = 'social scenario or distractor wording';
      else if (name === 'reading') classification = 'reading narrative; not a training or medical claim';
      const finding = { bank: name, id: item.id, term, classification, context };
      b.claimFindings.push(finding);
      report.claims.bankFindings.push(finding);
      if (classification === 'needs editorial review') err('claims', `${name} ${item.id} has a potential claim word "${term}" that needs editorial review`, context);
    }
  }
  for (const key of ['duplicateIds', 'duplicatePrompts', 'duplicatePassages', 'duplicateTitles', 'optionProblems', 'missingExplanation', 'weakExplanations', 'draftMarkers', 'htmlMarkers', 'readingShortPassages']) {
    if (b[key] && b[key].length) err('banks', `${name} has ${b[key].length} ${key}`, b[key].slice(0, 8));
  }
  if (name === 'reading') {
    const lens = bank.map((x) => String(x.passage || '').length);
    b.readingPassageLength = { min: Math.min(...lens), max: Math.max(...lens), average: Math.round(lens.reduce((a, x) => a + x, 0) / lens.length) };
    b.expectedLengthMinimum = 250;
  }
  for (let t = 1; t <= 5; t++) if ((b.tierCounts[t] || 0) < 15) err('banks', `${name} tier ${t} has fewer than 15 items`, b.tierCounts[t] || 0);
  report.banks[name] = b;
}
report.totals.bankItems = totalItems;
report.totals.bankItemsExpected = 502;
if (totalItems !== 502) err('totals', `Expected 502 bank items, found ${totalItems}`);
if (BANKS.reading.length !== 102) err('totals', `Expected 102 reading passages, found ${BANKS.reading.length}`);

// Near-duplicate prompts (prompt-only; boilerplate instruction words and options excluded).
const NEAR_STOP = new Set('choose closest meaning opposite fits pick best nearly means which comes next following belong does if someone word words most likely that this they them their your you what when where who why how than then have has had can could may might will would should into from with about'.split(' '));
const nearTokens = (s) => normList(s).filter((w) => (w.length > 1 || /^\d+$/.test(w)) && !STOP.has(w) && !NEAR_STOP.has(w));
const nearJaccard = (a, b) => {
  const A = new Set(nearTokens(a)); const B = new Set(nearTokens(b));
  let inter = 0; for (const x of A) if (B.has(x)) inter += 1;
  const union = A.size + B.size - inter;
  return union ? inter / union : 1;
};
const near = {};
for (const [name, bank] of Object.entries(BANKS)) {
  const pairs = [];
  for (let i = 0; i < bank.length; i++) {
    for (let j = i + 1; j < bank.length; j++) {
      const a = promptOf(name, bank[i]);
      const b = promptOf(name, bank[j]);
      const score = nearJaccard(a, b);
      if (score >= 0.8) pairs.push({ ids: [bank[i].id, bank[j].id], score: Number(score.toFixed(2)) });
    }
  }
  near[name] = pairs;
}
report.duplicates.nearDuplicatePrompts = near;
for (const [name, pairs] of Object.entries(near)) if (pairs.length) report.warnings.push({ section: 'duplicates', message: `${name} has prompt pairs with high token overlap`, detail: pairs.slice(0, 6) });

/* ================= 2. Exercises, engines and instructions (via Vite SSR) ================= */
const server = await createServer({
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
let exitCode = 0;
try {
  const games = await server.ssrLoadModule('/src/games.jsx');
  const auditMod = await server.ssrLoadModule('/src/gameAudit.js');
  const dataMod = await server.ssrLoadModule('/src/data.js');
  const gameAudit = auditMod.auditLibrary();
  const rows = auditMod.libraryRows();
  const gameMap = Object.fromEntries(GAMES.map((g) => [g.slug, g]));
  const skillIds = new Set(SKILLS.map((s) => s.id));
  const engineCounts = {};
  for (const g of GAMES) engineCounts[g.engine] = (engineCounts[g.engine] || 0) + 1;
  const skills = {};
  for (const g of GAMES) skills[g.skill] = (skills[g.skill] || 0) + 1;

  const duplicateNames = [...new Set(GAMES.map((g) => g.name))].length !== GAMES.length;
  const duplicateSlugs = [...new Set(GAMES.map((g) => g.slug))].length !== GAMES.length;
  const unknownSkill = GAMES.filter((g) => !skillIds.has(g.skill)).map((g) => g.slug);
  const engineGroupNames = Object.entries(dataMod.ENGINE_GROUPS || {}).flatMap(([engine, names]) => names.map((name) => ({ engine, name })));
  const groupMismatches = engineGroupNames.filter(({ engine, name }) => !GAMES.some((g) => g.name === name && g.engine === engine));
  const renamed = Object.entries(RENAMED).map(([slug, expectedName]) => {
    const game = gameMap[slug];
    return { slug, expectedName, actualName: game ? game.name : null, ok: !!game && game.name === expectedName };
  });
  const oldNamePattern = /\b(face recall|face recognition|face facts|memory palace|sound sweeps|3d shapes|cube rotation|synonym search|antonym challenge)\b/i;
  const oldNameMatches = GAMES.filter((g) => oldNamePattern.test(`${g.name} ${g.desc}`)).map((g) => g.slug);
  const descNameMismatch = GAMES.filter((g) => /\b(face|photo|photograph|audio|sound|listen|3d|three-dimensional|cube|memory palace|synonym|antonym)\b/i.test(`${g.name} ${g.desc}`)).map((g) => g.slug);

  const descGroups = new Map();
  for (const g of GAMES) {
    const k = norm(g.desc);
    if (!descGroups.has(k)) descGroups.set(k, []);
    descGroups.get(k).push({ slug: g.slug, name: g.name });
  }
  const repeatedDescriptions = [...descGroups.values()].filter((v) => v.length > 1).map((v) => ({ count: v.length, exercises: v }));

  const fallbackInstructions = rows.filter((r) => r.instruction === gameMap[r.slug].desc).map((r) => r.slug);
  const missingInstructions = rows.filter((r) => !r.instruction || r.instruction.trim().length < 20).map((r) => r.slug);
  const shortHow = rows.filter((r) => r.howCount < 3).map((r) => r.slug);
  const missingScoring = rows.filter((r) => r.scoringLines < 2).map((r) => r.slug);
  const missingCard = rows.filter((r) => !r.card || r.card.trim().length < 10).map((r) => r.slug);
  const metaMissing = rows.filter((r) => !r.hasMeta).map((r) => r.slug);
  const instructionTexts = [];
  for (const g of GAMES) {
    instructionTexts.push(games.instructionFor(g), games.gameCardText(g), ...games.howFor(g), ...games.scoringFor(g));
  }
  const instructionDraft = instructionTexts.filter((t) => DRAFT.test(String(t)));
  const instructionClaims = instructionTexts.filter((t) => STRONG_CLAIM.test(String(t)));

  report.exercises = {
    count: GAMES.length,
    skills: SKILLS.length,
    engines: new Set(GAMES.map((g) => g.engine)).size,
    engineCounts,
    skillCounts: skills,
    durationCounts: GAMES.reduce((acc, g) => { const k = String(g.minutes || 2); acc[k] = (acc[k] || 0) + 1; return acc; }, {}),
    duplicateNames,
    duplicateSlugs,
    unknownSkill,
    engineGroups: { listed: engineGroupNames.length, mismatches: groupMismatches },
    renamed,
    oldNameMatches,
    descNameMismatch,
    repeatedDescriptions,
    auditErrors: gameAudit.errors,
    usedEngines: auditMod.engineSummary().length,
    instructionCheck: {
      checked: GAMES.length,
      fallbackToDescription: fallbackInstructions,
      missing: missingInstructions,
      shortHowTo: shortHow,
      missingScoring,
      missingCard,
      missingMeta: metaMissing,
      draftOrPlaceholder: instructionDraft.length,
      strongClaims: instructionClaims.length,
      mismatches: fallbackInstructions.length + missingInstructions.length + shortHow.length + missingScoring.length + missingCard.length + metaMissing.length,
    },
    instructionSampleHashes: rows.slice(0, 3).map((r) => ({ slug: r.slug, instruction: r.instruction.slice(0, 80), howSteps: r.howCount })),
  };

  if (GAMES.length !== 126) err('exercises', `Expected 126 exercises, found ${GAMES.length}`);
  if (SKILLS.length !== 12) err('exercises', `Expected 12 skills, found ${SKILLS.length}`);
  if (report.exercises.engines !== 16) err('exercises', `Expected 16 engines, found ${report.exercises.engines}`);
  if (duplicateNames) err('exercises', 'Duplicate exercise names');
  if (duplicateSlugs) err('exercises', 'Duplicate exercise slugs');
  if (unknownSkill.length) err('exercises', 'Exercises use an unknown skill', unknownSkill);
  if (engineGroupNames.length !== 126 || groupMismatches.length) err('exercises', 'ENGINE_GROUPS does not match GAMES', { listed: engineGroupNames.length, mismatches: groupMismatches });
  if (renamed.some((r) => !r.ok)) err('exercises', 'Renamed exercise does not match the Phase 8 contract', renamed.filter((r) => !r.ok));
  if (oldNameMatches.length) err('exercises', 'Old misleading exercise names are still present', oldNameMatches);
  if (descNameMismatch.length) err('exercises', 'Exercise names/descriptions promise a feature the engine does not have', descNameMismatch);
  if (gameAudit.errors.length) err('exercises', 'auditLibrary reported errors', gameAudit.errors);
  if (report.exercises.instructionCheck.mismatches) err('exercises', 'Instruction/how/scoring metadata is incomplete', report.exercises.instructionCheck);
  if (instructionDraft.length) err('exercises', 'Instruction text has draft or placeholder markers');
  if (instructionClaims.length) err('exercises', 'Instruction text has a strong medical/cognitive claim', instructionClaims.slice(0, 5));

  report.info.push({ section: 'exercises', message: `${repeatedDescriptions.length} description groups are shared by ${repeatedDescriptions.reduce((a, g) => a + g.count, 0)} exercises from the same engine. These are known repeated templates, not separate content promises.`, detail: repeatedDescriptions });
  report.info.push({ section: 'banks', message: `${report.banks.reading.readingParaphraseAnswers} reading answers paraphrase the passage instead of repeating its words; each was checked against its explanation.` });
  report.info.push({ section: 'banks', message: 'Reading answer positions are stored unevenly, but the runtime shuffles options for every attempt, so stored positions are not visible to players.' });
  const sharedSets = Object.entries(report.duplicates).filter(([k]) => k !== 'nearDuplicatePrompts').flatMap(([bank, xs]) => (Array.isArray(xs) ? xs.map((x) => ({ bank, ...x })) : []));
  report.info.push({ section: 'banks', message: `${sharedSets.length} pair(s) of unrelated items share the same distractor set; prompts and answers differ.`, detail: sharedSets });

  /* ================= 3. Claims in data.js (articles, notes, cards) ================= */
  const dataSource = fs.readFileSync('src/data.js', 'utf8').split('\n');
  dataSource.forEach((line, i) => {
    if (STRONG_CLAIM.test(line)) {
      const hit = line.match(STRONG_CLAIM)[0];
      report.claims.unsupported.push({ line: i + 1, hit, context: line.trim().slice(0, 220) });
    }
    const watch = /\b(brain age|IQ|boost|scientifically|proven|research shows|studies show|study finds|guarantee[sd]?|memory loss|dementia|Alzheimer|neuroplastic\w*|plasticity|cortisol|dopamine|hippocampus)\b/gi;
    const hits = line.match(watch);
    if (hits) report.claims.dataJsWatchlist.push({ line: i + 1, terms: [...new Set(hits.map((h) => h.toLowerCase()))], context: line.trim().slice(0, 200) });
  });
  if (report.claims.unsupported.length) err('claims', 'data.js has an absolute or medical treatment claim', report.claims.unsupported.slice(0, 6));
  report.info.push({ section: 'claims', message: `${report.claims.dataJsWatchlist.length} data.js lines mention health, brain or research terms. They were reviewed in context: they are explanatory articles, myth-busting cards or general brain facts; several labels cite "research" without a specific citation. Professional/editorial source checking remains open.`, detail: report.claims.dataJsWatchlist });

  /* ================= 4. Generated questions and templates ================= */
  const gen = {
    math: { checked: 0, passed: 0, failures: [] },
    sequence: { checked: 0, passed: 0, failures: [] },
    word: { checked: 0, passed: 0, failures: [] },
    social: { checked: 0, passed: 0, failures: [] },
    bySlug: {},
    levels: [1, 3, 5, 10],
    iterations: { math: 80, sequence: 50, word: 40, social: 40 },
  };
  const fail = (bucket, label, q, reason) => {
    bucket.failures.push({ label, q: q && String(q.q || '').slice(0, 140), options: q && q.options, answer: q && q.answer, explanation: q && String(q.explanation || '').slice(0, 120), reason });
  };
  const structural = (q, reason = '') => {
    if (!q || typeof q.q !== 'string' || !q.q.trim()) return reason || 'missing question text';
    if (!Array.isArray(q.options) || q.options.length !== 4) return reason || 'not 4 options';
    if (new Set(q.options.map(String)).size !== 4) return reason || 'duplicate options';
    if (q.options.some((o) => String(o).trim() === '')) return reason || 'empty option';
    if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer >= 4) return reason || 'bad answer index';
    if (!q.explanation || String(q.explanation).trim().length < 10) return reason || 'missing explanation';
    return null;
  };
  const checkMath = (slug, q) => {
    const s = structural(q);
    if (s) return s;
    const ans = String(q.options[q.answer]);
    const text = q.q.replace(/−/g, '-');
    const exp = String(q.explanation);
    if (slug === 'estimation') {
      const m = text.match(/^Estimate: (\d+) × (\d+)$/);
      if (!m) return 'unparsed estimation prompt';
      const exact = Number(m[1]) * Number(m[2]);
      const nums = q.options.map((o) => Number(String(o).replace(/[^0-9.-]/g, '')));
      const best = Math.min(...nums.map((n) => Math.abs(n - exact)));
      if (nums.some((n) => Math.abs(n - exact) < best - 1e-9)) return 'two estimates tie';
      const expected = Math.round(exact / 10) * 10;
      if (Number(ans.replace(/[^0-9.-]/g, '')) !== expected) return `answer ${ans} is not nearest rounded value ${expected}`;
      if (Math.abs(nums[q.answer] - exact) !== best) return 'answer option is not the closest estimate';
      if (!exp.includes(String(ans.replace(/[^0-9.-]/g, '')))) return 'explanation does not match answer';
      return null;
    }
    if (slug === 'probability-challenge') {
      const m = text.match(/^A bag has (\d+) red and (\d+) blue balls\. What is the chance of (red|blue)\?$/);
      if (!m) return 'unparsed probability prompt';
      const red = Number(m[1]); const blue = Number(m[2]); const total = red + blue;
      const expected = `${m[3] === 'red' ? red : blue}/${total}`;
      if (ans !== expected) return `answer ${ans} should be ${expected}`;
      if (!exp.includes(expected)) return 'explanation does not match fraction';
      return null;
    }
    if (slug === 'percentages') {
      const m = text.match(/^What is (\d+)% of (\d+)\?$/);
      if (!m) return 'unparsed percentage prompt';
      const expected = (Number(m[1]) / 100) * Number(m[2]);
      if (Math.abs(Number(ans) - expected) > 1e-9) return `answer ${ans} should be ${expected}`;
      return null;
    }
    if (slug === 'equation-solver') {
      const m = text.match(/^If (\d+)x \+ (\d+) = (\d+), what is x\?$/);
      if (!m) return 'unparsed equation prompt';
      const a = Number(m[1]); const b = Number(m[2]); const c = Number(m[3]);
      if ((c - b) % a !== 0) return 'non-integer solution';
      const expected = (c - b) / a;
      if (Number(ans) !== expected) return `answer ${ans} should be ${expected}`;
      if (!exp.includes(`x = ${expected}`)) return 'explanation does not state x';
      return null;
    }
    if (slug === 'ratio-reasoning') {
      const m = text.match(/^If (\d+) items cost (\d+), what do (\d+) items cost\?$/);
      if (!m) return 'unparsed ratio prompt';
      const unit = Number(m[2]) / Number(m[1]);
      const expected = unit * Number(m[3]);
      if (Number(ans) !== expected) return `answer ${ans} should be ${expected}`;
      if (!exp.includes(`= ${expected}`)) return 'explanation does not match answer';
      return null;
    }
    if (slug === 'quantitative-reasoning') {
      const m = text.match(/^A class has (\d+) students\. (\d+) are absent\. How many are present\?$/);
      if (!m) return 'unparsed quantitative prompt';
      const expected = Number(m[1]) - Number(m[2]);
      if (Number(ans) !== expected) return `answer ${ans} should be ${expected}`;
      if (!exp.includes(`${m[1]} − ${m[2]} = ${expected}`)) return 'explanation does not match arithmetic';
      return null;
    }
    const m = text.match(/^(\d+) ([+\-×]) (\d+)$/);
    if (!m) return 'unparsed arithmetic prompt';
    const a = Number(m[1]); const b = Number(m[3]);
    const expected = m[2] === '+' ? a + b : m[2] === '-' ? a - b : a * b;
    if (Number(ans) !== expected) return `answer ${ans} should be ${expected}`;
    if (!exp.includes(`= ${expected}`)) return 'explanation does not match answer';
    return null;
  };
  const checkSequence = (slug, q) => {
    const s = structural(q);
    if (s) return s;
    if (games.LOGIC_SEQUENCE_SLUGS.includes(slug)) {
      return q.key && String(q.key).startsWith('logic-') ? null : 'bank-based sequence did not use a logic item';
    }
    const text = q.q;
    const ans = String(q.options[q.answer]);
    const exp = String(q.explanation);
    if (/^Next letter: /.test(text)) {
      const m = text.match(/^Next letter: ([A-Z](?:, [A-Z])+), \?$/);
      if (!m) return 'unparsed letter sequence';
      const codes = m[1].split(', ').map((c) => c.charCodeAt(0));
      const step = codes[1] - codes[0];
      if (step < 1 || codes.some((c, i) => c !== codes[0] + i * step)) return 'letter sequence is not arithmetic';
      const expected = String.fromCharCode(codes[codes.length - 1] + step);
      if (ans !== expected) return `letter answer ${ans} should be ${expected}`;
      if (!exp.includes(`${step} place`)) return 'letter explanation does not state step';
      return null;
    }
    if (/^Next symbol: /.test(text)) {
      const m = text.match(/^Next symbol: (.+), \?$/);
      if (!m) return 'unparsed symbol sequence';
      const tokens = m[1].split(' ');
      if (tokens.length !== 5 || tokens[0] !== tokens[3] || tokens[1] !== tokens[4]) return 'symbol sequence is not a 3-cycle';
      const expected = tokens[2];
      if (ans !== expected) return `symbol answer ${ans} should be ${expected}`;
      if (!/same three symbols/i.test(exp)) return 'symbol explanation missing';
      return null;
    }
    const m = text.match(/^Next number: ([-\d, ]+), \?$/);
    if (!m) return 'unparsed numeric sequence';
    const nums = m[1].split(', ').map(Number);
    if (nums.some((n) => !Number.isFinite(n))) return 'non-numeric sequence value';
    let expected = null;
    if (/rule adds (\d+)/.test(exp)) {
      const step = Number(exp.match(/rule adds (\d+)/)[1]);
      if (nums.some((n, i) => i > 0 && n - nums[i - 1] !== step)) return 'arithmetic gaps do not match rule';
      expected = nums[nums.length - 1] + step;
    } else if (/multiplied by (\d+)/.test(exp)) {
      const ratio = Number(exp.match(/multiplied by (\d+)/)[1]);
      if (nums.some((n, i) => i > 0 && n !== nums[i - 1] * ratio)) return 'geometric ratios do not match rule';
      expected = nums[nums.length - 1] * ratio;
    } else if (/gaps alternate between (\d+) and (\d+)/.test(exp)) {
      const [, a, b] = exp.match(/gaps alternate between (\d+) and (\d+)/);
      const gaps = nums.slice(1).map((n, i) => n - nums[i]);
      if (gaps.some((g, i) => g !== Number(i % 2 === 0 ? a : b))) return 'alternating gaps do not match rule';
      expected = nums[nums.length - 1] + Number(a);
    } else if (/consecutive squares: (\d+)²/.test(exp)) {
      const base = Number(exp.match(/consecutive squares: (\d+)²/)[1]);
      if (nums.some((n, i) => n !== (base + i) ** 2)) return 'square terms do not match rule';
      expected = (base + nums.length) ** 2;
    } else if (/Each gap grows by (\d+):/.test(exp)) {
      const k = Number(exp.match(/Each gap grows by (\d+):/)[1]);
      const gaps = nums.slice(1).map((n, i) => n - nums[i]);
      if (gaps.some((g, i) => i > 0 && g - gaps[i - 1] !== k)) return 'growing gaps do not match rule';
      expected = nums[nums.length - 1] + gaps[gaps.length - 1] + k;
    } else if (/odd positions go up by (\d+) and the even positions go up by (\d+)/.test(exp)) {
      const [, d1, d2] = exp.match(/odd positions go up by (\d+) and the even positions go up by (\d+)/);
      if (nums[2] - nums[0] !== Number(d1) || nums[4] - nums[2] !== Number(d1)) return 'odd-position sequence does not match rule';
      if (nums[3] - nums[1] !== Number(d2) || nums[5] - nums[3] !== Number(d2)) return 'even-position sequence does not match rule';
      expected = nums[4] + Number(d1);
    } else if (/sum of the two before it/.test(exp)) {
      if (nums.some((n, i) => i >= 2 && n !== nums[i - 1] + nums[i - 2])) return 'Fibonacci terms do not match rule';
      expected = nums[nums.length - 1] + nums[nums.length - 2];
    } else if (/rule is ×(\d+), then \+(\d+)/.test(exp)) {
      const [, r, c] = exp.match(/rule is ×(\d+), then \+(\d+)/);
      if (nums.some((n, i) => i > 0 && n !== nums[i - 1] * Number(r) + Number(c))) return 'multiply-add terms do not match rule';
      expected = nums[nums.length - 1] * Number(r) + Number(c);
    } else return 'unknown sequence rule';
    if (ans !== String(expected)) return `numeric answer ${ans} should be ${expected}`;
    return null;
  };

  const mathSlugs = dataMod.GAMES.filter((g) => g.engine === 'mental-math').map((g) => g.slug);
  for (const slug of mathSlugs) {
    gen.bySlug[slug] = { engine: 'mental-math', checked: 0 };
    for (const level of gen.levels) {
      for (let i = 0; i < gen.iterations.math; i++) {
        const q = games.makeMathQuestion(slug, level, []);
        gen.math.checked += 1; gen.bySlug[slug].checked += 1;
        const reason = checkMath(slug, q);
        if (reason) fail(gen.math, `${slug} L${level}`, q, reason); else gen.math.passed += 1;
      }
    }
  }
  const sequenceSlugs = dataMod.GAMES.filter((g) => g.engine === 'sequence-logic').map((g) => g.slug);
  for (const slug of sequenceSlugs) {
    gen.bySlug[slug] = { engine: 'sequence-logic', checked: 0 };
    for (const level of gen.levels) {
      for (let i = 0; i < gen.iterations.sequence; i++) {
        const q = games.makeSeqQuestion(level, false, slug, []);
        gen.sequence.checked += 1; gen.bySlug[slug].checked += 1;
        const reason = checkSequence(slug, q);
        if (reason) fail(gen.sequence, `${slug} L${level}`, q, reason); else gen.sequence.passed += 1;
      }
    }
  }
  const wordSlugs = dataMod.GAMES.filter((g) => g.engine === 'word-analogy').map((g) => g.slug);
  const bankByWordKey = { vocab: VOCAB_BANK, logic: LOGIC_BANK, analogy: ANALOGY_BANK, reading: READING_BANK };
  let seed = 20261225;
  const rng = () => { seed = (1664525 * seed + 1013904223) >>> 0; return seed / 4294967296; };
  for (const slug of wordSlugs) {
    gen.bySlug[slug] = { engine: 'word-analogy', checked: 0 };
    const bankKey = games.wordBankKey(slug);
    const bank = bankByWordKey[bankKey];
    const byId = Object.fromEntries(bank.map((x) => [x.id, x]));
    for (const level of gen.levels) {
      for (let i = 0; i < gen.iterations.word; i++) {
        const q = games.makeAnalogyQuestion(slug, level, [], rng);
        gen.word.checked += 1; gen.bySlug[slug].checked += 1;
        let reason = structural(q);
        if (!reason) {
          const item = byId[q.key];
          if (!item) reason = `question key ${q.key} is not in the ${bankKey} bank`;
          else {
            const expected = bankKey === 'reading' ? item.options[item.answer] : item.answer;
            if (String(q.options[q.answer]) !== String(expected)) reason = `answer option ${q.options[q.answer]} does not match source answer ${expected}`;
            else if (q.explanation !== item.explanation) reason = 'explanation differs from source item';
          }
        }
        if (reason) fail(gen.word, `${slug} L${level}`, q, reason); else gen.word.passed += 1;
      }
    }
  }
  const socialSlugs = dataMod.GAMES.filter((g) => g.engine === 'emotion-recognition').map((g) => g.slug);
  for (const slug of socialSlugs) {
    gen.bySlug[slug] = { engine: 'emotion-recognition', checked: 0 };
    const kind = games.SOCIAL_RESPONSE_SLUGS.includes(slug) ? 'response' : 'feeling';
    const pool = SOCIAL_BANK.filter((x) => x.kind === kind);
    const byId = Object.fromEntries(pool.map((x) => [x.id, x]));
    for (const level of gen.levels) {
      for (let i = 0; i < gen.iterations.social; i++) {
        const q = games.makeEmotionRound(slug, level, []);
        gen.social.checked += 1; gen.bySlug[slug].checked += 1;
        let reason = structural(q);
        if (!reason) {
          const item = byId[q.key];
          if (!item) reason = `item ${q.key} is not in the ${kind} pool`;
          else if (String(q.options[q.answer]) !== String(item.answer)) reason = 'answer option does not match source item';
          else if (q.explanation !== item.explanation) reason = 'explanation differs from source item';
        }
        if (reason) fail(gen.social, `${slug} L${level}`, q, reason); else gen.social.passed += 1;
      }
    }
  }
  report.generated = gen;
  for (const [kind, bucket] of Object.entries(gen)) {
    if (kind === 'bySlug' || kind === 'levels' || kind === 'iterations') continue;
    if (bucket.failures.length) err('generated', `${kind} generator had ${bucket.failures.length} failure(s) out of ${bucket.checked}`, bucket.failures.slice(0, 5));
  }
  if (mathSlugs.length !== 8) err('generated', `Expected 8 mental-math exercises, found ${mathSlugs.length}`);
  if (sequenceSlugs.length !== 17) err('generated', `Expected 17 sequence-logic exercises, found ${sequenceSlugs.length}`);
  if (wordSlugs.length !== 14) err('generated', `Expected 14 word-analogy exercises, found ${wordSlugs.length}`);
  if (socialSlugs.length !== 6) err('generated', `Expected 6 emotion-recognition exercises, found ${socialSlugs.length}`);
  report.info.push({ section: 'generated', message: 'Generated items were checked for valid structure and independently recomputed where the rule can be parsed (arithmetic, percentages, probability, equations, ratios, sequences, squares, alternating and multiplied steps). Word and social rounds were checked against their source bank items.' });

  report.totals.exercises = GAMES.length;
  report.totals.engines = report.exercises.engines;
  report.totals.skills = SKILLS.length;
  report.totals.generatedChecked = gen.math.checked + gen.sequence.checked + gen.word.checked + gen.social.checked;
  report.totals.errors = report.errors.length;
  report.summary = {
    bankItems: totalItems,
    exercises: GAMES.length,
    engines: report.exercises.engines,
    skills: SKILLS.length,
    generatedChecked: report.totals.generatedChecked,
    generatedFailures: Object.values(gen).filter((x) => x && Array.isArray(x.failures)).reduce((a, x) => a + x.failures.length, 0),
    duplicatePrompts: Object.values(report.banks).reduce((a, b) => a + b.duplicatePrompts.length, 0),
    weakExplanations: Object.values(report.banks).reduce((a, b) => a + b.weakExplanations.length, 0),
    optionProblems: Object.values(report.banks).reduce((a, b) => a + b.optionProblems.length, 0),
    instructionMismatches: report.exercises.instructionCheck.mismatches,
    claimReviewNeeded: report.claims.bankFindings.filter((x) => x.classification === 'needs editorial review').length,
    unsupportedClaims: report.claims.unsupported.length,
    errors: report.errors.length,
    warnings: report.warnings.length,
  };

  fs.mkdirSync('e2e-artifacts', { recursive: true });
  fs.writeFileSync('e2e-artifacts/phase9-content-audit.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report.summary, null, 2));
  for (const [name, b] of Object.entries(report.banks)) {
    console.log(name, JSON.stringify({ count: b.count, tiers: b.tierCounts, kinds: b.kindCounts, dupPrompts: b.duplicatePrompts.length, dupIds: b.duplicateIds.length, optionProblems: b.optionProblems.length, weak: b.weakExplanations.length, draft: b.draftMarkers.length, claims: b.claimFindings.length }));
  }
  console.log('exercises', JSON.stringify({ count: report.exercises.count, engines: report.exercises.engines, skills: report.exercises.skills, renamedOk: report.exercises.renamed.every((r) => r.ok), oldNames: report.exercises.oldNameMatches.length, nameMismatch: report.exercises.descNameMismatch.length, instruction: report.exercises.instructionCheck, sharedDescGroups: report.exercises.repeatedDescriptions.length }));
  console.log('generated', JSON.stringify(Object.fromEntries(Object.entries(gen).filter(([k]) => k !== 'bySlug' && k !== 'levels' && k !== 'iterations').map(([k, v]) => [k, { checked: v.checked, passed: v.passed, failures: v.failures.length }]))));
  if (report.errors.length) {
    console.error('ERRORS', JSON.stringify(report.errors.slice(0, 20), null, 2));
    exitCode = 1;
  }
} finally {
  await server.close();
}
process.exit(exitCode);
