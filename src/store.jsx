import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, GAME_MAP, SKILLS, SKILL_MAP, COURSES, ALL_LESSONS, ARTICLES, DECKS, ACHIEVEMENTS, CHALLENGES } from './data.js';
import { START_LEVEL, MAX_LEVEL } from './games.jsx';

const KEY_USERS = 'wiastro_users_v1';
const KEY_SESSION = 'wiastro_session_v1';
const KEY_DATA = 'wiastro_data_v1';

function hash(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return 's1_' + h.toString(16);
}

const dayKey = (d) => {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};

/* ================= Time zone =================
   The setup flow saves a time zone label from a fixed list. Daily reset, the daily
   plan, challenge windows, streaks and the training calendar use midnight in that
   zone. With no saved zone, the device clock is used. */
const TZ_IANA = {
  'Pacific — Los Angeles': 'America/Los_Angeles',
  'Mountain — Denver': 'America/Denver',
  'Central — Chicago': 'America/Chicago',
  'Eastern — New York': 'America/New_York',
  'Alaska — Anchorage': 'America/Anchorage',
  'Hawaii — Honolulu': 'Pacific/Honolulu',
  'UK — London': 'Europe/London',
  'Central Europe — Paris': 'Europe/Paris',
  'Eastern Europe — Athens': 'Europe/Athens',
  'India — Kolkata': 'Asia/Kolkata',
  'Singapore': 'Asia/Singapore',
  'Japan — Tokyo': 'Asia/Tokyo',
  'Australia — Sydney': 'Australia/Sydney',
  'New Zealand — Auckland': 'Pacific/Auckland',
  'UTC': 'UTC',
};
export const ianaFor = (label) => TZ_IANA[label] || null;
export function dayKeyInTz(d, tz) {
  const iana = TZ_IANA[tz];
  if (!iana) return dayKey(d);
  try {
    const p = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: iana, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(d)).forEach((x) => { p[x.type] = x.value; });
    return `${p.year}-${p.month}-${p.day}`;
  } catch (e) { return dayKey(d); }
}
const tzOffsetMs = (utcMs, iana) => {
  const p = {};
  new Intl.DateTimeFormat('en-GB', { timeZone: iana, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(utcMs)).forEach((x) => { p[x.type] = x.value; });
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utcMs;
};
// First millisecond of the day that contains d, in the saved zone.
export function startOfDayInTz(d, tz) {
  const iana = TZ_IANA[tz];
  if (!iana) { const x = new Date(d); return new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime(); }
  const target = Date.parse(dayKeyInTz(d, tz) + 'T00:00:00Z');
  let t = target;
  for (let i = 0; i < 2; i++) t = target - tzOffsetMs(t, iana);
  return t;
}
const dayNumOf = (key) => Math.floor(Date.parse(key + 'T00:00:00Z') / 86400000);
const prevDayKey = (key, n) => new Date(Date.parse(key + 'T00:00:00Z') - n * 86400000).toISOString().slice(0, 10);

// The level a game opens at before its own best level is set: the setup choice.
export function startLevelFor(data) {
  const raw = data && data.setup ? Number(data.setup.startLevel) : NaN;
  if (Number.isFinite(raw) && raw >= 1 && raw <= MAX_LEVEL) return Math.round(raw);
  return START_LEVEL;
}

/* ================= Personalisation =================
   The Personalize answers rank drills. The memory, focus, reasoning, flexibility
   and speed chips give weight to skills and to game types. The daily plan and the
   Train recommendations read these weights. */
const PREF_SKILL = {
  'Faces and names': ['long-term-memory'],
  'Word lists and stories': ['long-term-memory', 'verbal-intelligence'],
  'Pictures and pairs': ['long-term-memory'],
  'Sequences and orders': ['working-memory'],
  'Where I left things': ['spatial-reasoning', 'long-term-memory'],
  'Numbers and dates': ['number-skills', 'long-term-memory'],
  'Finding a target in a busy scene': ['attention'],
  'Staying focused on one thing': ['attention'],
  'Doing two things at once': ['attention', 'working-memory'],
  'Quick reactions': ['attention', 'thinking-speed'],
  'Logic puzzles': ['logical-reasoning'],
  'Number puzzles': ['number-skills'],
  'Spotting patterns': ['logical-reasoning', 'spatial-reasoning'],
  'Word analogies and odd one out': ['verbal-intelligence'],
  'Switching between rules': ['mental-flexibility'],
  'Sorting and categorizing': ['mental-flexibility'],
  'Juggling two tasks at once': ['mental-flexibility', 'working-memory'],
  'Puzzles that change halfway through': ['mental-flexibility'],
  'Quick matching': ['thinking-speed'],
  'Timed sums': ['thinking-speed', 'number-skills'],
  'Fast decisions': ['thinking-speed'],
  'Reaction taps': ['thinking-speed', 'attention'],
};
const PREF_ENGINE = {
  'Pictures and pairs': ['memory-match'],
  'Sequences and orders': ['sequence-recall'],
  'Where I left things': ['memory-matrix'],
  'Finding a target in a busy scene': ['target-tracker', 'visual-search'],
  'Staying focused on one thing': ['visual-search', 'go-no-go'],
  'Doing two things at once': ['target-tracker', 'n-back'],
  'Quick reactions': ['go-no-go', 'speed-match'],
  'Logic puzzles': ['sequence-logic'],
  'Number puzzles': ['mental-math'],
  'Spotting patterns': ['sequence-logic', 'spatial-rotation'],
  'Word analogies and odd one out': ['word-analogy'],
  'Switching between rules': ['rule-switch'],
  'Sorting and categorizing': ['rule-switch', 'stroop'],
  'Juggling two tasks at once': ['rule-switch', 'n-back'],
  'Puzzles that change halfway through': ['rule-switch'],
  'Quick matching': ['speed-match'],
  'Timed sums': ['mental-math'],
  'Fast decisions': ['speed-match', 'stroop'],
  'Reaction taps': ['go-no-go'],
};
export function personalizeWeights(personalize) {
  const p = personalize || {};
  const skill = {};
  const engine = {};
  const add = (map, key) => { map[key] = (map[key] || 0) + 1; };
  ['memory', 'focus', 'reasoning', 'flexibility', 'speed'].forEach((field) => {
    (p[field] || []).forEach((chip) => {
      (PREF_SKILL[chip] || []).forEach((s) => add(skill, s));
      (PREF_ENGINE[chip] || []).forEach((e) => add(engine, e));
    });
  });
  return { skill, engine };
}
export function prefScore(game, weights) {
  return (weights.skill[game.skill] || 0) * 2 + (weights.engine[game.engine] || 0);
}
// Normal library sessions use short local field names. Fit-test baseline sessions use
// the live names (completedAt, primaryDomain, trials, rawScore, durationSeconds, medianReactionMs),
// so every reader goes through these helpers.
const sDate = (s) => s.completedAt || s.date;
// Live domain keys that differ from our local skill ids.
const DOMAIN_SKILL = { 'cognitive-flexibility': 'mental-flexibility', 'quantitative-reasoning': 'number-skills', 'processing-speed': 'thinking-speed' };
const sSkill = (s) => DOMAIN_SKILL[s.primaryDomain || s.skill] || s.primaryDomain || s.skill;
const sScore = (s) => (s.rawScore !== undefined ? s.rawScore : s.score);
const sTotal = (s) => (s.trials !== undefined ? s.trials : s.total);
const sMinutes = (s) => (s.minutes !== undefined ? s.minutes : Math.max(1, Math.round((s.durationSeconds || 0) / 60)));
const sRt = (s) => (s.medianReactionMs !== undefined ? s.medianReactionMs : s.medianMs);
const daysAgo = (n) => {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(18, 0, 0, 0);
  return d.toISOString();
};
const pct = (x) => Math.round((x || 0) * 100) + '%';
const uniq = (arr) => arr.filter((v, i) => arr.indexOf(v) === i);
const clampNum = (v, lo, hi, fallback) => {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(hi, Math.max(lo, Math.round(n)));
};

export const DEFAULT_SETTINGS = { dailyGoal: 20, sessionLength: 8 };

const emptyData = () => ({
  sessions: [],
  gameStats: {},
  cards: {},
  lessonsDone: {},
  articlesRead: {},
  reviews: [],
  coach: [],
  records: 0,
  trophies: {},
  customDecks: [],
  settings: { ...DEFAULT_SETTINGS },
  focus: [],
  setup: null,
  personalize: null,
  fitTest: null,
  tests: {},
  profile: null,
  brainProfile: null,
});

function seedData(email) {
  const data = emptyData();
  if (email === 'qa.wiastro.new1@example.com') {
    const seed = [
      { gameSlug: 'target-tracker', score: 12, accuracy: 0.08, minutes: 19, date: daysAgo(14), correct: 1, total: 12, level: 3 },
      { gameSlug: 'target-tracker', score: 62, accuracy: 0.42, minutes: 1, date: daysAgo(12), correct: 5, total: 12, level: 4 },
      { gameSlug: 'target-tracker', score: 26, accuracy: 0.17, minutes: 0, date: daysAgo(12), correct: 2, total: 12, level: 4 },
      { gameSlug: 'mental-math', score: 12, accuracy: 0.08, minutes: 8, date: daysAgo(11), correct: 1, total: 12, level: 3 },
    ];
    data.sessions = seed.map((s, i) => ({ ...s, id: 'seed-' + i, skill: GAME_MAP[s.gameSlug].skill, date: s.date }));
    data.gameStats = {
      'target-tracker': { best: 62, sessions: 3, bestLevel: 4 },
      'mental-math': { best: 12, sessions: 1, bestLevel: 3 },
    };
    data.lessonsDone = {
      'logic-foundations:0': daysAgo(13),
      'logic-foundations:1': daysAgo(12),
    };
    data.reviews = [
      { deckId: '8', cardIndex: 0, rating: 'good', before: 0, after: 1, date: daysAgo(11) },
      { deckId: '8', cardIndex: 1, rating: 'again', before: 0, after: 0, date: daysAgo(13) },
      { deckId: '8', cardIndex: 0, rating: 'again', before: 0, after: 0, date: daysAgo(13) },
    ];
    data.cards = { '8': { 0: { reps: 2, interval: 2, ease: 2.5, due: daysAgo(-1), last: 'good' } } };
  }
  // The player profile exists from the start; the fit test marks it set up.
  data.profile = { createdAt: new Date().toISOString(), setUp: false };
  return data;
}

function loadUsers() {
  try {
    const raw = localStorage.getItem(KEY_USERS);
    if (raw) return JSON.parse(raw);
  } catch (e) { /* ignore */ }
  const now = new Date().toISOString();
  const users = [
    { id: 'u1', name: 'New Player One', email: 'qa.wiastro.new1@example.com', pass: hash('Wq7-Lm3!vZ9x_Rt5bK8n'), role: 'admin', plan: 'premium', created: now },
    { id: 'u2', name: 'New Player Two', email: 'qa.wiastro.new2@example.com', pass: hash('Zt4-Rk9!wQm2_vLb7nHs3'), role: 'user', plan: 'free', created: now },
  ];
  localStorage.setItem(KEY_USERS, JSON.stringify(users));
  return users;
}

function normalizeData(raw) {
  const base = emptyData();
  const d = { ...base, ...raw };
  d.settings = { ...DEFAULT_SETTINGS, ...(raw.settings || {}) };
  return d;
}

function loadData(email) {
  try {
    const raw = localStorage.getItem(KEY_DATA + ':' + email);
    if (raw) return normalizeData(JSON.parse(raw));
  } catch (e) { /* ignore */ }
  const d = seedData(email);
  localStorage.setItem(KEY_DATA + ':' + email, JSON.stringify(d));
  return d;
}

/* ================= Spaced repetition (SM-2 style) =================
   Each card stores its interval in days and an ease factor.
   again  -> same session (due again in 10 minutes), ease drops
   hard   -> interval grows slowly (x1.2)
   good   -> interval multiplied by ease
   easy   -> interval multiplied by ease x1.3, ease rises
   The review log keeps the interval before and after each rating. */
export function scheduleCard(prev, rating, now = new Date()) {
  const p = prev || { reps: 0, interval: 0, ease: 2.5 };
  const ease0 = p.ease || 2.5;
  const hadInterval = (p.reps || 0) > 0 && (p.interval || 0) > 0;
  let interval;
  let ease = ease0;
  if (rating === 'again') {
    interval = 0;
    ease = Math.max(1.3, ease0 - 0.2);
  } else if (rating === 'hard') {
    interval = hadInterval ? Math.max(1, Math.round(p.interval * 1.2)) : 1;
    ease = Math.max(1.3, ease0 - 0.15);
  } else if (rating === 'easy') {
    interval = hadInterval ? Math.max(2, Math.round(p.interval * ease0 * 1.3)) : 3;
    ease = ease0 + 0.15;
  } else {
    interval = hadInterval ? Math.max(1, Math.round(p.interval * ease0)) : 1;
  }
  const due = new Date(now);
  if (interval === 0) due.setMinutes(due.getMinutes() + 10);
  else due.setDate(due.getDate() + interval);
  return {
    reps: (p.reps || 0) + 1,
    interval,
    prevInterval: p.interval || 0,
    ease: Math.round(ease * 100) / 100,
    due: due.toISOString(),
    last: rating,
  };
}

export function intervalLabel(interval) {
  if (interval <= 0) return '10 min';
  return interval + (interval === 1 ? ' day' : ' days');
}

/* ================= Daily plan builder =================
   The daily plan has six items: five drills and one lesson.
   Each item has a written reason and takes a couple of minutes.
   The order comes from the player's numbers: focus skills first,
   then weakest trained skills, then untrained skills. The plan is
   built fresh each day. When all six items are done, the day closes.
   Settings (daily goal 5-180 min, session length 3-45 min) are used
   to pick the session size that the drills link to. */
export function buildPlan(data, summary, skillStats) {
  const settings = data.settings || DEFAULT_SETTINGS;
  const goal = clampNum(settings.dailyGoal, 5, 180, 20);
  const slot = clampNum(settings.sessionLength, 3, 45, 8);
  const now = new Date();
  const tz = data.setup && data.setup.timezone;
  const today = dayKeyInTz(now, tz);
  const dayNum = dayNumOf(today);
  const weights = personalizeWeights(data.personalize);
  const todaySessions = summary.sessionsToday || [];

  // The plan is fixed once it is built for the day, so finishing every item can close the day.
  const finalize = (rawItems) => {
    const items = rawItems.map((it) => ({
      ...it,
      done: it.type === 'learn' ? !!data.lessonsDone[it.lessonKey] : todaySessions.some((s) => s.gameSlug === it.slug),
    }));
    const doneCount = items.filter((i) => i.done).length;
    const minutesDone = items.filter((i) => i.done).reduce((a, i) => a + i.minutes, 0);
    const totalMinutes = items.reduce((a, i) => a + i.minutes, 0);
    return {
      date: today,
      goal,
      slot,
      items,
      totalMinutes,
      doneCount,
      minutesDone,
      minutesLeft: Math.max(0, goal - minutesDone),
      closed: items.length === 6 && doneCount === items.length,
      upNext: items.find((i) => !i.done) || null,
    };
  };
  const storedItems = data.plan && data.plan.date === today && Array.isArray(data.plan.items) ? data.plan.items : null;
  if (storedItems && storedItems.length) return finalize(storedItems);

  // Lowest accuracy first. The Personalize answers break ties and lift untrained skills.
  const trained = [...skillStats].sort((a, b) => (a.accuracy - b.accuracy) || ((weights.skill[b.id] || 0) - (weights.skill[a.id] || 0)));
  const untrained = SKILLS.filter((s) => !trained.some((t) => t.id === s.id))
    .sort((a, b) => ((weights.skill[b.id] || 0) - (weights.skill[a.id] || 0)) || (SKILLS.indexOf(a) - SKILLS.indexOf(b)));
  const shift = dayNum % Math.max(1, untrained.length);
  const untrainedOrdered = [...untrained.slice(shift), ...untrained.slice(0, shift)];
  const baseOrder = [...trained.map((t) => t.id), ...untrainedOrdered.map((s) => s.id)];
  const accOf = (id) => { const t = trained.find((x) => x.id === id); return t ? t.accuracy : 0.5; };
  const focus = (data.focus || []).filter((id) => SKILL_MAP[id])
    .sort((a, b) => (accOf(a) - accOf(b)) || ((weights.skill[b] || 0) - (weights.skill[a] || 0)));
  const skillOrder = uniq([...focus, ...baseOrder]);

  const items = [];
  const usedSlugs = new Set();

  for (let i = 0; i < skillOrder.length && items.length < 5; i++) {
    const skillId = skillOrder[i];
    const skill = SKILL_MAP[skillId];
    const list = GAMES.filter((g) => g.skill === skillId && !usedSlugs.has(g.slug));
    if (!list.length) continue;
    // Drills that fit the Personalize answers come first; the day number rotates the rest.
    const best = Math.max(...list.map((g) => prefScore(g, weights)));
    const top = list.filter((g) => prefScore(g, weights) === best);
    const game = top[(dayNum + i) % top.length];
    const minutes = Math.min(3, Math.max(2, game.minutes || 2));
    const st = trained.find((t) => t.id === skillId);
    const isFocus = focus.includes(skillId);
    let reason;
    if (items.length === 0 && st) {
      reason = `${skill.name} is your lowest skill right now — ${pct(st.accuracy)} over ${st.sessions} session${st.sessions === 1 ? '' : 's'}.`;
    } else if (items.length === 0 && !st) {
      reason = 'You have no sessions yet, so today starts with one short drill to get a first reading.';
    } else if (isFocus) {
      reason = st ? `${skill.name} is one of your focus areas, at ${pct(st.accuracy)}. A short session keeps it moving.` : `${skill.name} is one of your focus areas and has no sessions yet.`;
    } else if (!st) {
      reason = `${skill.name} has no sessions yet. A first reading here shows where it sits.`;
    } else {
      reason = `${skill.name} is at ${pct(st.accuracy)}. A short session keeps this skill moving.`;
    }
    usedSlugs.add(game.slug);
    items.push({
      type: 'drill',
      slug: game.slug,
      label: game.name,
      sub: `${skill.name} · drill · ${minutes} min`,
      minutes,
      reason,
      done: todaySessions.some((s) => s.gameSlug === game.slug),
    });
  }

  // One lesson, picked as the next unread lesson in the first path with work left.
  let lessonItem = null;
  for (const course of COURSES) {
    const idx = course.lessons.findIndex((_, i) => !data.lessonsDone[`${course.id}:${i}`]);
    if (idx !== -1) {
      const lesson = course.lessons[idx];
      const key = `${course.id}:${idx}`;
      lessonItem = {
        type: 'learn',
        courseId: course.id,
        lessonIndex: idx,
        lessonKey: key,
        label: lesson.title,
        sub: `${course.name} · lesson ${idx + 1} · 3 min`,
        minutes: 3,
        reason: `You have not read this lesson yet. It explains the skill behind one of today's drills.`,
        done: !!data.lessonsDone[key],
      };
      break;
    }
  }
  if (lessonItem) items.push(lessonItem);
  return finalize(items);
}

/* ================= Stats, challenges and trophies =================
   All numbers come from saved sessions. Challenge windows are rolling:
   daily = since local midnight, weekly = since local midnight 6 days ago.
   The best score for the challenge game inside the window is compared
   with the target. Trophies are stored once in data.trophies and are
   checked only when a session is saved. */
function challengeState(sessions, tz) {
  const now = new Date();
  const midnight = startOfDayInTz(now, tz);
  const weekStart = startOfDayInTz(now - 6 * 86400000, tz);
  return CHALLENGES.filter((c) => c.active).map((c) => {
    const since = c.cadence === 'weekly' ? weekStart : midnight;
    const rounds = sessions.filter((s) => s.gameSlug === c.slug && new Date(sDate(s)).getTime() >= since);
    const best = rounds.length ? Math.max(...rounds.map((s) => sScore(s))) : 0;
    return { ...c, best, entries: rounds.length, met: rounds.length > 0 && best >= c.target, progress: Math.min(1, best / c.target) };
  });
}

function computeMetrics(data) {
  const sessions = data.sessions || [];
  const bySkill = {};
  for (const s of sessions) {
    const key = sSkill(s);
    const b = (bySkill[key] = bySkill[key] || { sessions: 0, correct: 0, total: 0, minutes: 0, best: 0, scores: [] });
    b.sessions += 1;
    b.correct += s.correct || 0;
    b.total += sTotal(s) || 0;
    b.minutes += sMinutes(s) || 0;
    b.best = Math.max(b.best, sScore(s) || 0);
    b.scores.push(s.accuracy);
  }
  const skillStats = Object.entries(bySkill).map(([id, b]) => ({
    id, name: SKILLS.find((x) => x.id === id)?.name || id,
    sessions: b.sessions,
    accuracy: b.total ? b.correct / b.total : 0,
    recent: b.scores.slice(0, 3).reduce((a, c) => a + c, 0) / Math.min(3, b.scores.length),
    minutes: b.minutes,
    best: b.best,
  })).sort((a, b) => a.accuracy - b.accuracy);

  const tz = data.setup && data.setup.timezone;
  const daySet = new Set(sessions.map((s) => dayKeyInTz(sDate(s), tz)));
  const days = [...daySet].sort();
  let longest = 0, run = 0, prevNum = null;
  for (const d of days) {
    const curNum = dayNumOf(d);
    if (prevNum !== null && curNum - prevNum === 1) run += 1; else run = 1;
    longest = Math.max(longest, run);
    prevNum = curNum;
  }
  let current = 0;
  const todayKey = dayKeyInTz(new Date(), tz);
  let cursor = dayNumOf(todayKey);
  if (!daySet.has(prevDayKey(todayKey, 0))) cursor -= 1;
  while (daySet.has(prevDayKey(todayKey, dayNumOf(todayKey) - cursor))) { current += 1; cursor -= 1; }

  const correctAll = sessions.reduce((a, s) => a + (s.correct || 0), 0);
  const totalAll = sessions.reduce((a, s) => a + (sTotal(s) || 0), 0);
  const minutesAll = sessions.reduce((a, s) => a + (sMinutes(s) || 0), 0);
  const lessonsDone = Object.keys(data.lessonsDone || {}).length;
  const articlesRead = Object.keys(data.articlesRead || {}).length;
  const reviews = (data.reviews || []).length;
  const fastestMedian = Math.min(...sessions.map((s) => (sRt(s) ? sRt(s) : Infinity)), Infinity);
  const today = todayKey;
  const sessionsToday = sessions.filter((s) => dayKeyInTz(sDate(s), tz) === today);
  const weekStart = startOfDayInTz(new Date(Date.now() - 6 * 86400000), tz);
  const sessionsWeek = sessions.filter((s) => new Date(sDate(s)) >= weekStart).length;
  const memoryDue = memoryDueCount(data.cards, data.customDecks || []);
  const accOf = (s) => (sTotal(s) ? s.correct / sTotal(s) : (s.accuracy || 0));
  const timed = sessions.filter((s) => sRt(s) > 0 && accOf(s) >= 0.8);
  const challenges = challengeState(sessions, tz);

  const summary = {
    sessions: sessions.length,
    minutes: minutesAll,
    accuracy: totalAll ? correctAll / totalAll : 0,
    skillsTrained: Object.keys(bySkill).length,
    daysTrained: days.length,
    currentStreak: current,
    longestStreak: longest,
    bestAccuracy: sessions.reduce((a, s) => Math.max(a, s.accuracy), 0),
    fastestMedian,
    reactionMs: fastestMedian,
    quickHands: timed.some((s) => sRt(s) <= 700),
    sharpSession: timed.some((s) => sRt(s) <= 600),
    domainMastery: skillStats.some((st) => st.sessions >= 5 && st.accuracy >= 0.8),
    lessonsDone,
    articlesRead,
    reviews,
    records: data.records || 0,
    sessionsToday,
    sessionsWeek,
    memoryDue,
    sessionDates: daySet,
    challenges,
    podiumPosition: challenges.some((c) => c.met) ? 1 : null,
  };
  // Earned trophies are read from saved data so each one is shown once it is awarded.
  const earned = ACHIEVEMENTS.filter((a) => data.trophies && data.trophies[a.id]).map((a) => a.id);
  summary.badges = earned.length;
  summary.earned = earned;
  // Player level from days trained, skills covered and records.
  const points = summary.daysTrained * 10 + summary.skillsTrained * 8 + summary.records * 5;
  const levels = [
    [0, 'Newcomer'], [50, 'Finding a rhythm'], [120, 'Building habits'], [240, 'Steady trainer'], [400, 'Mindsmith'], [700, 'Veteran'], [1100, 'Master trainer'],
  ];
  let li = 0;
  for (let i = 0; i < levels.length; i++) if (points >= levels[i][0]) li = i;
  const nextLevel = levels[li + 1];
  summary.points = points;
  summary.level = li + 1;
  summary.levelName = levels[li][1];
  summary.nextLevelName = nextLevel ? nextLevel[1] : null;
  summary.pointsToNext = nextLevel ? nextLevel[0] - points : 0;
  return { skillStats, summary };
}

// Award new trophies once. Existing entries in data.trophies are never overwritten.
function awardTrophies(data) {
  const { summary } = computeMetrics(data);
  const owned = { ...(data.trophies || {}) };
  let changed = false;
  for (const t of ACHIEVEMENTS) {
    if (!owned[t.id] && t.check(summary)) {
      owned[t.id] = new Date().toISOString();
      changed = true;
    }
  }
  return changed ? { ...data, trophies: owned } : data;
}

const Ctx = createContext(null);

export function AppProvider({ children }) {
  const [users, setUsers] = useState(() => loadUsers());
  const [email, setEmail] = useState(() => localStorage.getItem(KEY_SESSION));
  const [data, setData] = useState(() => (localStorage.getItem(KEY_SESSION) ? loadData(localStorage.getItem(KEY_SESSION)) : emptyData()));

  const user = useMemo(() => users.find((u) => u.email === email) || null, [users, email]);

  // dataRef keeps the latest saved data so two saves in one action do not drop each other.
  const dataRef = useRef(null);
  if (dataRef.current === null) dataRef.current = data;
  const setLoadedData = (d) => { dataRef.current = d; setData(d); };
  const saveData = (nextOrFn) => {
    const prev = dataRef.current;
    const next = typeof nextOrFn === 'function' ? nextOrFn(prev) : nextOrFn;
    dataRef.current = next;
    setData(next);
    if (email) localStorage.setItem(KEY_DATA + ':' + email, JSON.stringify(next));
  };

  const login = (mail, pass) => {
    const u = users.find((x) => x.email.toLowerCase() === mail.trim().toLowerCase());
    if (!u) return 'No account found with that email address.';
    if (u.pass !== hash(pass)) return 'That password is not correct. Try again.';
    localStorage.setItem(KEY_SESSION, u.email);
    setEmail(u.email);
    setLoadedData(loadData(u.email));
    return null;
  };

  const register = (name, mail, pass) => {
    const clean = mail.trim().toLowerCase();
    if (!name.trim()) return 'Please enter your name.';
    if (!/^\S+@\S+\.\S+$/.test(clean)) return 'Please enter a valid email address.';
    if (pass.length < 8) return 'Use at least 8 characters for your password.';
    if (users.some((x) => x.email === clean)) return 'An account with that email already exists.';
    const u = { id: 'u' + Date.now(), name: name.trim(), email: clean, pass: hash(pass), role: 'user', plan: 'free', created: new Date().toISOString() };
    const next = [...users, u];
    localStorage.setItem(KEY_USERS, JSON.stringify(next));
    setUsers(next);
    localStorage.setItem(KEY_SESSION, clean);
    setEmail(clean);
    setLoadedData(loadData(clean));
    return null;
  };

  const logout = () => {
    localStorage.removeItem(KEY_SESSION);
    setEmail(null);
    setLoadedData(emptyData());
  };

  const recordSession = ({ gameSlug, score, accuracy, minutes, level, correct, total, medianMs, finalLevel }) => {
    const game = GAME_MAP[gameSlug];
    const cur = dataRef.current;
    const prev = cur.gameStats[gameSlug] || { best: 0, sessions: 0, bestLevel: 0 };
    const newBest = score > prev.best;
    const setupStart = startLevelFor(cur);
    saveData((d) => {
      const baseStart = startLevelFor(d);
      const p = d.gameStats[gameSlug] || { best: 0, sessions: 0, bestLevel: 0 };
      const startLevel = p.bestLevel || baseStart;
      const beat = score > p.best && p.sessions > 0;
      const next = {
        ...d,
        sessions: [
          { id: 's' + Date.now(), gameSlug, skill: game.skill, score, accuracy, minutes, level, finalLevel, startLevel, correct, total, medianMs, date: new Date().toISOString() },
          ...d.sessions,
        ],
        gameStats: {
          ...d.gameStats,
          [gameSlug]: {
            best: Math.max(p.best, score),
            sessions: p.sessions + 1,
            bestLevel: Math.min(MAX_LEVEL, Math.max(p.bestLevel || startLevel, level || startLevel)),
            favorite: p.favorite,
          },
        },
        records: (d.records || 0) + (beat ? 1 : 0),
      };
      return awardTrophies(next);
    });
    return { newBest: newBest && prev.sessions > 0, prevBest: prev.best, startLevel: prev.bestLevel || setupStart };
  };

  // Fit-test baseline sessions use the live session fields. They never touch a game's
  // personal best or the records count, because source is fit-test.
  const recordFitSession = (row) => {
    saveData((d) => {
      const next = {
        ...d,
        sessions: [
          { id: 's' + Date.now(), ownerId: user?.id || null, ...row },
          ...d.sessions,
        ],
      };
      return awardTrophies(next);
    });
  };

  const toggleFavorite = (slug) => {
    saveData((d) => {
      const prev = d.gameStats[slug] || { best: 0, sessions: 0, bestLevel: 0 };
      return { ...d, gameStats: { ...d.gameStats, [slug]: { ...prev, favorite: !prev.favorite } } };
    });
  };

  const markLesson = (courseId, index) => {
    const key = `${courseId}:${index}`;
    if ((dataRef.current.lessonsDone || {})[key]) return;
    saveData((d) => ({ ...d, lessonsDone: { ...d.lessonsDone, [key]: new Date().toISOString() } }));
  };

  const markArticle = (slug) => {
    if ((dataRef.current.articlesRead || {})[slug]) return;
    saveData((d) => ({ ...d, articlesRead: { ...d.articlesRead, [slug]: new Date().toISOString() } }));
  };

  const reviewCard = (deckId, cardIndex, rating) => {
    const cur = dataRef.current;
    const prev = ((cur.cards || {})[deckId] || {})[cardIndex];
    const nextCard = scheduleCard(prev, rating);
    saveData((d) => ({
      ...d,
      cards: { ...d.cards, [deckId]: { ...(d.cards[deckId] || {}), [cardIndex]: nextCard } },
      reviews: [
        { deckId, cardIndex, rating, before: nextCard.prevInterval, after: nextCard.interval, date: new Date().toISOString() },
        ...d.reviews,
      ],
    }));
    return nextCard;
  };

  const addDeck = (name, cards) => {
    const clean = (name || '').trim();
    if (!clean) return null;
    const deck = {
      id: 'c' + Date.now(),
      name: clean,
      desc: 'Your own deck. Cards return on a widening schedule once you rate them.',
      custom: true,
      cards: cards.filter((c) => c[0].trim() && c[1].trim()),
    };
    saveData((d) => ({ ...d, customDecks: [...(d.customDecks || []), deck] }));
    return deck;
  };

  const updateSettings = (patch) => {
    saveData((d) => {
      const cur = { ...DEFAULT_SETTINGS, ...(d.settings || {}) };
      return {
        ...d,
        settings: {
          dailyGoal: clampNum(patch.dailyGoal !== undefined ? patch.dailyGoal : cur.dailyGoal, 5, 180, cur.dailyGoal),
          sessionLength: clampNum(patch.sessionLength !== undefined ? patch.sessionLength : cur.sessionLength, 3, 45, cur.sessionLength),
        },
      };
    });
  };

  const addCoach = (msg) => saveData((d) => ({ ...d, coach: [...d.coach, msg] }));

  const saveSetup = (patch) => {
    saveData((d) => ({ ...d, setup: { ...(d.setup || {}), ...patch } }));
  };

  const savePersonalize = (patch) => {
    saveData((d) => ({ ...d, personalize: { ...(d.personalize || {}), ...patch } }));
  };

  const setFocus = (ids) => {
    saveData((d) => ({ ...d, focus: (ids || []).filter((id) => SKILL_MAP[id]).slice(0, 4) }));
  };

  const saveFitTest = (result) => {
    saveData((d) => {
      const prev = d.fitTest || {};
      const clean = (x) => { const { history, ...rest } = x; return rest; };
      const hist = Array.isArray(prev.history) ? prev.history : (prev.date ? [clean(prev)] : []);
      const entry = { ...result, date: new Date().toISOString() };
      return { ...d, fitTest: { ...entry, history: [...hist.map(clean), entry] } };
    });
  };

  // Saving the fit-test baseline writes, in order: the brain-profile snapshot,
  // three fit-test runs (one per game, three different areas), the fit-test
  // history entry, and the player profile (created with the 15/15 fallback if
  // it is missing, then marked set up). The page then opens /personalize.
  const saveFitBaseline = ({ fitTest, runs, snapshot }) => {
    const stamp = new Date().toISOString();
    const ownerId = user?.id || null;
    saveData((d) => {
      // 1. Brain-profile snapshot (whole percents).
      const brainProfile = { ownerId, ...snapshot, sessionsCount: 3, recordedAt: stamp };
      // 2. Three fit-test assessment runs, all under assessmentSlug fit-test.
      const t = d.tests || {};
      const prevFit = Array.isArray(t['fit-test']) ? t['fit-test'] : (t['fit-test'] ? [t['fit-test']] : []);
      const tests = { ...t, 'fit-test': [...runs.map((r) => ({ ownerId, ...r })), ...prevFit] };
      const prev = d.fitTest || {};
      const clean = (x) => { const { history, ...rest } = x; return rest; };
      const hist = Array.isArray(prev.history) ? prev.history : (prev.date ? [clean(prev)] : []);
      const entry = { ...fitTest, date: stamp };
      // 3. Profile: create it if it is missing, then mark it set up.
      let profile;
      let settings = d.settings;
      if (!d.profile) {
        // Fallback profile: 15 minutes a day and 15 minutes a session. Setup normally sets 20 and 8.
        settings = { dailyGoal: 15, sessionLength: 15 };
        profile = { createdAt: stamp, dailyGoal: 15, sessionLength: 15, setUp: true };
      } else {
        profile = { ...d.profile, setUp: true };
      }
      return {
        ...d,
        brainProfile,
        tests,
        fitTest: { ...entry, history: [...hist.map(clean), entry] },
        settings,
        profile,
      };
    });
  };

  // Each test keeps a list of runs, newest first, so the report can show averages and past runs.
  const saveTest = (name, result) => {
    saveData((d) => {
      const t = d.tests || {};
      const prev = Array.isArray(t[name]) ? t[name] : (t[name] ? [t[name]] : []);
      const entry = { ownerId: user?.id || null, ...result };
      if (!entry.takenAt && !entry.date) entry.date = new Date().toISOString();
      return { ...d, tests: { ...t, [name]: [entry, ...prev] } };
    });
  };

  const setPlan = (plan) => {
    if (!user) return;
    const next = users.map((u) => (u.email === user.email ? { ...u, plan } : u));
    localStorage.setItem(KEY_USERS, JSON.stringify(next));
    setUsers(next);
  };

  const resetPassword = (mail, newPass) => {
    const clean = (mail || '').trim().toLowerCase();
    const u = users.find((x) => x.email.toLowerCase() === clean);
    if (!u) return 'No account found with that email address.';
    if (!newPass || newPass.length < 8) return 'Use at least 8 characters for your password.';
    const next = users.map((x) => (x.email === u.email ? { ...x, pass: hash(newPass) } : x));
    localStorage.setItem(KEY_USERS, JSON.stringify(next));
    setUsers(next);
    return null;
  };

  const allDecks = useMemo(() => [...DECKS, ...(data.customDecks || [])], [data.customDecks]);

  const derived = useMemo(() => {
    const { skillStats, summary } = computeMetrics(data);
    const plan = buildPlan(data, summary, skillStats);
    return { skillStats, summary, plan, allDecks };
  }, [data, allDecks]);

  // Save today's six plan items once, so the plan stays the same for the whole day.
  useEffect(() => {
    if (!email || !user) return;
    const p = derived.plan;
    if (!p || !p.items || !p.items.length) return;
    const saved = dataRef.current.plan;
    if (saved && saved.date === p.date) return;
    saveData((d) => ({ ...d, plan: { date: p.date, items: p.items.map(({ done, ...rest }) => rest) } }));
  }, [derived.plan.date, derived.plan.items.length, email, user]);

  const value = {
    user, users, data, derived,
    isPremium: !!user && (user.role === 'admin' || user.plan === 'premium'),
    login, register, logout, recordSession, recordFitSession, toggleFavorite, markLesson, markArticle, reviewCard, addCoach, addDeck, updateSettings,
    saveSetup, savePersonalize, setFocus, saveFitTest, saveFitBaseline, saveTest, setPlan, resetPassword,
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function memoryDueCount(cards, customDecks) {
  let due = 0;
  let started = 0;
  const now = Date.now();
  for (const deck of [...DECKS, ...(customDecks || [])]) {
    const map = cards[deck.id] || {};
    for (let i = 0; i < deck.cards.length; i++) {
      const c = map[i];
      if (!c) due += 1;
      else {
        started += 1;
        if (new Date(c.due).getTime() <= now) due += 1;
      }
    }
  }
  return { due, started, total: [...DECKS, ...(customDecks || [])].reduce((a, d) => a + d.cards.length, 0), decks: DECKS.length + (customDecks || []).length };
}

export function useApp() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
