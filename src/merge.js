// Merge two progress documents from the same account without losing work.
// base is the last copy this browser saw on the server, local is this browser's
// current copy, remote is the newer copy the server sent back with a 409 reply.
//
// Rules:
// - Lists of training records (sessions, runs, reviews, lessons, cards, decks,
//   coach messages, trophies) are joined. Nothing from either side is dropped.
// - Counters add the changes from both sides.
// - Settings and profile fields use a three-way pick: a field this browser
//   changed wins over the remote copy; otherwise the remote copy is kept.

const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const isObj = (x) => !!x && typeof x === 'object' && !Array.isArray(x);
const same = (a, b) => JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b);
const arr = (x) => (Array.isArray(x) ? x : []);
const obj = (x) => (isObj(x) ? x : {});

export const cloneProgress = (x) => clone(x);

function pick(base, local, remote) {
  if (same(local, base)) return clone(remote);
  if (same(remote, base)) return clone(local);
  return clone(local);
}

function pickFields(base, local, remote) {
  const b = obj(base), l = obj(local), r = obj(remote);
  if (!isObj(local) && !isObj(remote)) return pick(base, local, remote);
  const out = {};
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
  for (const k of keys) out[k] = pick(b[k], l[k], r[k]);
  return out;
}

function mergeMap(base, local, remote, mergeValue) {
  const b = obj(base), l = obj(local), r = obj(remote);
  const out = {};
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
  for (const k of keys) out[k] = mergeValue(b[k], l[k], r[k], k);
  return out;
}

function mergeCounter(base, local, remote) {
  const b = Number(base), l = Number(local) || 0, r = Number(remote) || 0;
  if (Number.isFinite(b) && l >= b && r >= b) return b + (l - b) + (r - b);
  return Math.max(l, r);
}

function unionList(base, local, remote, keyOf, compare) {
  const seen = new Map();
  for (const list of [arr(remote), arr(local), arr(base)]) {
    for (const item of list) {
      const k = keyOf(item);
      if (!seen.has(k)) seen.set(k, item);
    }
  }
  const out = [...seen.values()].map(clone);
  if (compare) out.sort(compare);
  return out;
}

const whenOf = (x) => {
  if (typeof x === 'string') return x;
  if (x && typeof x === 'object') return x.completedAt || x.takenAt || x.date || '';
  return '';
};
const byDateDesc = (a, b) => String(whenOf(b)).localeCompare(String(whenOf(a)));

const sessionKey = (s) => (s && s.id ? 'id:' + s.id : ['s', whenOf(s), s && s.gameSlug, s && (s.score ?? s.rawScore)].join('|'));

function mergeGameStats(base, local, remote) {
  return mergeMap(base, local, remote, (bv, lv, rv) => {
    const b = obj(bv), l = obj(lv), r = obj(rv);
    return {
      ...clone(b), ...clone(r), ...clone(l),
      best: Math.max(Number(l.best) || 0, Number(r.best) || 0, Number(b.best) || 0),
      sessions: mergeCounter(b.sessions, l.sessions, r.sessions),
      bestLevel: Math.max(Number(l.bestLevel) || 0, Number(r.bestLevel) || 0, Number(b.bestLevel) || 0),
      favorite: pick(b.favorite, l.favorite, r.favorite),
    };
  });
}

function mergeTrophies(base, local, remote) {
  return mergeMap(base, local, remote, (bv, lv, rv) => pick(bv, lv, rv));
}

function mergeStampMaps(base, local, remote) {
  // lessonsDone, articlesRead: key -> timestamp. Keep the earliest time it was done.
  return mergeMap(base, local, remote, (bv, lv, rv) => {
    const vals = [bv, lv, rv].filter((x) => x !== undefined && x !== null);
    if (!vals.length) return undefined;
    return vals.sort()[0];
  });
}

function mergeCards(base, local, remote) {
  return mergeMap(base, local, remote, (bv, lv, rv) => {
    if (!isObj(lv) && !isObj(rv)) return pick(bv, lv, rv);
    return mergeMap(bv, lv, rv, (cb, cl, cr) => {
      if (!isObj(cl) && !isObj(cr)) return pick(cb, cl, cr);
      if (same(cl, cb)) return clone(cr);
      if (same(cr, cb)) return clone(cl);
      const ld = new Date(cl && cl.due || 0).getTime();
      const rd = new Date(cr && cr.due || 0).getTime();
      if (ld !== rd) return ld > rd ? clone(cl) : clone(cr);
      return (Number(cr && cr.reps) || 0) > (Number(cl && cl.reps) || 0) ? clone(cr) : clone(cl);
    });
  });
}

function mergeCustomDecks(base, local, remote) {
  const seen = new Map();
  for (const list of [arr(base), arr(remote), arr(local)]) {
    for (const d of list) {
      if (!d) continue;
      const k = d.id || ('name:' + d.name);
      if (!seen.has(k)) seen.set(k, d);
      else if (list === arr(local)) seen.set(k, d);
    }
  }
  return [...seen.values()].map(clone);
}

