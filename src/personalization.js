// Explainable adaptive training engine for WIASTRO Mind Trainer.
//
// This file is pure: it takes the saved progress document and a date, and returns
// plain data. It uses only real saved sessions. Every weight below is a product
// heuristic that decides what to practice next; none of them is a clinical,
// IQ or brain-age score. The full explanation lives in docs/PERSONALIZATION.md.

import { GAMES, GAME_MAP, SKILLS, SKILL_MAP, CHALLENGES } from './data.js';

export const DEFAULT_START_LEVEL = 3;
export const MAX_LEVEL = 10;
export const RECENT_WINDOW = 3;
export const HISTORY_WINDOW = 3;
export const RETEST_INTERVAL_DAYS = 14;
export const FATIGUE_SESSIONS_MODERATE = 4;
export const FATIGUE_SESSIONS_HIGH = 8;
export const FATIGUE_MINUTES_MODERATE = 30;
export const FATIGUE_MINUTES_HIGH = 60;

// Personalize answers are used as small, explainable preference adjustments.
// They never claim a medical or cognitive outcome.
export const WEEKDAY_OPTIONS = [
  { key: 'mon', label: 'Mon' }, { key: 'tue', label: 'Tue' }, { key: 'wed', label: 'Wed' },
  { key: 'thu', label: 'Thu' }, { key: 'fri', label: 'Fri' }, { key: 'sat', label: 'Sat' },
  { key: 'sun', label: 'Sun' },
];
export const WEEKDAY_KEYS = WEEKDAY_OPTIONS.map((d) => d.key);
const PREFERRED_DAYS = {
  '3 days a week': 3, '4 days a week': 4, '5 days a week': 5, '6 days a week': 6, 'Every day': 7,
};
const CHALLENGE_SLUGS = new Set((CHALLENGES || []).filter((c) => c.active).map((c) => c.slug));
const CHALLENGE_SKILLS = new Set((CHALLENGES || []).filter((c) => c.active).map((c) => GAME_MAP[c.slug] && GAME_MAP[c.slug].skill).filter(Boolean));

