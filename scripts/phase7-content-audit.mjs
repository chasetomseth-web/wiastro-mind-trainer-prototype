// Phase 7 automated content audit. Scans all 502 bank items and 126 exercises
// for mechanical quality flags. It does not judge factual correctness or reading
// level; those need human editorial review. Writes e2e-artifacts/phase7-content-audit.json.
import fs from 'node:fs';
import { READING_BANK } from '../src/contentBanks.js';
import { VOCAB_BANK } from '../src/vocabContent.js';
import { SOCIAL_BANK } from '../src/socialContent.js';
import { LOGIC_BANK } from '../src/logicContent.js';
import { ANALOGY_BANK } from '../src/analogyContent.js';
import { GAMES, BRAIN_NOTES } from '../src/data.js';

const BANKS = { vocab: VOCAB_BANK, analogy: ANALOGY_BANK, logic: LOGIC_BANK, social: SOCIAL_BANK, reading: READING_BANK };
const DRAFT = /wait\s*[—-]|TODO|FIXME|intended inference|lorem ipsum|placeholder/i;
const ABSOLUTE = /\b(always|never|guarantee[sd]?|proven|proves?|IQ|brain age|dementia|Alzheimer|cure[sd]?|clinically|diagnos\w+)\b/i;
const ALL_NONE = /^(all|none) of the above\b/i;

function optionsOf(item) {
  if (item.options) return item.options;
  const parts = [];
  if (item.answer !== undefined) parts.push(item.answer);
  if (Array.isArray(item.wrong)) parts.push(...item.wrong);
  return parts;
}

const report = { generatedAt: new Date().toISOString(), banks: {}, exercises: {}, totals: {} };
let totalItems = 0;
for (const [name, bank] of Object.entries(BANKS)) {
  totalItems += bank.length;
  const ids = new Set();
  const prompts = new Map();
  const b = {
    count: bank.length,
    tierCounts: {},
    duplicateIds: [],
    duplicatePrompts: [],
    optionProblems: [],
    draftMarkers: [],
    claimWords: [],
    allNoneOptions: [],
    weakExplanations: [],
    missingExplanation: [],
    socialSingleCue: 0,
    readingInference: 0,
  };
  for (const item of bank) {
    if (ids.has(item.id)) b.duplicateIds.push(item.id);
    ids.add(item.id);
    const prompt = item.q || item.passage || item.a || item.id;
    if (prompts.has(prompt)) b.duplicatePrompts.push([prompts.get(prompt), item.id]);
    prompts.set(prompt, item.id);
    const tier = item.level ?? 'none';
    b.tierCounts[tier] = (b.tierCounts[tier] || 0) + 1;
    const opts = optionsOf(item);
    if (opts.length !== 4) b.optionProblems.push({ id: item.id, reason: `options=${opts.length}` });
    const lower = opts.map((o) => String(o).trim().toLowerCase());
    if (new Set(lower).size !== lower.length) b.optionProblems.push({ id: item.id, reason: 'duplicate options' });
    if (lower.some((o) => ALL_NONE.test(o))) b.allNoneOptions.push(item.id);
    const text = [item.q, item.passage, item.title, item.explanation, ...opts].filter(Boolean).join(' ');
    if (DRAFT.test(text)) b.draftMarkers.push(item.id);
    if (ABSOLUTE.test(text)) b.claimWords.push({ id: item.id, hit: text.match(ABSOLUTE)[0] });
    const ex = String(item.explanation || '').trim();
    if (!ex) b.missingExplanation.push(item.id);
    else if (ex.length < 45) b.weakExplanations.push({ id: item.id, len: ex.length, text: ex });
    if (name === 'social' && item.kind === 'feeling' && /most likely feeling/i.test(item.q || '')) b.socialSingleCue += 1;
    if (name === 'reading') {
      const ans = String(item.answer || '').replace(/^["']|["']$/g, '');
      const words = ans.split(/\s+/).filter((w) => w.length > 3);
      if (words.length && !words.some((w) => String(item.passage || '').toLowerCase().includes(w.toLowerCase()))) b.readingInference += 1;
    }
  }
  report.banks[name] = b;
}
report.totals.bankItems = totalItems;
report.totals.bankItemsExpected = 502;

const exercises = GAMES.map((g) => ({ slug: g.slug, name: g.name, engine: g.engine, desc: g.desc }));
const nameFlags = [];
for (const g of exercises) {
  const blob = `${g.name} ${g.desc}`.toLowerCase();
  const reasons = [];
  if (/3d|three-dimensional|cube/.test(blob) && /spatial-rotation/.test(g.engine)) reasons.push('3D name on a 2D rotation engine');
  if (/sound|audio|listen/.test(blob) && !/audio/i.test(g.engine)) reasons.push('audio/sound wording; engine may be visual only');
  if (/face|photo|photograph/.test(blob)) reasons.push('face/photo wording; check card media');
  if (/memory palace|memory-palace/.test(blob)) reasons.push('memory palace wording shares the recall grid');
  if (/synonym|antonym/.test(blob)) reasons.push('synonym/antonym name uses the mixed analogy bank');
  if (reasons.length) nameFlags.push({ slug: g.slug, name: g.name, engine: g.engine, reasons });
}
const descFlags = exercises.filter((g) => DRAFT.test(g.desc) || ABSOLUTE.test(g.desc));
const brainFlags = (BRAIN_NOTES || []).filter((n) => ABSOLUTE.test(String(n.body || '')) || /\balways\b|\bmore than\b/i.test(String(n.body || ''))).map((n) => ({ title: n.title, hit: (String(n.body).match(ABSOLUTE) || String(n.body).match(/\balways\b/))?.[0] }));
report.exercises = {
  count: exercises.length,
  engines: [...new Set(exercises.map((g) => g.engine))].length,
  nameFlags,
  descFlags,
  brainNoteFlags: brainFlags,
};
report.totals.exercises = exercises.length;
fs.mkdirSync('e2e-artifacts', { recursive: true });
fs.writeFileSync('e2e-artifacts/phase7-content-audit.json', JSON.stringify(report, null, 2));

console.log('TOTAL bank items', totalItems, 'exercises', exercises.length, 'engines', report.exercises.engines);
for (const [name, b] of Object.entries(report.banks)) {
  console.log(name, JSON.stringify({ count: b.count, tiers: b.tierCounts, dupIds: b.duplicateIds.length, dupPrompts: b.duplicatePrompts.length, optionProblems: b.optionProblems.length, draft: b.draftMarkers.length, claims: b.claimWords.length, allNone: b.allNoneOptions.length, weak: b.weakExplanations.length, singleCueSocial: b.socialSingleCue, inference: b.readingInference }));
}
console.log('exercise nameFlags', nameFlags.length, 'descFlags', descFlags.length, 'brainNoteFlags', brainFlags.length);
console.log('weak explanation sample', Object.fromEntries(Object.entries(report.banks).map(([k, v]) => [k, v.weakExplanations.slice(0, 8).map((x) => x.id + ':' + x.text)])));
