import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { GAMES, GAME_MAP, SKILLS, SKILL_MAP, COURSES, ALL_LESSONS, ARTICLES, DECKS, ACHIEVEMENTS, CHALLENGES } from './data.js';
import { START_LEVEL, MAX_LEVEL } from './gameConstants.js';
import { api, apiFetch, setAuthToken } from './api.js';
import { readLocalProgress, clearLocalProgress } from './migrate.js';
import { mergeProgress, cloneProgress } from './merge.js';
import { buildDailyWorkout, buildPlanWorkout, buildProgramWorkout, buildProgramAssessmentSteps, makeActiveWorkout, makeHistoryRecord, summarizeAssessment, currentDateKey } from './workouts.js';
import { effectiveSessionMinutes, programNeedsPremium } from './entitlements.js';
import { PROGRAM_MAP, getDifficulty, programProgress } from './programs.js';
import { summarizeSkillAssessment } from './skillAssessments.js';
import { recordRecent } from './antiRepetition.js';
import { bindHiddenFlush } from './saveFlush.js';
import { trainingPreferences, motivationSkillBonus, motivationGameBoost, preferenceSummary } from './personalization.js';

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
export function personalizeWeights(personalize, skillStats = []) {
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
  const prefs = trainingPreferences(p);
  const skillMotivation = {};
  for (const st of skillStats || []) skillMotivation[st.id] = motivationSkillBonus(prefs, st);
  return { skill, engine, prefs, skillMotivation };
}
export function prefScore(game, weights) {
  return (weights.skill[game.skill] || 0) * 2
    + (weights.engine[game.engine] || 0)
    + ((weights.skillMotivation && weights.skillMotivation[game.skill]) || 0) * 2
    + (weights.prefs ? motivationGameBoost(weights.prefs, game) : 0);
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
  antiRepetition: {},
  skillAssessments: [],
  tests: {},
  profile: null,
  brainProfile: null,
  workouts: [],
  activeWorkout: null,
  programs: {},
  onboarding: { completed: false, seen: {} },
});