function defaultWeekdays(daysPerWeek) {
  if (daysPerWeek === 3) return ['mon', 'wed', 'fri'];
  if (daysPerWeek === 4) return ['mon', 'tue', 'thu', 'sat'];
  if (daysPerWeek === 5) return ['mon', 'tue', 'wed', 'thu', 'fri'];
  if (daysPerWeek === 6) return ['mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  return [...WEEKDAY_KEYS];
}

// Turn Personalize answers into plain preference flags used by the plan, the
// adaptive workout engine and reminder scheduling.
export function trainingPreferences(personalize) {
  const p = personalize || {};
  const daysPerWeek = PREFERRED_DAYS[p.days] || null;
  const picked = Array.isArray(p.weekdays) ? p.weekdays.filter((d) => WEEKDAY_KEYS.includes(d)) : [];
  const weekdays = picked.length
    ? WEEKDAY_KEYS.filter((d) => picked.includes(d))
    : defaultWeekdays(daysPerWeek);
  const sleep = String(p.sleep || '');
  const movement = String(p.movement || '');
  const lighter = ['4 hours or less', '5-6 hours'].includes(sleep)
    || ['Once a week or less', 'Rarely or never'].includes(movement);
  const rawMotivation = String(p.motivation || '');
  const motivation = rawMotivation.startsWith('Competition') ? 'competition'
    : rawMotivation.startsWith('Company') ? 'company'
      : rawMotivation.startsWith('Progress') ? 'progress'
        : rawMotivation.startsWith('Encouragement') ? 'encouragement'
          : null;
  return { daysPerWeek, weekdays, sleep, movement, pace: lighter ? 'lighter' : 'standard', motivation };
}

// Small skill-priority bonus from the motivation answer. The existing accuracy,
// trend, goal and exposure terms stay dominant.
export function motivationSkillBonus(prefs, row) {
  if (!prefs || !prefs.motivation || !row) return 0;
  if (prefs.motivation === 'competition') return CHALLENGE_SKILLS.has(row.id) ? 0.12 : 0;
  if (prefs.motivation === 'company') return CHALLENGE_SKILLS.has(row.id) ? 0.08 : 0;
  if (prefs.motivation === 'progress') {
    let bonus = (row.sessions || 0) >= 2 ? 0.12 : 0;
    if ((row.trend || 0) > 0.05) bonus += 0.06;
    return bonus;
  }
  if (prefs.motivation === 'encouragement') {
    if ((row.trend || 0) > 0.03) return 0.12;
    return row.recentAccuracy !== null && row.recentAccuracy >= 0.6 ? 0.04 : 0;
  }
  return 0;
}

// Small exercise-choice bonus from the motivation answer.
export function motivationGameBoost(prefs, game) {
  if (!prefs || !prefs.motivation || !game) return 0;
  if (!CHALLENGE_SLUGS.has(game.slug)) return 0;
  if (prefs.motivation === 'competition') return 1.5;
  if (prefs.motivation === 'company') return 0.8;
  return 0;
}

export function preferenceSummary(prefs) {
  if (!prefs) return '';
  const bits = [];
  if (prefs.daysPerWeek) bits.push(`${prefs.daysPerWeek} training day${prefs.daysPerWeek === 1 ? '' : 's'} a week`);
  if (prefs.pace === 'lighter') bits.push('shorter sessions from your sleep and movement answers');
  if (prefs.motivation === 'competition') bits.push('active challenge drills come first');
  if (prefs.motivation === 'company') bits.push('shared challenge drills come first');
  if (prefs.motivation === 'progress') bits.push('skills with a progress trend come first');
  if (prefs.motivation === 'encouragement') bits.push('skills where you are improving come first');
  return bits.length ? `Personalized: ${bits.join('; ')}.` : '';
}

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
const pct = (x) => Math.round((x || 0) * 100) + '%';

// Live fit-test rows use these domain keys; map them to the local skill ids.
const DOMAIN_SKILL = {
  'cognitive-flexibility': 'mental-flexibility',
  'quantitative-reasoning': 'number-skills',
  'processing-speed': 'thinking-speed',
};
export const skillOfSession = (s) => DOMAIN_SKILL[s.primaryDomain || s.skill] || s.primaryDomain || s.skill;
const totalOf = (s) => (s.trials !== undefined ? s.trials : s.total);
const dateOf = (s) => {
  const raw = s.completedAt || s.date;
  const t = Date.parse(raw || '');
  return Number.isFinite(t) ? t : 0;
};
const minutesOf = (s) => {
  if (Number.isFinite(Number(s.minutes))) return Math.max(0, Number(s.minutes));
  return Math.max(1, Math.round((Number(s.durationSeconds) || 0) / 60));
};
const accuracyOf = (s) => {
  if (s.correct !== undefined && Number(totalOf(s)) > 0) return clamp(Number(s.correct) / Number(totalOf(s)), 0, 1);
  const a = Number(s.accuracy);
  return Number.isFinite(a) ? clamp(a, 0, 1) : 0;
};

export function dateKeyOf(date, timeZone) {
  const d = date instanceof Date ? date : new Date(date);
  if (timeZone) {
    try {
      const parts = {};
      new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(d).forEach((p) => { parts[p.type] = p.value; });
      return `${parts.year}-${parts.month}-${parts.day}`;
    } catch (e) { /* fall back to local time */ }
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function hashString(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

const timeZoneOf = (data) => (data && data.setup && data.setup.timezone) || null;

// The level a game opens at from saved history: its best level, else the setup start level.
export function baseLevel(data, slug) {
  const st = data && data.gameStats ? data.gameStats[slug] : null;
  const best = st && Number(st.bestLevel) > 0 ? Number(st.bestLevel) : 0;
  if (best) return clamp(Math.round(best), 1, MAX_LEVEL);
  const raw = data && data.setup ? Number(data.setup.startLevel) : NaN;
  if (Number.isFinite(raw) && raw >= 1) return clamp(Math.round(raw), 1, MAX_LEVEL);
  return DEFAULT_START_LEVEL;
}

function sessionsOf(data) {
  return Array.isArray(data && data.sessions) ? data.sessions : [];
}

// Plain-English label for the last-fit-test age. No clinical meaning is attached.
export function reassessmentStatus(data, now = new Date()) {
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const fitTest = data && data.fitTest ? data.fitTest : null;
  const hist = fitTest && Array.isArray(fitTest.history) ? fitTest.history : [];
  const dates = hist.map((h) => Date.parse((h && h.date) || '')).filter(Number.isFinite);
  // Older saved records can hold fitTest without a history list. Read its own date too.
  const ownDate = fitTest ? Date.parse(fitTest.date || '') : NaN;
  if (Number.isFinite(ownDate)) dates.push(ownDate);
  const dated = dates.sort((a, b) => a - b);
  const last = dated.length ? dated[dated.length - 1] : 0;
  const daysSince = last ? Math.max(0, Math.floor((nowMs - last) / 86400000)) : null;
  const due = last === 0 || daysSince >= RETEST_INTERVAL_DAYS;
  let note;
  if (!last) note = `You have not taken the baseline check yet. It is three short exercises and takes about ${3 * 3} minutes.`;
  else if (due) note = `Your last baseline check was ${daysSince} day${daysSince === 1 ? '' : 's'} ago. You can retake it to compare with your earlier result.`;
  else note = `Your last baseline check was ${daysSince} day${daysSince === 1 ? '' : 's'} ago. Next suggested retake: ${RETEST_INTERVAL_DAYS - daysSince} day${RETEST_INTERVAL_DAYS - daysSince === 1 ? '' : 's'} from now.`;
  return { hasBaseline: !!last, lastAt: last ? new Date(last).toISOString() : null, daysSince, due, intervalDays: RETEST_INTERVAL_DAYS, note };
}

// Per-skill profile from all saved sessions. Recent = newest 3 sessions; earlier = the next 3.
export function skillProfile(data, now = new Date()) {
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const tz = timeZoneOf(data);
  const bySkill = {};
  for (const sk of SKILLS) {
    bySkill[sk.id] = {
      id: sk.id, name: sk.name, sessions: 0, correct: 0, total: 0, minutes: 0,
      all: [], last: 0, lastKey: null,
    };
  }
  for (const s of sessionsOf(data)) {
    const id = skillOfSession(s);
    const row = bySkill[id];
    if (!row) continue;
    const t = dateOf(s);
    const rec = {
      slug: s.gameSlug || s.slug || null,
      accuracy: accuracyOf(s),
      correct: Number(s.correct) || 0,
      total: Number(totalOf(s)) || 0,
      medianMs: Number(s.medianMs || s.medianReactionMs) || 0,
      level: Number(s.level ?? s.endingDifficulty) || 0,
      minutes: minutesOf(s),
      t,
      tzKey: t ? dateKeyOf(new Date(t), tz) : null,
    };
    row.all.push(rec);
    row.sessions += 1;
    row.correct += rec.correct;
    row.total += rec.total;
    row.minutes += rec.minutes;
    if (t > row.last) row.last = t;
  }
  const out = {};
  for (const sk of SKILLS) {
    const row = bySkill[sk.id];
    row.all.sort((a, b) => b.t - a.t);
    const recent = row.all.slice(0, RECENT_WINDOW);
    const earlier = row.all.slice(RECENT_WINDOW, RECENT_WINDOW + HISTORY_WINDOW);
    const accOf = (list) => (list.length ? list.reduce((a, x) => a + x.accuracy, 0) / list.length : null);
    const speedOf = (list) => {
      const timed = list.filter((x) => x.medianMs > 0);
      return timed.length ? Math.round(timed.reduce((a, x) => a + x.medianMs, 0) / timed.length) : null;
    };
    const recentAccuracy = accOf(recent);
    const earlierAccuracy = accOf(earlier);
    const overallAccuracy = row.total > 0 ? row.correct / row.total : (row.sessions ? row.all.reduce((a, x) => a + x.accuracy, 0) / row.sessions : null);
    let status = 'untrained';
    if (row.sessions > 0) {
      const basis = recentAccuracy === null ? overallAccuracy : recentAccuracy;
      if (basis < 0.6) status = 'needs-practice';
      else if (basis < 0.8 || row.sessions < 2) status = 'building';
      else status = 'strong';
    }
    out[sk.id] = {
      id: sk.id,
      name: sk.name,
      sessions: row.sessions,
      accuracy: overallAccuracy,
      recentAccuracy,
      earlierAccuracy,
      trend: recentAccuracy !== null && earlierAccuracy !== null ? recentAccuracy - earlierAccuracy : null,
      medianMs: speedOf(recent),
      previousMedianMs: speedOf(earlier),
      last: row.last,
      lastKey: row.all.length ? row.all[0].tzKey : null,
      daysSince: row.last ? Math.max(0, Math.floor((nowMs - row.last) / 86400000)) : null,
      minutes: row.minutes,
      status,
    };
  }
  return out;
}

// Average response speed across all timed sessions (milliseconds), plus a per-skill comparison.
export function speedProfile(data, now = new Date()) {
  const profiles = skillProfile(data, now);
  const timed = Object.values(profiles).filter((p) => p.medianMs !== null);
  const overallMs = timed.length ? Math.round(timed.reduce((a, p) => a + p.medianMs, 0) / timed.length) : null;
  const bySkill = {};
  for (const p of Object.values(profiles)) {
    if (p.medianMs === null || !overallMs) { bySkill[p.id] = { medianMs: p.medianMs, relative: null, faster: null }; continue; }
    const relative = p.medianMs / overallMs;
    bySkill[p.id] = { medianMs: p.medianMs, relative: Math.round(relative * 100) / 100, faster: relative < 0.9 ? true : relative > 1.1 ? false : null };
  }
  return { overallMs, bySkill };
}

// Training consistency from real active days in the saved time zone.
export function consistencyProfile(data, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const tz = timeZoneOf(data);
  const nowMs = nowDate.getTime();
  const keys7 = new Set();
  const keys14 = new Set();
  const startOfDay = (ms) => {
    const k = dateKeyOf(new Date(ms), tz);
    return Date.parse(k + 'T00:00:00Z');
  };
  const todayStart = startOfDay(nowMs);
  const dayMs = 86400000;
  let sessions7 = 0;
  let minutes7 = 0;
  let sessions14 = 0;
  let minutes14 = 0;
  for (const s of sessionsOf(data)) {
    const t = dateOf(s);
    if (!t || t > nowMs) continue;
    const k = dateKeyOf(new Date(t), tz);
    const start = Date.parse(k + 'T00:00:00Z');
    const off = Math.round((todayStart - start) / dayMs);
    if (off >= 0 && off < 7) { keys7.add(k); sessions7 += 1; minutes7 += minutesOf(s); }
    if (off >= 0 && off < 14) { keys14.add(k); sessions14 += 1; minutes14 += minutesOf(s); }
  }
  // Current run of consecutive days with a session, ending today or yesterday.
  const allDays = new Set();
  for (const s of sessionsOf(data)) {
    const t = dateOf(s);
    if (t && t <= nowMs) allDays.add(dateKeyOf(new Date(t), tz));
  }
  let streak = 0;
  for (let back = 0; back < 400; back++) {
    const k = dateKeyOf(new Date(todayStart - back * dayMs + 12 * 3600000), 'UTC');
    if (allDays.has(k)) streak += 1;
    else if (back > 0) break;
    else continue;
  }
  return {
    activeDaysLast7: keys7.size,
    activeDaysLast14: keys14.size,
    sessionsLast7: sessions7,
    sessionsLast14: sessions14,
    minutesLast7: minutes7,
    minutesLast14: minutes14,
    currentStreak: streak,
    daysCovered14: Math.round((keys14.size / 14) * 100),
  };
}

// Fatigue indicator from measured training load only (sessions and minutes today).
// It is not a medical or physiological measure. It can stop a level increase today.
export function fatigueProfile(data, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const tz = timeZoneOf(data);
  const todayKey = dateKeyOf(nowDate, tz);
  const nowMs = nowDate.getTime();
  let sessionsToday = 0;
  let minutesToday = 0;
  let sessions24h = 0;
  for (const s of sessionsOf(data)) {
    const t = dateOf(s);
    if (!t || t > nowMs) continue;
    if (t >= nowMs - 86400000) sessions24h += 1;
    if (dateKeyOf(new Date(t), tz) === todayKey) {
      sessionsToday += 1;
      minutesToday += minutesOf(s);
    }
  }
  let level = 'fresh';
  if (sessionsToday >= FATIGUE_SESSIONS_HIGH || minutesToday >= FATIGUE_MINUTES_HIGH) level = 'high';
  else if (sessionsToday >= FATIGUE_SESSIONS_MODERATE || minutesToday >= FATIGUE_MINUTES_MODERATE) level = 'moderate';
  const note = level === 'high'
    ? `You have already finished ${sessionsToday} session${sessionsToday === 1 ? '' : 's'} today (${minutesToday} min). New drills will hold their level, not raise it.`
    : level === 'moderate'
      ? `You have finished ${sessionsToday} sessions today (${minutesToday} min). This is a normal training load. A level increase still needs strong recent results.`
      : sessionsToday > 0
        ? `You have finished ${sessionsToday} session${sessionsToday === 1 ? '' : 's'} today (${minutesToday} min). Your training load is light.`
        : 'No sessions yet today. Your training load is fresh.';
  return { level, sessionsToday, minutesToday, sessions24h, note };
}

// Priority of each skill, highest first. Formula (documented in docs/PERSONALIZATION.md):
//   priority = (1 - accuracy) * 2.0        accuracy gap (untrained skills use 0.5)
//            + min(14, daysSince or 10) / 14 * 1.0   time since last practice
//            + clamp(-trend, -0.3, 0.3) * 1.5       falling recent accuracy
//            + (focus ? 0.45 : 0)                    user-selected goal
//            + (sessions === 0 ? 0.20 : sessions < 2 ? 0.10 : 0)   low exposure
export function rankSkillsPersonalized(data, now = new Date()) {
  const profiles = skillProfile(data, now);
  const focus = new Set((data && data.focus) || []);
  const prefs = trainingPreferences(data && data.personalize);
  const rows = SKILLS.map((sk, i) => {
    const p = profiles[sk.id];
    const acc = p.recentAccuracy === null ? (p.accuracy === null ? 0.5 : p.accuracy) : p.recentAccuracy;
    const days = p.daysSince === null ? 10 : Math.min(14, p.daysSince);
    const accGap = (1 - acc) * 2.0;
    const recency = (days / 14) * 1.0;
    const trendScore = p.trend === null ? 0 : clamp(-p.trend, -0.3, 0.3) * 1.5;
    const goal = focus.has(sk.id) ? 0.45 : 0;
    const exposure = p.sessions === 0 ? 0.2 : p.sessions < 2 ? 0.1 : 0;
    const motivation = motivationSkillBonus(prefs, p);
    const priority = accGap + recency + trendScore + goal + exposure + motivation;
    return { ...p, order: i, priority: Math.round(priority * 1000) / 1000, parts: { accGap, recency, trendScore, goal, exposure, motivation } };
  });
  return rows.sort((a, b) => (b.priority - a.priority) || (a.order - b.order));
}

function exposureBySlug(data) {
  const map = {};
  for (const s of sessionsOf(data)) {
    const slug = s.gameSlug || s.slug;
    if (!slug) continue;
    if (!map[slug]) map[slug] = { count: 0, last: 0 };
    map[slug].count += 1;
    const t = dateOf(s);
    if (t > map[slug].last) map[slug].last = t;
  }
  return map;
}

// Pick one exercise for a skill. Rules:
// - Never reuse an exercise already in this workout or excluded list.
// - Strongly avoid an exercise already played today; next avoid last 2 days.
// - Prefer exercises with fewer lifetime exposures and a different engine from earlier steps.
// - A daily hash breaks ties so the set changes each day but stays stable within the day.
export function chooseExerciseForSkill(skillId, data, ctx) {
  const { usedSlugs, usedEngines, todayKey, dateKey, nowMs, lastBySlug, exposure, tz, triedSlugs } = ctx;
  let candidates = GAMES.filter((g) => g.skill === skillId && !usedSlugs.has(g.slug) && !(triedSlugs && triedSlugs.has(g.slug)));
  if (!candidates.length) candidates = GAMES.filter((g) => g.skill === skillId && !usedSlugs.has(g.slug));
  if (!candidates.length) return null;
  const prefs = trainingPreferences(data && data.personalize);
  const scored = candidates.map((g) => {
    const ex = exposure[g.slug] || { count: 0 };
    const last = Math.max(lastBySlug[g.slug] || 0, ex.last || 0);
    const playedToday = !!(last && dateKeyOf(new Date(last), tz) === todayKey);
    const daysSince = last ? Math.max(0, (nowMs - last) / 86400000) : 45;
    const notes = [];
    let score = 0;
    if (playedToday) { score -= 6; notes.push('already played today'); }
    else if (last && daysSince < 2) { score -= 1.2; notes.push('played in the last two days'); }
    else score += Math.min(30, daysSince) * 0.05;
    score -= Math.min(10, ex.count) * 0.08;
    if (usedEngines.has(g.engine)) { score -= 2.5; notes.push('same game type as an earlier step'); }
    const motivation = motivationGameBoost(prefs, g);
    if (motivation) { score += motivation; notes.push('boosted by your motivation answer'); }
    score += hashString(`${dateKey}|${g.slug}`) * 0.9;
    return { g, score, playedToday, notes };
  });
  scored.sort((a, b) => (b.score - a.score) || a.g.name.localeCompare(b.g.name));
  return scored[0];
}

// Difficulty recommendation for one exercise from its last few saved sessions.
// - Step up one level when the last 3 sessions are all at 75% or better accuracy and the
//   average of those 3 is 80% or better, and today's training load is not high.
// - Step down one level when the last 2 sessions are both under 50%, or the last 3
//   average under 50%.
// - Otherwise hold the saved level.
export function recommendDifficulty(data, slug, now = new Date()) {
  const nowMs = (now instanceof Date ? now : new Date(now)).getTime();
  const base = baseLevel(data, slug);
  const rows = sessionsOf(data)
    .filter((s) => (s.gameSlug || s.slug) === slug && !(s.source === 'fit-test'))
    .map((s) => ({ t: dateOf(s), accuracy: accuracyOf(s) }))
    .sort((a, b) => b.t - a.t)
    .slice(0, 5);
  const recent = rows.slice(0, RECENT_WINDOW);
  const last2 = rows.slice(0, 2);
  const fatigue = fatigueProfile(data, now);
  let level = base;
  let action = 'hold';
  let reason;
  const avg = (list) => list.reduce((a, x) => a + x.accuracy, 0) / list.length;
  const struggling = (last2.length >= 2 && last2.every((x) => x.accuracy < 0.5)) || (recent.length >= 3 && avg(recent) < 0.5);
  const ready = recent.length >= 3 && recent.every((x) => x.accuracy >= 0.75) && avg(recent) >= 0.8;
  if (struggling && base > 1) {
    level = base - 1;
    action = 'step_down';
    reason = `You scored under half in your last ${recent.length >= 3 && avg(recent) < 0.5 ? 3 : 2} sessions here. This drill opens at level ${level} to rebuild accuracy.`;
  } else if (ready) {
    if (fatigue.level === 'high') {
      // High load blocks an increase at every level, including level 10.
      level = base;
      action = 'hold';
      reason = base >= MAX_LEVEL
        ? `Your last 3 sessions here were strong (${pct(avg(recent))}) and you are already at the top level (${MAX_LEVEL}). The level stays at ${base} today because your training load is already high.`
        : `Your last 3 sessions here were strong (${pct(avg(recent))}). The level stays at ${base} today because your training load is already high.`;
    } else if (base < MAX_LEVEL) {
      level = base + 1;
      action = 'step_up';
      reason = `You scored ${pct(avg(recent))} or better in your last 3 sessions here. This drill opens one level higher, at level ${level}.`;
    } else {
      level = base;
      action = 'hold';
      reason = `You scored ${pct(avg(recent))} or better in your last 3 sessions here, and you are already at the top level (${MAX_LEVEL}). The level stays at ${base}.`;
    }
  } else if (!rows.length) {
    reason = `First session here, so it opens at level ${base}.`;
  } else {
    reason = `Recent accuracy here is ${pct(avg(recent))} over ${recent.length} session${recent.length === 1 ? '' : 's'}. The level stays at ${base}.`;
  }
  return { level: clamp(level, 1, MAX_LEVEL), baseLevel: base, action, reason, fatigue: fatigue.level };
}

// Why this skill is in the plan. Built only from the player's own numbers.
function skillReason(row) {
  if (!row.sessions) return `${row.name} has no sessions yet. A first short drill gives you a real starting point.`;
  const acc = pct(row.recentAccuracy === null ? row.accuracy : row.recentAccuracy);
  const n = row.sessions;
  const head = `${row.name} is at ${acc} in your recent sessions (${n} total).`;
  if (row.trend !== null && row.trend <= -0.1) {
    const drop = Math.round(-row.trend * 100);
    return `${head} That is ${drop} points below your earlier sessions, so it moves up the list.`;
  }
  if (row.daysSince !== null && row.daysSince >= 4) {
    return `${head} You have not trained it for ${row.daysSince} days.`;
  }
  if (row.status === 'needs-practice') return `${head} It is below 60% right now, so it needs practice.`;
  if (row.status === 'strong') return `${head} This is one of your stronger skills. A short session keeps it fresh without crowding out weaker ones.`;
  return `${head} A short session keeps it moving.`;
}

// Full recommended exercise list with reasons. Used by the daily workout builder.
export function recommendExercises(data, { count = 4, now = new Date(), excludeSlugs = [], sessionLength = null } = {}) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const tz = timeZoneOf(data);
  const dateKey = dateKeyOf(nowDate, tz);
  const target = clamp(Number(count) || 4, 1, 12);
  const ranked = rankSkillsPersonalized(data, nowDate);
  const fatigue = fatigueProfile(data, nowDate);
  const consistency = consistencyProfile(data, nowDate);
  const exposure = exposureBySlug(data);
  const lastBySlug = {};
  for (const [slug, ex] of Object.entries(exposure)) lastBySlug[slug] = ex.last;
  const usedSlugs = new Set();
  const usedEngines = new Set();
  const triedSlugs = new Set(excludeSlugs || []);
  const ctx = { usedSlugs, usedEngines, todayKey: dateKey, dateKey, nowMs, lastBySlug, exposure, tz, triedSlugs };
  const steps = [];
  const skipped = [];
  for (const row of ranked) {
    if (steps.length >= target) break;
    const pick = chooseExerciseForSkill(row.id, data, ctx);
    if (!pick) { skipped.push(row.id); continue; }
    const g = pick.g;
    const diff = recommendDifficulty(data, g.slug, nowDate);
    const reason = `${skillReason(row)} ${diff.reason}`;
    steps.push({
      slug: g.slug,
      name: g.name,
      skill: g.skill,
      skillName: SKILL_MAP[g.skill] ? SKILL_MAP[g.skill].name : g.skill,
      engine: g.engine,
      minutes: g.minutes || 2,
      level: diff.level,
      reason,
      why: {
        skillStatus: row.status,
        recentAccuracy: row.recentAccuracy,
        trend: row.trend,
        daysSince: row.daysSince,
        priority: row.priority,
        difficultyAction: diff.action,
        avoidedToday: pick.playedToday,
      },
    });
    usedSlugs.add(g.slug);
    usedEngines.add(g.engine);
  }
  const prefs = trainingPreferences(data && data.personalize);
  return {
    date: dateKey,
    steps,
    fatigue,
    consistency,
    skippedSkills: skipped,
    goalSkills: (data && data.focus) || [],
    preferences: prefs,
    preferenceNote: preferenceSummary(prefs),
    summary: fatigue.level === 'high'
      ? 'Your training load is high today, so levels hold steady. Skills you have not practiced recently come first.'
      : 'Your set puts weak, falling and neglected skills first, adds your chosen goals, and spreads the work across different game types.',
  };
}

// Short list of next sessions to suggest after a workout or on analytics.
export function nextSessionSuggestions(data, now = new Date(), limit = 3) {
  const rec = recommendExercises(data, { count: limit, now });
  return rec.steps.map((s) => ({
    slug: s.slug,
    name: s.name,
    skill: s.skill,
    skillName: s.skillName,
    level: s.level,
    reason: s.reason,
  }));
}
