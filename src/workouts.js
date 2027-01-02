// Pure workout builders for WIASTRO Mind Trainer.
// No React here: every function takes plain data and returns plain data, so the
// same code runs in the app and in unit tests.
//
// A workout is an ordered list of real exercises (game slugs) that runs through
// the existing engines one after another. Each finished step is saved as a
// normal session, so game stats, skills, trophies and cloud sync all update.

import { GAMES, GAME_MAP, SKILLS, SKILL_MAP } from './data.js';
import { getDifficulty } from './programs.js';
import { recommendExercises, trainingPreferences } from './personalization.js';

export const DEFAULT_START_LEVEL = 3;
export const MAX_LEVEL = 10;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

// Live skill ids that differ from the local ones in saved sessions.
const DOMAIN_SKILL = {
  'cognitive-flexibility': 'mental-flexibility',
  'quantitative-reasoning': 'number-skills',
  'processing-speed': 'thinking-speed',
};
const skillOf = (s) => DOMAIN_SKILL[s.primaryDomain || s.skill] || s.primaryDomain || s.skill;
const sessionTotal = (s) => (s.trials !== undefined ? s.trials : s.total);
const sessionDate = (s) => s.completedAt || s.date;

export function dateKeyOf(date, timeZone) {
  const d = date instanceof Date ? date : new Date(date);
  if (timeZone) {
    try {
      const parts = {};
      new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).forEach((p) => { parts[p.type] = p.value; });
      return `${parts.year}-${parts.month}-${parts.day}`;
    } catch (e) { /* fall through to local time */ }
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function currentDateKey(now = new Date(), timeZone = null) {
  return dateKeyOf(now, timeZone);
}

const timeZoneOf = (data) => (data && data.setup && data.setup.timezone) || null;

// A small deterministic number from a string, used for daily variation.
function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const dayNumber = (dateKey) => Math.floor(Date.parse(dateKey + 'T00:00:00Z') / 86400000);

// The level a game opens at: the game's own best level, else the setup start level.
export function gameLevel(data, slug) {
  const st = data && data.gameStats ? data.gameStats[slug] : null;
  const best = st && Number(st.bestLevel) > 0 ? Number(st.bestLevel) : 0;
  if (best) return clamp(Math.round(best), 1, MAX_LEVEL);
  const raw = data && data.setup ? Number(data.setup.startLevel) : NaN;
  if (Number.isFinite(raw) && raw >= 1) return clamp(Math.round(raw), 1, MAX_LEVEL);
  return DEFAULT_START_LEVEL;
}

// How many exercises fit in a session length (minutes, 3 to 45).
export function targetStepsForLength(sessionLength) {
  const len = clamp(Number(sessionLength) || 8, 3, 45);
  if (len <= 4) return 3;
  if (len <= 9) return 4;
  if (len <= 14) return 5;
  return 6;
}

export function sessionLengthOf(data) {
  const raw = data && data.settings ? Number(data.settings.sessionLength) : NaN;
  return Number.isFinite(raw) ? clamp(Math.round(raw), 3, 45) : 8;
}

export function dailyGoalOf(data) {
  const raw = data && data.settings ? Number(data.settings.dailyGoal) : NaN;
  return Number.isFinite(raw) ? clamp(Math.round(raw), 5, 180) : 20;
}

// Accuracy, session count and last trained time for each brain skill.
export function skillPerformance(data, now = new Date()) {
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const map = {};
  for (const sk of SKILLS) map[sk.id] = { id: sk.id, name: sk.name, sessions: 0, correct: 0, total: 0, last: 0 };
  for (const s of (data && data.sessions) || []) {
    const id = skillOf(s);
    if (!map[id]) continue;
    const row = map[id];
    row.sessions += 1;
    row.correct += Number(s.correct) || 0;
    row.total += Number(sessionTotal(s)) || 0;
    const t = Date.parse(sessionDate(s) || '') || 0;
    if (t > row.last) row.last = t;
  }
  return Object.values(map).map((row) => ({
    ...row,
    accuracy: row.sessions ? (row.total ? row.correct / row.total : 0) : null,
    daysSince: row.last ? Math.max(0, Math.floor((nowMs - row.last) / 86400000)) : null,
  }));
}

// Last played time for each game slug.
function lastPlayedBySlug(data) {
  const map = {};
  for (const s of (data && data.sessions) || []) {
    if (!s.gameSlug) continue;
    const t = Date.parse(sessionDate(s) || '') || 0;
    if (!map[s.gameSlug] || t > map[s.gameSlug]) map[s.gameSlug] = t;
  }
  return map;
}

const pct = (x) => Math.round((x || 0) * 100) + '%';

// Order the 12 skills from most to least in need of training.
// Weak accuracy first, then skills not trained for a while, focus areas, and untrained skills.
export function rankSkills(data, now = new Date()) {
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const focus = new Set((data && data.focus) || []);
  const rows = skillPerformance(data, now).map((st) => {
    const acc = st.accuracy === null ? 0.5 : st.accuracy;
    const daysScore = st.last ? Math.min(30, Math.max(0, (nowMs - st.last) / 86400000)) / 30 : 0.6;
    const score = (1 - acc) * 2 + daysScore * 1.2 + (focus.has(st.id) ? 0.35 : 0) + (st.sessions === 0 ? 0.15 : 0);
    return { ...st, priority: score };
  });
  const order = Object.fromEntries(SKILLS.map((s, i) => [s.id, i]));
  return rows.sort((a, b) => (b.priority - a.priority) || (order[a.id] - order[b.id]));
}

function reasonForSkill(skillRow) {
  if (!skillRow.sessions) {
    return `${skillRow.name} has no sessions yet. A first short drill gives you a real starting point.`;
  }
  const acc = pct(skillRow.accuracy);
  if (skillRow.daysSince !== null && skillRow.daysSince >= 4) {
    return `${skillRow.name} is at ${acc} over ${skillRow.sessions} session${skillRow.sessions === 1 ? '' : 's'}, and you have not trained it for ${skillRow.daysSince} days.`;
  }
  return `${skillRow.name} is at ${acc} over ${skillRow.sessions} session${skillRow.sessions === 1 ? '' : 's'}. A short session keeps it moving.`;
}

// Pick one game for a skill. Games trained long ago come first, games played today
// are avoided, and a daily hash rotates the rest so tomorrow's set differs.
function pickGameForSkill(skillId, data, options) {
  const { usedEngines, usedSlugs, todayKey, dateKey, nowMs, lastBySlug, tz } = options;
  const candidates = GAMES.filter((g) => g.skill === skillId && !usedSlugs.has(g.slug));
  if (!candidates.length) return null;
  const scored = candidates.map((g) => {
    const last = lastBySlug[g.slug] || 0;
    const playedToday = last && dateKeyOf(new Date(last), tz) === todayKey;
    const daysSince = last ? Math.max(0, (nowMs - last) / 86400000) : 45;
    let score = Math.min(30, daysSince) * 0.1;
    if (playedToday) score -= 5;
    if (usedEngines.has(g.engine)) score -= 2.2;
    score += hashString(`${dateKey}|${g.slug}`) * 0.9;
    return { g, score };
  });
  scored.sort((a, b) => (b.score - a.score) || a.g.name.localeCompare(b.g.name));
  return scored[0].g;
}

// Base step shared by every workout type.
export function makeStep(slug, data, { level, reason } = {}) {
  const game = GAME_MAP[slug];
  if (!game) return null;
  return {
    slug: game.slug,
    name: game.name,
    skill: game.skill,
    skillName: SKILL_MAP[game.skill] ? SKILL_MAP[game.skill].name : game.skill,
    engine: game.engine,
    minutes: game.minutes || 2,
    level: level !== undefined ? clamp(Math.round(level), 1, MAX_LEVEL) : gameLevel(data, game.slug),
    reason: reason || '',
  };
}

const totalsOf = (steps) => ({
  totalMinutes: steps.reduce((a, s) => a + (Number(s.minutes) || 2), 0),
  totalSteps: steps.length,
});

// Today's balanced workout: one exercise for each of the neediest skills, with
// a different engine where possible. Stable for the whole day, different tomorrow.
export function buildDailyWorkout(data, now = new Date()) {
  const tz = timeZoneOf(data);
  const dateKey = currentDateKey(now, tz);
  const prefs = trainingPreferences(data && data.personalize);
  // Low sleep/movement answers shorten the session slightly. A plan for three or
  // fewer training days a week adds two minutes so each day carries a little more.
  let effectiveLength = sessionLengthOf(data);
  if (prefs.pace === 'lighter') effectiveLength = Math.max(3, effectiveLength - 2);
  if (prefs.daysPerWeek && prefs.daysPerWeek <= 3) effectiveLength = Math.min(45, effectiveLength + 2);
  const target = targetStepsForLength(effectiveLength);
  // Phase 4: the adaptive engine picks the skills, exercises, levels and reasons.
  // See src/personalization.js and docs/PERSONALIZATION.md.
  const personal = recommendExercises(data, { count: target, now, sessionLength: effectiveLength });
  const steps = personal.steps.map((s) => ({
    slug: s.slug,
    name: s.name,
    skill: s.skill,
    skillName: s.skillName,
    engine: s.engine,
    minutes: s.minutes,
    level: s.level,
    reason: s.reason,
    why: s.why,
  }));

  return {
    date: dateKey,
    title: "Today's balanced workout",
    source: 'daily',
    targetSteps: target,
    steps,
    ...totalsOf(steps),
    goalMinutes: dailyGoalOf(data),
    personalization: {
      summary: personal.summary,
      fatigue: personal.fatigue,
      consistency: personal.consistency,
      goalSkills: personal.goalSkills,
      preferenceNote: personal.preferenceNote,
    },
  };
}

// The plan workout runs every drill in today's six-item plan (lessons stay in Learn).
export function buildPlanWorkout(data, now = new Date()) {
  const tz = timeZoneOf(data);
  const dateKey = currentDateKey(now, tz);
  const plan = data && data.plan;
  const fallback = () => ({ ...buildDailyWorkout(data, now), source: 'plan', title: "Today's plan workout" });
  if (!plan || plan.date !== dateKey || !Array.isArray(plan.items)) return fallback();
  const steps = [];
  const seen = new Set();
  for (const item of plan.items) {
    if (!item || item.type !== 'drill' || !GAME_MAP[item.slug] || seen.has(item.slug)) continue;
    const step = makeStep(item.slug, data, { reason: item.reason || "This drill is part of today's plan." });
    if (step) { steps.push(step); seen.add(item.slug); }
  }
  if (!steps.length) return fallback();
  return {
    date: dateKey,
    title: "Today's plan workout",
    source: 'plan',
    targetSteps: steps.length,
    steps,
    ...totalsOf(steps),
    goalMinutes: dailyGoalOf(data),
  };
}

// One scheduled program session. The level starts at the difficulty level and
// rises by one every four sessions, so later sessions are a little harder.
export function buildProgramWorkoutSteps(program, sessionIndex, difficultyKey, data) {
  const session = program.sessions && program.sessions[sessionIndex];
  if (!session) return [];
  const diff = getDifficulty(difficultyKey);
  const level = clamp(diff.baseLevel + Math.floor(sessionIndex / 4), 1, MAX_LEVEL);
  const steps = [];
  const seen = new Set();
  for (const item of session.steps || []) {
    const slug = typeof item === 'string' ? item : item.slug;
    if (!slug || seen.has(slug) || !GAME_MAP[slug]) continue;
    const step = makeStep(slug, data, { level, reason: `${diff.label} level, session ${sessionIndex + 1}.` });
    if (step) { steps.push(step); seen.add(slug); }
  }
  return steps;
}

export function buildProgramWorkout(program, sessionIndex, difficultyKey, data, now = new Date()) {
  const diff = getDifficulty(difficultyKey);
  const steps = buildProgramWorkoutSteps(program, sessionIndex, difficultyKey, data);
  const dateKey = currentDateKey(now, timeZoneOf(data));
  return {
    date: dateKey,
    title: `Session ${sessionIndex + 1} · ${program.name}`,
    source: 'program',
    programId: program.id,
    programSession: sessionIndex,
    difficulty: diff.key,
    targetSteps: steps.length,
    steps,
    ...totalsOf(steps),
  };
}

export function buildProgramAssessmentSteps(program, phase, difficultyKey, data) {
  const diff = getDifficulty(difficultyKey);
  const slugs = (phase === 'post' ? program.assessment.post : program.assessment.pre) || [];
  const steps = [];
  for (const slug of slugs) {
    const step = makeStep(slug, data, { level: diff.baseLevel, reason: `${phase === 'post' ? 'Final' : 'Initial'} assessment · fixed level ${diff.baseLevel}.` });
    if (step) steps.push(step);
  }
  return steps;
}

// Build the record that is kept while a workout is in progress.
export function makeActiveWorkout(spec, now = new Date()) {
  const stamp = now.toISOString();
  return {
    id: 'w' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 8),
    kind: spec.kind || 'workout',
    source: spec.source || 'daily',
    title: spec.title || 'Workout',
    programId: spec.programId || null,
    programSession: spec.programSession !== undefined ? spec.programSession : null,
    difficulty: spec.difficulty || null,
    date: spec.date || null,
    startedAt: stamp,
    updatedAt: stamp,
    currentIndex: 0,
    steps: (spec.steps || []).map((s) => ({
      slug: s.slug,
      name: s.name,
      skill: s.skill,
      skillName: s.skillName || (SKILL_MAP[s.skill] ? SKILL_MAP[s.skill].name : s.skill),
      engine: s.engine || (GAME_MAP[s.slug] && GAME_MAP[s.slug].engine) || null,
      minutes: s.minutes || 2,
      level: s.level || DEFAULT_START_LEVEL,
      reason: s.reason || '',
      status: 'pending',
      result: null,
    })),
  };
}