function normalizeData(raw) {
  const base = emptyData();
  const d = { ...base, ...(raw || {}) };
  d.settings = { ...DEFAULT_SETTINGS, ...((raw && raw.settings) || {}) };
  d.workouts = Array.isArray(raw && raw.workouts) ? raw.workouts : [];
  const aw = raw && raw.activeWorkout;
  d.activeWorkout = aw && typeof aw === 'object' && Array.isArray(aw.steps) && aw.steps.length ? aw : null;
  d.programs = raw && raw.programs && typeof raw.programs === 'object' && !Array.isArray(raw.programs) ? raw.programs : {};
  d.skillAssessments = Array.isArray(raw && raw.skillAssessments) ? raw.skillAssessments : [];
  d.antiRepetition = raw && raw.antiRepetition && typeof raw.antiRepetition === 'object' && !Array.isArray(raw.antiRepetition) ? raw.antiRepetition : {};
  const ob = raw && raw.onboarding && typeof raw.onboarding === 'object' && !Array.isArray(raw.onboarding) ? raw.onboarding : {};
  d.onboarding = {
    completed: !!ob.completed,
    seen: ob.seen && typeof ob.seen === 'object' && !Array.isArray(ob.seen) ? ob.seen : {},
  };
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
  const weights = personalizeWeights(data.personalize, skillStats);
  const prefs = weights.prefs;
  const drillTarget = prefs.pace === 'lighter' ? 4 : 5;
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
      closed: items.length > 0 && doneCount === items.length,
      upNext: items.find((i) => !i.done) || null,
      note: preferenceSummary(prefs),
      daysPerWeek: prefs.daysPerWeek,
    };
  };
  const storedItems = data.plan && data.plan.date === today && Array.isArray(data.plan.items) ? data.plan.items : null;
  if (storedItems && storedItems.length) return finalize(storedItems);

  // Lowest accuracy first. The Personalize answers break ties and lift untrained skills.
  const skillWeight = (id) => (weights.skill[id] || 0) + (weights.skillMotivation[id] || 0);
  const trained = [...skillStats].sort((a, b) => (a.accuracy - b.accuracy) || (skillWeight(b.id) - skillWeight(a.id)));
  const untrained = SKILLS.filter((s) => !trained.some((t) => t.id === s.id))
    .sort((a, b) => (skillWeight(b.id) - skillWeight(a.id)) || (SKILLS.indexOf(a) - SKILLS.indexOf(b)));
  const shift = dayNum % Math.max(1, untrained.length);
  const untrainedOrdered = [...untrained.slice(shift), ...untrained.slice(0, shift)];
  const baseOrder = [...trained.map((t) => t.id), ...untrainedOrdered.map((s) => s.id)];
  const accOf = (id) => { const t = trained.find((x) => x.id === id); return t ? t.accuracy : 0.5; };
  const focus = (data.focus || []).filter((id) => SKILL_MAP[id])
    .sort((a, b) => (accOf(a) - accOf(b)) || (skillWeight(b) - skillWeight(a)));
  const skillOrder = uniq([...focus, ...baseOrder]);

  const items = [];
  const usedSlugs = new Set();

  for (let i = 0; i < skillOrder.length && items.length < drillTarget; i++) {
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

// Unique id for a new record, safe when two devices save at the same moment.
const newId = (prefix) => prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/* ================= Accounts and cloud progress =================
   Accounts, sessions and progress live in the WIASTRO API (Cloudflare Worker + D1).
   The browser keeps only a short-lived copy for speed. Every save is sent to the
   server with a version number. If another browser saved first, the server answers
   409 with its copy. This browser then merges both copies (no sessions, runs,
   badges, lessons or reviews are dropped) and saves the merge on the new version. */

const MAX_SAVE_TRIES = 5;

export function AppProvider({ children }) {
  const [status, setStatus] = useState('loading');
  const [user, setUser] = useState(null);
  const [data, setData] = useState(() => emptyData());
  const [emailConfigured, setEmailConfigured] = useState(true);
  const [sync, setSync] = useState({ state: 'idle', error: null, notice: null });
  const dataRef = useRef(null);
  const userRef = useRef(null);
  const versionRef = useRef(0);
  const baseRef = useRef(null);
  const pendingRef = useRef(false);
  const savingRef = useRef(false);
  const timerRef = useRef(null);
  const recentTimerRef = useRef(null);
  const noticeRef = useRef(null);

  if (dataRef.current === null) dataRef.current = data;

  const patchSync = (patch) => setSync((s) => ({ ...s, ...patch }));

  const applyUser = (u) => { userRef.current = u; setUser(u); };

  const resetAll = () => {
    applyUser(null);
    dataRef.current = emptyData();
    setData(dataRef.current);
    versionRef.current = 0;
    baseRef.current = cloneProgress(emptyData());
    pendingRef.current = false;
    savingRef.current = false;
    noticeRef.current = null;
    if (timerRef.current) clearTimeout(timerRef.current);
    if (recentTimerRef.current) clearTimeout(recentTimerRef.current);
    setSync({ state: 'idle', error: null, notice: null });
  };

  // Upload progress saved by the old browser-only copy, once, when the account has no cloud data.
  const loadProgress = async (u) => {
    const res = await api('/api/data');
    if (!res.ok) throw new Error(res.data.error || 'Could not load your progress.');
    let d = res.data.data;
    let v = res.data.version || 0;
    if (!d) {
      const local = readLocalProgress(u.email);
      if (local) {
        const imp = await api('/api/data/import-local', { method: 'POST', body: { data: local } });
        if (imp.ok && imp.data.imported) {
          clearLocalProgress(u.email);
          d = local;
          v = imp.data.version;
          noticeRef.current = 'Your progress from this browser was moved to your account.';
        }
      }
    }
    versionRef.current = v;
    const loaded = normalizeData(d || {});
    dataRef.current = loaded;
    baseRef.current = cloneProgress(loaded);
    setData(loaded);
  };

  const flush = async ({ keepalive = false } = {}) => {
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (recentTimerRef.current) { clearTimeout(recentTimerRef.current); recentTimerRef.current = null; }
    if (!pendingRef.current || !userRef.current) return;
    // One save at a time. A save that is already running will resend when it
    // finishes because pendingRef is still true, so a second request can never
    // race it with the same version number (which caused avoidable 409 replies).
    if (savingRef.current) return;
    pendingRef.current = false;
    savingRef.current = true;
    patchSync({ state: 'saving', error: null });
    try {
      for (let attempt = 0; attempt < MAX_SAVE_TRIES; attempt++) {
        const sent = dataRef.current;
        let res = await api('/api/data', { method: 'PUT', body: { data: sent, version: versionRef.current }, keepalive });
        if (res.status === 409 && res.data && res.data.conflict) {
          // Another browser saved first. Join its copy with this browser's copy so no
          // training record is lost, then save the merge on top of the server version.
          const remote = normalizeData(res.data.data || {});
          const merged = mergeProgress(baseRef.current, dataRef.current, remote);
          versionRef.current = res.data.version;
          baseRef.current = cloneProgress(remote);
          dataRef.current = merged;
          setData(merged);
          noticeRef.current = 'Your progress was open in another browser too. Both copies were combined. No sessions were lost.';
          continue;
        }
        if (res.ok) {
          versionRef.current = res.data.version;
          // Remember what the server now holds, for the next three-way merge.
          baseRef.current = cloneProgress(sent);
          if (pendingRef.current) {
            scheduleSave();
          } else {
            patchSync({ state: 'idle', error: null, notice: noticeRef.current });
          }
          return;
        }
        pendingRef.current = true;
        patchSync({ state: 'error', error: res.data.error || 'Could not save your progress. Check your connection.' });
        return;
      }
      pendingRef.current = true;
      patchSync({ state: 'error', error: 'Could not save your progress after several tries. Your changes are still in this tab. Reload to try again.' });
    } finally {
      savingRef.current = false;
    }
  };

  // Wait for an in-flight save and for any changes queued behind it. Used by
  // logout, account deletion and export so they never run ahead of a save.
  // A failing save is retried a bounded number of times so logout/delete/export
  // cannot hang forever when the server keeps refusing a save.
  const flushFully = async (maxRounds = 3) => {
    for (let round = 0; round < maxRounds; round++) {
      await flush();
      while (savingRef.current) await new Promise((resolve) => setTimeout(resolve, 25));
      if (!pendingRef.current) return true;
      if (round < maxRounds - 1) await new Promise((resolve) => setTimeout(resolve, 200 * (round + 1)));
    }
    return false;
  };

  const scheduleSave = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => { flush(); }, 400);
  };

  const saveData = (nextOrFn) => {
    const prev = dataRef.current;
    const next = typeof nextOrFn === 'function' ? nextOrFn(prev) : nextOrFn;
    dataRef.current = next;
    setData(next);
    if (userRef.current) {
      pendingRef.current = true;
      scheduleSave();
    }
  };

  // Load the signed-in account once on start.
  useEffect(() => {
    let live = true;
    (async () => {
      const res = await api('/api/auth/me');
      if (live && res.ok) {
        if (typeof res.data.emailConfigured === 'boolean') setEmailConfigured(res.data.emailConfigured);
      }
      if (live && res.ok && res.data.user) {
        applyUser(res.data.user);
        try { await loadProgress(res.data.user); } catch (e) { /* shown as empty until the next load */ }
      } else if (live && res.status === 401) {
        setAuthToken(null);
      }
      if (live) setStatus('ready');
    })();
    return () => { live = false; };
  }, []);

  // Send any waiting save when the tab goes to the background or closes.
  // The flush uses keepalive so a save in the 400 ms debounce window, or the
  // 5 s recent-item batch, is not lost on a fast reload or tab close.
  useEffect(() => bindHiddenFlush({
    hasPending: () => pendingRef.current,
    flush: (opts) => { flush(opts); },
  }), []);

  // Retry a failed save as soon as this device regains a connection.
  useEffect(() => {
    const retry = () => { if (pendingRef.current && userRef.current) flush(); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);

  const login = async (mail, pass) => {
    const res = await api('/api/auth/login', { method: 'POST', body: { email: mail, password: pass } });
    if (!res.ok) return res.data.error || 'Could not log in. Try again.';
    if (typeof res.data.emailConfigured === 'boolean') setEmailConfigured(res.data.emailConfigured);
    setAuthToken(res.data.token || null);
    // Hold the app in its loading state until the cloud copy (and any old local
    // progress) is in place. No save can start before that, so an empty tab can
    // never race the one-time local import and overwrite it.
    setStatus('loading');
    applyUser(res.data.user);
    try {
      await loadProgress(res.data.user);
    } catch (e) {
      setStatus('ready');
      return e.message;
    }
    setStatus('ready');
    return null;
  };

  const register = async (name, mail, pass, acceptance = {}) => {
    // Age confirmation and policy acceptance are explicit. The server stores
    // the self-reported confirmation and policy versions with timestamps.
    const body = {
      name, email: mail, password: pass,
      ageConfirmed: !!acceptance.ageConfirmed,
      acceptTerms: !!acceptance.acceptTerms,
      acceptPrivacy: !!acceptance.acceptPrivacy,
    };
    const res = await api('/api/auth/register', { method: 'POST', body });
    if (!res.ok) return res.data.error || 'Could not create the account. Try again.';
    if (typeof res.data.emailConfigured === 'boolean') setEmailConfigured(res.data.emailConfigured);
    setAuthToken(res.data.token || null);
    setStatus('loading');
    applyUser(res.data.user);
    try {
      await loadProgress(res.data.user);
    } catch (e) {
      setStatus('ready');
      return e.message;
    }
    setStatus('ready');
    window.__wiastroDevVerifyLink = res.data.devVerifyLink || null;
    return null;
  };

  // Existing accounts confirm age and the current policies once. Age is self-reported
  // (not independently verified); the server records the method and timestamps.
  const confirmAge = async ({ ageConfirmed, acceptTerms, acceptPrivacy }) => {
    const res = await api('/api/age/confirm', { method: 'POST', body: {
      ageConfirmed: !!ageConfirmed, acceptTerms: !!acceptTerms, acceptPrivacy: !!acceptPrivacy,
    } });
    if (!res.ok) return res.data.error || 'Could not save your confirmation.';
    applyUser(res.data.user);
    return null;
  };

  const logout = async () => {
    await flushFully();
    await api('/api/auth/logout', { method: 'POST', body: {} });
    setAuthToken(null);
    resetAll();
  };

  const verifyEmail = async (token) => {
    const res = await api('/api/auth/verify-email', { method: 'POST', body: { token } });
    if (!res.ok) return res.data.error || 'That link is not valid.';
    if (userRef.current && res.data.user && res.data.user.id === userRef.current.id) applyUser(res.data.user);
    return null;
  };

  const resendVerification = async () => {
    const res = await api('/api/auth/resend-verification', { method: 'POST', body: {} });
    if (!res.ok) return { error: res.data.error || 'Could not send the email.' };
    return { error: null, devVerifyLink: res.data.devVerifyLink || null };
  };

  const requestPasswordReset = async (mail) => {
    const res = await api('/api/auth/forgot-password', { method: 'POST', body: { email: mail } });
    if (!res.ok) return { error: res.data.error || 'Could not send the reset email.' };
    return { error: null, message: res.data.message, devResetLink: res.data.devResetLink || null };
  };

  const resetPassword = async (token, newPass) => {
    const res = await api('/api/auth/reset-password', { method: 'POST', body: { token, password: newPass } });
    if (!res.ok) return res.data.error || 'Could not reset the password.';
    return null;
  };

  const updateName = async (name) => {
    const res = await api('/api/account', { method: 'PATCH', body: { name } });
    if (!res.ok) return res.data.error || 'Could not save your name.';
    applyUser(res.data.user);
    return null;
  };

  const refreshUser = async () => {
    const res = await api('/api/auth/me');
    if (res.ok && res.data.user) {
      applyUser(res.data.user);
      if (typeof res.data.emailConfigured === 'boolean') setEmailConfigured(res.data.emailConfigured);
      return res.data.user;
    }
    return null;
  };

  // Turn optional daily training reminder emails on or off (explicit consent).
  const updateReminders = async (enabled) => {
    const res = await api('/api/account', { method: 'PATCH', body: { reminders: !!enabled } });
    if (!res.ok) return res.data.error || 'Could not save the reminder setting.';
    applyUser(res.data.user);
    return null;
  };

  const changePassword = async (currentPassword, newPassword) => {
    const res = await api('/api/account/password', { method: 'POST', body: { currentPassword, newPassword } });
    if (!res.ok) return res.data.error || 'Could not change the password.';
    return null;
  };

  const deleteAccount = async (password) => {
    await flushFully();
    const res = await api('/api/account', { method: 'DELETE', body: { password } });
    if (!res.ok) return res.data.error || 'Could not delete the account.';
    clearLocalProgress(userRef.current ? userRef.current.email : '');
    setAuthToken(null);
    resetAll();
    return null;
  };

  const exportData = async () => {
    await flushFully();
    let res;
    try {
      res = await apiFetch('/api/account/export');
    } catch (e) {
      return e.message;
    }
    if (!res.ok) return 'Could not export your data. Try again.';
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wiastro-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return null;
  };

  const recordSession = ({ gameSlug, score, accuracy, minutes, level, correct, total, medianMs, finalLevel }) => {
    const game = GAME_MAP[gameSlug];
    const cur = dataRef.current;
    const prev = cur.gameStats[gameSlug] || { best: 0, sessions: 0, bestLevel: 0 };
    const newBest = score > prev.best;
    const setupStart = startLevelFor(cur);
    const sessionId = newId('s');
    saveData((d) => {
      const baseStart = startLevelFor(d);
      const p = d.gameStats[gameSlug] || { best: 0, sessions: 0, bestLevel: 0 };
      const startLevel = p.bestLevel || baseStart;
      const beat = score > p.best && p.sessions > 0;
      const next = {
        ...d,
        sessions: [
          { id: sessionId, gameSlug, skill: game.skill, score, accuracy, minutes, level, finalLevel, startLevel, correct, total, medianMs, date: new Date().toISOString() },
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
    return { newBest: newBest && prev.sessions > 0, prevBest: prev.best, startLevel: prev.bestLevel || setupStart, sessionId };
  };

  // Fit-test baseline sessions use the live session fields. They never touch a game's
  // personal best or the records count, because source is fit-test.
  const recordFitSession = (row) => {
    saveData((d) => {
      const next = {
        ...d,
        sessions: [
          { id: newId('s'), ownerId: userRef.current?.id || null, ...row },
          ...d.sessions,
        ],
      };
      return awardTrophies(next);
    });
  };

  // Saves one completed 12-skill check and adds one source-tagged session row per drill.
  // These rows feed skill trends and personalization but never touch game bests or records.
  const recordSkillAssessment = ({ id, mode, startedAt, completedAt, drills }) => {
    const record = summarizeSkillAssessment({ id, mode, startedAt, completedAt, drills });
    const rows = record.drills.map((d, i) => {
      const end = Date.parse(completedAt);
      const rowStart = new Date(end - (d.seconds || 1) * 1000).toISOString();
      return {
        id: newId('s'),
        ownerId: userRef.current?.id || null,
        gameSlug: d.slug,
        gameName: d.name,
        skill: d.skill,
        family: 'Skill assessment',
        primaryDomain: d.skill,
        startedAt: rowStart,
        completedAt,
        date: completedAt,
        durationSeconds: d.seconds || 1,
        minutes: Math.max(1, Math.round((d.seconds || 60) / 60)),
        level: record.level,
        startingDifficulty: record.level,
        endingDifficulty: d.finalLevel,
        finalLevel: d.finalLevel,
        trials: d.total,
        total: d.total,
        correct: d.correct,
        incorrect: Math.max(0, d.total - d.correct),
        accuracy: d.accuracy,
        score: d.score,
        rawScore: d.score,
        medianMs: d.medianMs,
        personalBest: false,
        completionStatus: 'completed',
        scoreVersion: 'score-v1',
        source: 'skill-assessment',
        assessmentId: record.id,
        assessmentMode: mode,
        drillIndex: i,
      };
    });
    saveData((d) => awardTrophies({
      ...d,
      skillAssessments: [record, ...(d.skillAssessments || []).filter((r) => r.id !== record.id)],
      sessions: [...rows, ...(d.sessions || [])],
    }));
    return record;
  };

  // Remembers which question item was just shown for a bank, so the next
  // question avoids it. Saved with progress and synced to the account.
  const noteRecentItem = (bank, key) => {
    if (!bank || !key) return;
    // Keep the new history in memory right away for the next question, but batch
    // the cloud write. All item keys from one drill go up in a single save
    // instead of one request per answer.
    const d = dataRef.current;
    const prev = (d.antiRepetition && d.antiRepetition[bank]) || [];
    const next = { ...d, antiRepetition: { ...(d.antiRepetition || {}), [bank]: recordRecent(prev, key) } };
    dataRef.current = next;
    setData(next);
    if (userRef.current) {
      pendingRef.current = true;
      // Restart the short debounce for each new item. All item keys from one drill
      // then go to the cloud in a single save, even when the drill lasts over 5 s.
      if (recentTimerRef.current) clearTimeout(recentTimerRef.current);
      recentTimerRef.current = setTimeout(() => { recentTimerRef.current = null; flush(); }, 5000);
    }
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
    saveData((d) => awardTrophies({ ...d, lessonsDone: { ...d.lessonsDone, [key]: new Date().toISOString() } }));
  };

  const markArticle = (slug) => {
    if ((dataRef.current.articlesRead || {})[slug]) return;
    saveData((d) => awardTrophies({ ...d, articlesRead: { ...d.articlesRead, [slug]: new Date().toISOString() } }));
  };

  const reviewCard = (deckId, cardIndex, rating) => {
    const cur = dataRef.current;
    const prev = ((cur.cards || {})[deckId] || {})[cardIndex];
    const nextCard = scheduleCard(prev, rating);
    saveData((d) => awardTrophies({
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
      id: newId('c'),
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

  const saveOnboarding = (patch) => {
    saveData((d) => {
      const cur = d.onboarding && typeof d.onboarding === 'object' ? d.onboarding : { completed: false, seen: {} };
      const p = patch && typeof patch === 'object' ? patch : {};
      return {
        ...d,
        onboarding: {
          ...cur,
          ...p,
          completed: !!(p.completed || cur.completed),
          seen: { ...(cur.seen || {}), ...(p.seen || {}) },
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
    const ownerId = userRef.current?.id || null;
    saveData((d) => {
      const brainProfile = { ownerId, ...snapshot, sessionsCount: 3, recordedAt: stamp };
      const t = d.tests || {};
      const prevFit = Array.isArray(t['fit-test']) ? t['fit-test'] : (t['fit-test'] ? [t['fit-test']] : []);
      const tests = { ...t, 'fit-test': [...runs.map((r) => ({ ownerId, ...r })), ...prevFit] };
      const prev = d.fitTest || {};
      const clean = (x) => { const { history, ...rest } = x; return rest; };
      const hist = Array.isArray(prev.history) ? prev.history : (prev.date ? [clean(prev)] : []);
      const entry = { ...fitTest, date: stamp };
      let profile;
      let settings = d.settings;
      if (!d.profile) {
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
      const entry = { ownerId: userRef.current?.id || null, ...result };
      if (!entry.takenAt && !entry.date) entry.date = new Date().toISOString();
      return { ...d, tests: { ...t, [name]: [entry, ...prev] } };
    });
  };

  /* ================= Workouts and programs =================
     Workouts run through the real engines. Each finished exercise is saved with
     recordSession (for normal workouts) or into the program's own assessment
     record, so stats, trophies and cloud sync stay in step. */

  const programStateOf = (id) => ((dataRef.current.programs || {})[id] || null);

  const startWorkout = (spec) => {
    const d = dataRef.current;
    const active = makeActiveWorkout({
      ...spec,
      date: spec.date || currentDateKey(new Date(), d.setup && d.setup.timezone),
    });
    saveData((cur) => ({ ...cur, activeWorkout: active }));
    return active;
  };

  const startDailyWorkout = () => {
    const cur = dataRef.current;
    const u = userRef.current;
    const premium = !!u && (u.role === 'admin' || u.plan === 'premium');
    // Free accounts get workouts up to 10 minutes. Premium accounts get up to 45.
    const dataForBuild = premium ? cur : { ...cur, settings: { ...(cur.settings || {}), sessionLength: effectiveSessionMinutes(cur.settings && cur.settings.sessionLength, false) } };
    const w = buildDailyWorkout(dataForBuild);
    return startWorkout({ kind: 'workout', source: 'daily', title: w.title, steps: w.steps, date: w.date });
  };

  const startPlanWorkout = () => {
    const w = buildPlanWorkout(dataRef.current);
    return startWorkout({ kind: 'workout', source: 'plan', title: w.title, steps: w.steps, date: w.date });
  };

  // Write the finished workout to history and update any program it belongs to.
  const finishActiveWorkout = (active, status) => {
    const stamp = new Date();
    const stampIso = stamp.toISOString();
    const record = makeHistoryRecord(active, status, stamp);
    const allDone = active.steps.every((s) => s.status === 'done');
    saveData((d) => {
      let programs = d.programs || {};
      if (active.kind === 'workout' && active.programId && allDone && Number.isInteger(active.programSession)) {
        const st = programs[active.programId];
        if (PROGRAM_MAP[active.programId] && st && !(st.completedSessions || []).includes(active.programSession)) {
          programs = {
            ...programs,
            [active.programId]: {
              ...st,
              completedSessions: [...(st.completedSessions || []), active.programSession].sort((a, b) => a - b),
              updatedAt: stampIso,
            },
          };
        }
      }
      if (active.kind === 'assessment' && active.programId && allDone) {
        const program = PROGRAM_MAP[active.programId];
        const st = programs[active.programId];
        if (program && st) {
          const nextState = {
            ...st,
            [active.programSession === 'post' ? 'final' : 'baseline']: summarizeAssessment(active.steps, stamp),
            updatedAt: stampIso,
          };
          const prog = programProgress(program, nextState);
          if (active.programSession === 'post' && prog.completed) nextState.completedAt = stampIso;
          programs = { ...programs, [active.programId]: nextState };
        }
      }
      // Assessments live in the program state, not in the workout history list.
      const history = active.kind === 'assessment' ? (d.workouts || []) : [record, ...(d.workouts || [])].slice(0, 100);
      return { ...d, activeWorkout: null, workouts: history, programs };
    });
    return record;
  };

  // Finish the current exercise. Returns the workout record when this was the last step.
  const completeWorkoutStep = (result) => {
    const active = dataRef.current.activeWorkout;
    if (!active || !Array.isArray(active.steps) || !active.steps.length) return null;
    const idx = active.currentIndex;
    const step = active.steps[idx];
    if (!step || step.status !== 'pending') return null;
    const r = result || {};
    // Normal workout steps count as real game sessions (stats, bests, trophies).
    if (active.kind !== 'assessment' && GAME_MAP[step.slug]) {
      recordSession({ gameSlug: step.slug, ...r });
    }
    const stored = {
      score: Number(r.score) || 0,
      accuracy: Number(r.accuracy) || 0,
      correct: Number(r.correct) || 0,
      total: Number(r.total) || 0,
      level: Number(r.level) || 0,
      finalLevel: Number(r.finalLevel) || Number(r.level) || 0,
      medianMs: Number(r.medianMs) || 0,
      minutes: Number(r.minutes) || step.minutes || 2,
    };
    const steps = active.steps.map((s, i) => (i === idx ? { ...s, status: 'done', result: stored } : s));
    const nextIndex = steps.findIndex((s) => s.status === 'pending');
    const updated = { ...active, steps, currentIndex: nextIndex === -1 ? steps.length : nextIndex, updatedAt: new Date().toISOString() };
    if (nextIndex !== -1) {
      saveData((d) => ({ ...d, activeWorkout: updated }));
      return null;
    }
    return finishActiveWorkout(updated, steps.every((s) => s.status === 'done') ? 'completed' : 'partial');
  };

  // Skip one exercise. Assessments cannot be skipped.
  const skipWorkoutStep = () => {
    const active = dataRef.current.activeWorkout;
    if (!active || !Array.isArray(active.steps) || active.kind === 'assessment') return null;
    const idx = active.currentIndex;
    const step = active.steps[idx];
    if (!step || step.status !== 'pending') return null;
    const steps = active.steps.map((s, i) => (i === idx ? { ...s, status: 'skipped', result: null } : s));
    const nextIndex = steps.findIndex((s) => s.status === 'pending');
    const updated = { ...active, steps, currentIndex: nextIndex === -1 ? steps.length : nextIndex, updatedAt: new Date().toISOString() };
    if (nextIndex !== -1) {
      saveData((d) => ({ ...d, activeWorkout: updated }));
      return null;
    }
    return finishActiveWorkout(updated, steps.every((s) => s.status === 'done') ? 'completed' : 'partial');
  };

  // End the current workout. Work already finished is kept as a partial record.
  const discardWorkout = () => {
    const active = dataRef.current.activeWorkout;
    if (!active) return null;
    const hasWork = (active.steps || []).some((s) => s.status === 'done');
    const record = hasWork && active.kind !== 'assessment' ? makeHistoryRecord(active, 'partial') : null;
    saveData((d) => ({
      ...d,
      activeWorkout: null,
      workouts: record ? [record, ...(d.workouts || [])].slice(0, 100) : (d.workouts || []),
    }));
    return record;
  };

  const repeatWorkout = (record) => {
    if (!record || !Array.isArray(record.steps)) return null;
    const steps = record.steps.filter((s) => GAME_MAP[s.slug]).map((s) => ({
      slug: s.slug,
      name: s.name,
      skill: s.skill,
      skillName: s.skillName,
      engine: GAME_MAP[s.slug].engine,
      minutes: s.minutes,
      level: s.level,
      reason: 'Repeat of an earlier workout.',
    }));
    if (!steps.length) return null;
    return startWorkout({ kind: 'workout', source: 'repeat', title: `Repeat: ${record.title}`, steps });
  };

  /* ---------- Programs ---------- */

  const enrollProgram = (programId, difficulty = 'standard') => {
    if (!PROGRAM_MAP[programId]) return 'That program does not exist.';
    const diff = getDifficulty(difficulty, false);
    if (!diff) return 'Pick Foundation, Standard or Advanced.';
    if (programStateOf(programId)) return null;
    const u = userRef.current;
    const premium = !!u && (u.role === 'admin' || u.plan === 'premium');
    if (programNeedsPremium(programId, premium, false)) return 'That training program is part of Premium. See Premium to unlock all 12 programs.';
    const stamp = new Date().toISOString();
    const state = { programId, difficulty: diff.key, enrolledAt: stamp, updatedAt: stamp, baseline: null, final: null, completedSessions: [], completedAt: null };
    saveData((d) => ({ ...d, programs: { ...(d.programs || {}), [programId]: state } }));
    return null;
  };

  const setProgramDifficulty = (programId, difficulty) => {
    if (!PROGRAM_MAP[programId]) return 'That program does not exist.';
    const diff = getDifficulty(difficulty, false);
    if (!diff) return 'Pick Foundation, Standard or Advanced.';
    const st = programStateOf(programId);
    if (!st) return enrollProgram(programId, diff.key);
    if (st.baseline || st.final || (st.completedSessions || []).length) return 'Reset the program before you change its level.';
    saveData((d) => ({ ...d, programs: { ...(d.programs || {}), [programId]: { ...st, difficulty: diff.key, updatedAt: new Date().toISOString() } } }));
    return null;
  };

  const resetProgram = (programId) => {
    const st = programStateOf(programId);
    if (!st) return null;
    const stamp = new Date().toISOString();
    saveData((d) => {
      const active = d.activeWorkout;
      const clearActive = !!(active && active.programId === programId);
      return {
        ...d,
        activeWorkout: clearActive ? null : active,
        programs: {
          ...(d.programs || {}),
          [programId]: { programId, difficulty: st.difficulty, enrolledAt: st.enrolledAt, baseline: null, final: null, completedSessions: [], completedAt: null, updatedAt: stamp, restartedAt: stamp },
        },
      };
    });
    return null;
  };

  const startProgramAssessment = (programId, phase) => {
    const program = PROGRAM_MAP[programId];
    if (!program) return 'That program does not exist.';
    const st = programStateOf(programId);
    if (!st) return 'Join the program first.';
    if (phase !== 'pre' && phase !== 'post') return 'Unknown assessment.';
    const prog = programProgress(program, st);
    if (phase === 'pre' && st.baseline) return 'The initial assessment is already done. Reset the program to take it again.';
    if (phase === 'post' && st.final) return 'The final assessment is already done.';
    if (phase === 'post' && !prog.finalUnlocked) return `Finish the initial assessment and all ${prog.required} sessions first.`;
    const steps = buildProgramAssessmentSteps(program, phase, st.difficulty, dataRef.current);
    if (!steps.length) return 'This program has no assessment drills.';
    startWorkout({
      kind: 'assessment',
      source: phase === 'post' ? 'program-post' : 'program-pre',
      title: `${phase === 'post' ? 'Final' : 'Initial'} assessment · ${program.name}`,
      programId,
      programSession: phase,
      difficulty: st.difficulty,
      steps,
    });
    return null;
  };

  const startProgramSession = (programId, sessionIndex) => {
    const program = PROGRAM_MAP[programId];
    if (!program) return 'That program does not exist.';
    const st = programStateOf(programId);
    if (!st) return 'Join the program first.';
    const index = Number(sessionIndex);
    if (!Number.isInteger(index) || index < 0 || index >= program.sessions.length) return 'That session does not exist.';
    const prog = programProgress(program, st);
    if (prog.completed) return 'This program is complete. Reset it to train again.';
    if (index >= prog.required) return 'That session is not part of this difficulty level.';
    if (!prog.baselineDone) return 'Take the initial assessment first.';
    if (prog.completedSessions.includes(index)) return 'This session is already complete.';
    if (index !== prog.nextSession) return 'Finish the earlier sessions first.';
    const w = buildProgramWorkout(program, index, st.difficulty, dataRef.current);
    if (!w.steps.length) return 'This session has no exercises.';
    startWorkout({ kind: 'workout', source: 'program', title: w.title, programId, programSession: index, difficulty: w.difficulty, steps: w.steps, date: w.date });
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
    if (status !== 'ready' || !user) return;
    const p = derived.plan;
    if (!p || !p.items || !p.items.length) return;
    const saved = dataRef.current.plan;
    if (saved && saved.date === p.date) return;
    saveData((d) => ({ ...d, plan: { date: p.date, items: p.items.map(({ done, ...rest }) => rest) } }));
  }, [derived.plan.date, derived.plan.items.length, user, status]);

  const value = {
    status, user, data, derived, sync, emailConfigured,
    isPremium: !!user && (user.role === 'admin' || user.plan === 'premium'),
    login, register, confirmAge, logout, verifyEmail, resendVerification, requestPasswordReset, resetPassword,
    updateName, changePassword, deleteAccount, exportData, refreshUser, updateReminders, retrySave: () => flush(),
    recordSession, recordFitSession, recordSkillAssessment, noteRecentItem, toggleFavorite, markLesson, markArticle, reviewCard, addCoach, addDeck, updateSettings, saveOnboarding,
    saveSetup, savePersonalize, setFocus, saveFitTest, saveFitBaseline, saveTest,
    startWorkout, startDailyWorkout, startPlanWorkout, completeWorkoutStep, skipWorkoutStep, discardWorkout, repeatWorkout,
    enrollProgram, setProgramDifficulty, resetProgram, startProgramSession, startProgramAssessment,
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
