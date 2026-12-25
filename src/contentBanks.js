// Shared question-bank helpers and original content exports.
import { VOCAB_BANK } from './vocabContent.js';
import { LOGIC_BANK } from './logicContent.js';
import { ANALOGY_BANK } from './analogyContent.js';
import { SOCIAL_BANK } from './socialContent.js';
import { READING_ITEMS } from './readingContent.js';
import { buildOptions, pickFromBank, tierForLevel } from './antiRepetition.js';

export { VOCAB_BANK, LOGIC_BANK, ANALOGY_BANK, SOCIAL_BANK };

// The ten original passages (Phase 5) have no explicit level. Give them a
// middle tier so the full bank covers levels 1..5.
const ORIGINAL_LEVELS = [2, 3, 2, 3, 4, 3, 4, 4, 5, 3];
export const READING_BANK = [
  ...READING_ITEMS.slice(0, 10).map((item, i) => ({ ...item, level: item.level || ORIGINAL_LEVELS[i] || 3 })),
  ...READING_ITEMS.slice(10).map((item) => ({ ...item, level: item.level || 2 })),
];

// Shuffle with an optional random function, for deterministic tests.
export function shuffleWithRng(arr, rng = Math.random) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rng() * (i + 1)));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Turn one bank item into a question with shuffled options. The key is stable
// across shuffles so anti-repetition tracks the item, not the option order.
export function choiceFromItem(item, shuffle = (arr) => shuffleWithRng(arr)) {
  if (!item) return null;
  const built = buildOptions(item, shuffle);
  return {
    q: item.q,
    options: built.options,
    answer: built.answer,
    explanation: item.explanation || '',
    level: item.level || 1,
    key: item.id,
  };
}

export function makeBankQuestion(bank, level, recent = [], rng = Math.random) {
  const item = pickFromBank(bank, level, recent, (x) => x.id, rng);
  if (!item) return null;
  const q = choiceFromItem(item, (arr) => shuffleWithRng(arr, rng));
  return { ...q, key: item.id, tier: tierForLevel(level) };
}