function mergeCoach(base, local, remote) {
  const all = unionList(base, local, remote, (m) => [m && m.role, whenOf(m), m && m.text].join('|'));
  return all.sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
}

function mergeTests(base, local, remote) {
  return mergeMap(base, local, remote, (bv, lv, rv) => {
    const union = unionList(bv, lv, rv, (e) => JSON.stringify(e));
    return union.sort(byDateDesc);
  });
}

function mergeFitTest(base, local, remote) {
  if (!isObj(local) && !isObj(remote)) return pick(base, local, remote);
  const merged = pickFields(base, local, remote);
  const history = unionList(obj(base).history, obj(local).history, obj(remote).history, (e) => JSON.stringify(e)).sort(byDateDesc);
  merged.history = history;
  // The newest entry decides the top-level fit-test result.
  const all = unionList([], local && !Array.isArray(local) ? [local] : [], remote && !Array.isArray(remote) ? [remote] : [], (e) => JSON.stringify(e));
  const newest = all.sort(byDateDesc)[0];
  if (newest) Object.assign(merged, clone(newest));
  return merged;
}

export function mergeProgress(base, local, remote) {
  const b = obj(base), l = obj(local), r = obj(remote);
  const keys = new Set([...Object.keys(b), ...Object.keys(l), ...Object.keys(r)]);
  const out = {};

  const special = new Set([
    'sessions', 'gameStats', 'trophies', 'records', 'lessonsDone', 'articlesRead', 'cards',
    'reviews', 'customDecks', 'coach', 'tests', 'fitTest', 'plan', 'settings', 'focus',
    'setup', 'personalize', 'profile', 'brainProfile',
  ]);

  for (const k of keys) {
    if (special.has(k)) continue;
    out[k] = pick(b[k], l[k], r[k]);
  }

  // Training history: join every record from both sides.
  out.sessions = unionList(b.sessions, l.sessions, r.sessions, sessionKey).sort(byDateDesc);
  out.reviews = unionList(b.reviews, l.reviews, r.reviews, (x) => [x && x.deckId, x && x.cardIndex, x && x.rating, whenOf(x)].join('|')).sort(byDateDesc);
  out.trophies = mergeTrophies(b.trophies, l.trophies, r.trophies);
  out.gameStats = mergeGameStats(b.gameStats, l.gameStats, r.gameStats);
  out.records = mergeCounter(b.records, l.records, r.records);
  out.lessonsDone = mergeStampMaps(b.lessonsDone, l.lessonsDone, r.lessonsDone);
  out.articlesRead = mergeStampMaps(b.articlesRead, l.articlesRead, r.articlesRead);
  out.cards = mergeCards(b.cards, l.cards, r.cards);
  out.customDecks = mergeCustomDecks(b.customDecks, l.customDecks, r.customDecks);
  out.coach = mergeCoach(b.coach, l.coach, r.coach);
  out.tests = mergeTests(b.tests, l.tests, r.tests);

  // Preferences and profile: three-way pick per field.
  out.settings = pickFields(b.settings, l.settings, r.settings);
  out.setup = pickFields(b.setup, l.setup, r.setup);
  out.personalize = pickFields(b.personalize, l.personalize, r.personalize);
  out.profile = pickFields(b.profile, l.profile, r.profile);
  out.focus = pick(b.focus, l.focus, r.focus);
  out.fitTest = mergeFitTest(b.fitTest, l.fitTest, r.fitTest);

  // Brain profile: the newest snapshot wins.
  const bp = [b.brainProfile, l.brainProfile, r.brainProfile].filter(isObj)
    .sort((x, y) => String(y.recordedAt || '').localeCompare(String(x.recordedAt || '')))[0];
  out.brainProfile = bp ? clone(bp) : pick(b.brainProfile, l.brainProfile, r.brainProfile);

  // Daily plan: keep the newer day. For the same day, join the items.
  const pb = obj(b.plan), pl = obj(l.plan), pr = obj(r.plan);
  if (pl.date && pr.date && pl.date !== pr.date) {
    out.plan = String(pl.date) > String(pr.date) ? clone(pl) : clone(pr);
  } else if (pl.date || pr.date) {
    const plan = clone(pl.date === pr.date && pl.date ? pr : (pr.date || pl));
    const items = unionList(pl.date === pr.date ? pl.items : [], pl.date === pr.date ? pr.items : [], [], (it) => (it && it.type === 'learn' ? 'learn:' + it.lessonKey : 'drill:' + (it && it.slug)));
    if (items.length) plan.items = items;
    out.plan = plan;
  } else {
    out.plan = pick(b.plan, l.plan, r.plan);
  }

  // Make sure every key that existed on any side is present.
  for (const k of keys) if (!(k in out)) out[k] = pick(b[k], l[k], r[k]);
  return out;
}

export { pickFields, mergeCounter };
