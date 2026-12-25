// Shared anti-repetition helpers for question-based exercises.
// Pure functions: no React, no storage. The store saves `data.antiRepetition`
// and syncs it with the rest of progress.

export const RECENT_LIMIT = 30;
export const MERGE_LIMIT = 40;

// Mark a key as just shown (newest first).
export function recordRecent(history, key, limit = RECENT_LIMIT) {
  const list = Array.isArray(history) ? history : [];
  if (!key) return list.slice(0, limit);
  return [key, ...list.filter((k) => k !== key)].slice(0, limit);
}

// Pick an item that is not in the recent window. If every item has been seen
// recently, choose from the least recently seen items. Never repeats the single
// immediate last item when another item exists.
export function pickFresh(items, recent, keyOf, rng = Math.random) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (!list.length) return null;
  const hist = Array.isArray(recent) ? recent : [];
  const key = keyOf || ((x) => x && x.id);
  const blocked = new Set(hist.slice(0, RECENT_LIMIT));
  const fresh = list.filter((x) => !blocked.has(key(x)));
  if (fresh.length) {
    const i = Math.min(fresh.length - 1, Math.floor(rng() * fresh.length));
    return fresh[i];
  }
  const lastPos = new Map();
  hist.forEach((k, i) => { if (!lastPos.has(k)) lastPos.set(k, i); });
  // Oldest seen first (largest position in newest-first history).
  const ordered = list.slice().sort((a, b) => (lastPos.get(key(b)) ?? -1) - (lastPos.get(key(a)) ?? -1));
  const lastKey = hist[0];
  const notLast = ordered.filter((x) => key(x) !== lastKey);
  const pool = (notLast.length ? notLast : ordered).slice(0, Math.max(1, Math.ceil(ordered.length / 4)));
  const i = Math.min(pool.length - 1, Math.floor(rng() * pool.length));
  return pool[i];
}

// How many items of a bank are currently blocked by recent history.
export function recentCoverage(items, recent, keyOf) {
  const list = Array.isArray(items) ? items : [];
  const blocked = new Set((Array.isArray(recent) ? recent : []).slice(0, RECENT_LIMIT));
  const key = keyOf || ((x) => x && x.id);
  const seen = list.filter((x) => blocked.has(key(x))).length;
  return { total: list.length, seen, fresh: list.length - seen };
}

// Difficulty band 1..5 from game level 1..10. Two levels share one band.
export function tierForLevel(level) {
  const n = Number(level);
  if (!Number.isFinite(n)) return 2;
  return Math.min(5, Math.max(1, Math.ceil(n / 2)));
}

// Pick from a bank inside the current difficulty tier, widening to neighbouring
// tiers when that tier has too few items or all of them were just seen.
export function pickFromBank(items, level, recent = [], keyOf, rng = Math.random) {
  const list = Array.isArray(items) ? items.filter(Boolean) : [];
  if (!list.length) return null;
  const key = keyOf || ((x) => x && x.id);
  const tier = tierForLevel(level);
  const blocked = new Set((Array.isArray(recent) ? recent : []).slice(0, RECENT_LIMIT));
  const tiers = [tier, tier - 1, tier + 1, tier - 2, tier + 2].filter((t) => t >= 1 && t <= 5);
  for (const t of tiers) {
    const inTier = list.filter((x) => (x.level || 1) === t);
    const unseen = inTier.filter((x) => !blocked.has(key(x)));
    if (unseen.length) {
      const i = Math.min(unseen.length - 1, Math.floor(rng() * unseen.length));
      return unseen[i];
    }
  }
  // All tiers seen recently: use the shared exhausted-bank behaviour.
  return pickFresh(list, recent, key, rng);
}

// Merge synced anti-repetition history. For each bank, keep a newest-first
// unique list. Local keys come first, then remote, then base.
export function mergeAntiRepetition(base, local, remote, limit = MERGE_LIMIT) {
  const b = base && typeof base === 'object' ? base : {};
  const l = local && typeof local === 'object' ? local : {};
  const r = remote && typeof remote === 'object' ? remote : {};
  const banks = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
  const out = {};
  for (const bank of banks) {
    const seen = new Set();
    const list = [];
    for (const src of [l[bank], r[bank], b[bank]]) {
      if (!Array.isArray(src)) continue;
      for (const key of src) {
        if (!key || seen.has(key)) continue;
        seen.add(key);
        list.push(key);
        if (list.length >= limit) break;
      }
      if (list.length >= limit) break;
    }
    if (list.length) out[bank] = list;
  }
  return out;
}

// Shuffle answer texts while keeping the right answer tracked by text.
export function buildOptions(item, shuffle) {
  const answer = item.answer;
  const wrong = Array.isArray(item.wrong) ? item.wrong.filter((w) => w !== answer) : [];
  const base = [answer, ...wrong];
  const options = typeof shuffle === 'function' ? shuffle(base) : base.slice().reverse();
  return { options, answer: options.indexOf(answer) };
}

// Procedural round helper. Call generate() until it makes a key that is not in
// the recent window. Keep the last result when every try is blocked. This stops
// recognisable repeats of layouts, sequences and symbol grids between sessions.
export function pickFreshGenerated(recent, generate, keyOf, maxTries = 25) {
  const hist = Array.isArray(recent) ? recent.slice(0, RECENT_LIMIT) : [];
  const blocked = new Set(hist);
  const key = typeof keyOf === 'function' ? keyOf : (x) => x && x.key;
  let last = null;
  for (let i = 0; i < maxTries; i++) {
    last = generate(i);
    if (!last) continue;
    if (!blocked.has(key(last))) return last;
  }
  return last;
}