const cleanResult = (r) => ({
  score: Number(r.score) || 0,
  accuracy: Number(r.accuracy) || 0,
  correct: Number(r.correct) || 0,
  total: Number(r.total) || 0,
  level: Number(r.level) || 0,
  finalLevel: Number(r.finalLevel) || Number(r.level) || 0,
  medianMs: Number(r.medianMs) || 0,
  minutes: Number(r.minutes) || 0,
});

// Turn a finished (or ended) workout into a history record.
export function makeHistoryRecord(active, status, now = new Date()) {
  const steps = (active.steps || []).map((s) => ({
    slug: s.slug,
    name: s.name,
    skill: s.skill,
    skillName: s.skillName || (SKILL_MAP[s.skill] ? SKILL_MAP[s.skill].name : s.skill),
    minutes: s.minutes || 2,
    level: s.level,
    status: s.status,
    result: s.status === 'done' && s.result ? cleanResult(s.result) : null,
  }));
  const done = steps.filter((s) => s.result);
  const totalCorrect = done.reduce((a, s) => a + s.result.correct, 0);
  const totalTrials = done.reduce((a, s) => a + s.result.total, 0);
  const totalScore = done.reduce((a, s) => a + s.result.score, 0);
  const minutes = Math.max(1, Math.round(done.reduce((a, s) => a + (s.result.minutes || s.minutes || 0), 0)));
  return {
    id: 'h' + now.getTime().toString(36) + Math.random().toString(36).slice(2, 8),
    kind: active.kind || 'workout',
    source: active.source || 'daily',
    title: active.title || 'Workout',
    programId: active.programId || null,
    programSession: active.programSession !== undefined ? active.programSession : null,
    difficulty: active.difficulty || null,
    date: active.date || currentDateKey(now),
    startedAt: active.startedAt || now.toISOString(),
    completedAt: now.toISOString(),
    status,
    steps,
    doneCount: done.length,
    totalSteps: steps.length,
    totalScore,
    totalCorrect,
    totalTrials,
    accuracy: totalTrials ? totalCorrect / totalTrials : 0,
    minutes,
  };
}

// Sum an assessment's finished steps into one saved result.
export function summarizeAssessment(steps, now = new Date()) {
  const games = (steps || []).filter((s) => s.status === 'done' && s.result).map((s) => ({
    slug: s.slug,
    name: s.name,
    skill: s.skill,
    skillName: s.skillName || (SKILL_MAP[s.skill] ? SKILL_MAP[s.skill].name : s.skill),
    level: s.level,
    score: Number(s.result.score) || 0,
    accuracy: Number(s.result.accuracy) || 0,
    correct: Number(s.result.correct) || 0,
    total: Number(s.result.total) || 0,
    minutes: Number(s.result.minutes) || 0,
  }));
  const correct = games.reduce((a, g) => a + g.correct, 0);
  const total = games.reduce((a, g) => a + g.total, 0);
  return {
    date: now.toISOString(),
    games,
    score: games.reduce((a, g) => a + g.score, 0),
    correct,
    total,
    accuracy: total ? correct / total : 0,
  };
}
