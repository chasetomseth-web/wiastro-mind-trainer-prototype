// Real-data analytics helpers for WIASTRO Mind Trainer.
// Every number comes from saved sessions, game stats, tests or program records.
// No history is fabricated, estimated or filled in. Empty data returns empty states.
// Formulas are documented in docs/ANALYTICS.md and SCORING.md.

import { GAME_MAP, SKILL_MAP, SKILLS } from './data.js';
import {
  skillProfile, speedProfile, consistencyProfile, fatigueProfile, reassessmentStatus,
  nextSessionSuggestions, dateKeyOf, skillOfSession,
} from './personalization.js';
import { PROGRAM_MAP } from './programs.js';
import { skillAssessmentStatus, previousAssessmentFor, compareSkillAssessments, startingProfile } from './skillAssessments.js';

const dayMs = 86400000;
const pct = (x) => Math.round((x || 0) * 100);
const tzOf = (data) => (data && data.setup && data.setup.timezone) || null;
const minutesOf = (s) => (Number.isFinite(Number(s.minutes)) ? Math.max(0, Number(s.minutes)) : Math.max(1, Math.round((Number(s.durationSeconds) || 0) / 60)));
const accuracyOf = (s) => {
  if (s.correct !== undefined && Number(s.trials ?? s.total) > 0) return Number(s.correct) / Number(s.trials ?? s.total);
  const a = Number(s.accuracy);
  return Number.isFinite(a) ? a : 0;
};
const timeOf = (s) => {
  const t = Date.parse(s.completedAt || s.date || '');
  return Number.isFinite(t) ? t : 0;
};
const round3 = (x) => Math.round(x * 1000) / 1000;

function mean(list) {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
}
function median(list) {
  const x = list.filter((v) => Number.isFinite(v)).sort((a, b) => a - b);
  if (!x.length) return null;
  const mid = Math.floor(x.length / 2);
  return x.length % 2 ? x[mid] : Math.round((x[mid - 1] + x[mid]) / 2);
}

function weekStartKey(ms, tz) {
  const key = dateKeyOf(new Date(ms), tz);
  const d = new Date(key + 'T00:00:00Z');
  const dow = (d.getUTCDay() + 6) % 7; // Monday = 0
  return new Date(d.getTime() - dow * dayMs).toISOString().slice(0, 10);
}

function bucketRows(rows, keyFn, labelFn) {
  const map = new Map();
  for (const r of rows) {
    const k = keyFn(r);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(r);
  }
  return [...map.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map(([key, list]) => {
    const correct = list.reduce((a, s) => a + (Number(s.correct) || 0), 0);
    const total = list.reduce((a, s) => a + (Number(s.trials ?? s.total) || 0), 0);
    const timed = list.map((s) => Number(s.medianMs || s.medianReactionMs)).filter((v) => v > 0);
    return {
      key,
      label: labelFn ? labelFn(key, list) : key,
      sessions: list.length,
      minutes: list.reduce((a, s) => a + minutesOf(s), 0),
      accuracy: total > 0 ? correct / total : mean(list.map(accuracyOf)) || 0,
      medianMs: median(timed),
      activeDays: new Set(list.map((s) => s.dayKey)).size,
    };
  });
}

// Full analytics report built only from saved records.
export function buildAnalyticsReport(data, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const nowMs = nowDate.getTime();
  const tz = tzOf(data);
  const sessions = (Array.isArray(data && data.sessions) ? data.sessions : [])
    .map((s) => ({ ...s, t: timeOf(s), dayKey: timeOf(s) ? dateKeyOf(new Date(timeOf(s)), tz) : null, minutesN: minutesOf(s), accuracyN: accuracyOf(s) }))
    .filter((s) => s.t && s.t <= nowMs)
    .sort((a, b) => b.t - a.t);
  const hasSessions = sessions.length > 0;
  const profiles = skillProfile(data, nowDate);
  const speeds = speedProfile(data, nowDate);
  const consistency = consistencyProfile(data, nowDate);
  const fatigue = fatigueProfile(data, nowDate);

  // Skill trends: overall, recent (3) and earlier (3) accuracy, speed change, status.
  const skillTrends = SKILLS.map((sk) => {
    const p = profiles[sk.id];
    const sp = speeds.bySkill[sk.id] || {};
    const speedDeltaPct = p.medianMs !== null && p.previousMedianMs !== null && p.previousMedianMs > 0
      ? Math.round(((p.medianMs - p.previousMedianMs) / p.previousMedianMs) * 100)
      : null;
    const sessionsForSkill = sessions.filter((s) => skillOfSession(s) === sk.id);
    const bestScore = sessionsForSkill.reduce((a, s) => Math.max(a, Number(s.rawScore ?? s.score) || 0), 0);
    const maxLevel = sessionsForSkill.reduce((a, s) => Math.max(a, Number(s.level ?? s.endingDifficulty) || 0), 0);
    return {
      id: sk.id,
      name: sk.name,
      sessions: p.sessions,
      accuracy: p.accuracy === null ? null : round3(p.accuracy),
      recentAccuracy: p.recentAccuracy === null ? null : round3(p.recentAccuracy),
      earlierAccuracy: p.earlierAccuracy === null ? null : round3(p.earlierAccuracy),
      trend: p.trend === null ? null : round3(p.trend),
      medianMs: p.medianMs,
      previousMedianMs: p.previousMedianMs,
      speedDeltaPct,
      relativeSpeed: sp.relative ?? null,
      status: p.status,
      daysSince: p.daysSince,
      bestScore: sessionsForSkill.length ? bestScore : null,
      maxLevel: sessionsForSkill.length ? maxLevel : null,
    };
  });
  const trainedSkills = skillTrends.filter((s) => s.sessions > 0);
  const strengths = [...trainedSkills].sort((a, b) => (b.recentAccuracy ?? b.accuracy ?? 0) - (a.recentAccuracy ?? a.accuracy ?? 0)).slice(0, 3);
  const improvementAreas = [...trainedSkills].sort((a, b) => (a.recentAccuracy ?? a.accuracy ?? 0) - (b.recentAccuracy ?? b.accuracy ?? 0)).slice(0, 3);

  // Last 8 calendar weeks (Monday start), including weeks with no sessions.
  const weekKeys = [];
  const thisWeek = weekStartKey(nowMs, tz);
  for (let i = 7; i >= 0; i--) weekKeys.push(new Date(Date.parse(thisWeek + 'T00:00:00Z') - i * 7 * dayMs).toISOString().slice(0, 10));
  const byWeek = bucketRows(sessions, (s) => weekStartKey(s.t, tz), (k) => k);
  const weeklyTrend = weekKeys.map((k) => {
    const found = byWeek.find((w) => w.key === k);
    return { weekStart: k, label: k, sessions: found ? found.sessions : 0, minutes: found ? found.minutes : 0, accuracy: found ? round3(found.accuracy) : null, medianMs: found ? found.medianMs : null, activeDays: found ? found.activeDays : 0 };
  });

  // Last 6 calendar months, including months with no sessions.
  const monthKeyOf = (ms) => dateKeyOf(new Date(ms), tz).slice(0, 7);
  const thisMonth = monthKeyOf(nowMs);
  const monthKeys = [];
  for (let i = 5; i >= 0; i--) {
    const [y, m] = thisMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 - i, 1));
    monthKeys.push(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  }
  const byMonth = bucketRows(sessions, (s) => monthKeyOf(s.t), (k) => k);
  const monthlyTrend = monthKeys.map((k) => {
    const found = byMonth.find((m) => m.key === k);
    return { month: k, label: k, sessions: found ? found.sessions : 0, minutes: found ? found.minutes : 0, accuracy: found ? round3(found.accuracy) : null, medianMs: found ? found.medianMs : null, activeDays: found ? found.activeDays : 0 };
  });

  // Rolling summaries used for weekly and monthly cards.
  const last7 = sessions.filter((s) => s.t >= nowMs - 7 * dayMs);
  const prev7 = sessions.filter((s) => s.t >= nowMs - 14 * dayMs && s.t < nowMs - 7 * dayMs);
  const last30 = sessions.filter((s) => s.t >= nowMs - 30 * dayMs);
  const prev30 = sessions.filter((s) => s.t >= nowMs - 60 * dayMs && s.t < nowMs - 30 * dayMs);
  const summaryBlock = (list, prev) => {
    const correct = list.reduce((a, s) => a + (Number(s.correct) || 0), 0);
    const total = list.reduce((a, s) => a + (Number(s.trials ?? s.total) || 0), 0);
    const pCorrect = prev.reduce((a, s) => a + (Number(s.correct) || 0), 0);
    const pTotal = prev.reduce((a, s) => a + (Number(s.trials ?? s.total) || 0), 0);
    const acc = total > 0 ? correct / total : null;
    const prevAcc = pTotal > 0 ? pCorrect / pTotal : null;
    const timed = list.map((s) => Number(s.medianMs || s.medianReactionMs)).filter((v) => v > 0);
    const prevTimed = prev.map((s) => Number(s.medianMs || s.medianReactionMs)).filter((v) => v > 0);
    const skillCounts = {};
    for (const s of list) { const id = skillOfSession(s); if (SKILL_MAP[id]) skillCounts[id] = (skillCounts[id] || 0) + 1; }
    const topSkill = Object.entries(skillCounts).sort((a, b) => b[1] - a[1])[0];
    return {
      sessions: list.length,
      minutes: list.reduce((a, s) => a + s.minutesN, 0),
      activeDays: new Set(list.map((s) => s.dayKey)).size,
      accuracy: acc === null ? null : round3(acc),
      accuracyDelta: acc !== null && prevAcc !== null ? round3(acc - prevAcc) : null,
      medianMs: median(timed),
      medianMsDelta: median(timed) !== null && median(prevTimed) !== null ? median(timed) - median(prevTimed) : null,
      topSkill: topSkill ? { id: topSkill[0], name: SKILL_MAP[topSkill[0]].name, sessions: topSkill[1] } : null,
    };
  };

  // Personal bests from saved game stats, with real average accuracy computed from sessions.
  const personalBests = Object.entries((data && data.gameStats) || {})
    .filter(([slug, st]) => GAME_MAP[slug] && st && st.sessions > 0)
    .map(([slug, st]) => {
      const rows = sessions.filter((s) => s.gameSlug === slug);
      return {
        slug,
        name: GAME_MAP[slug].name,
        skill: SKILL_MAP[GAME_MAP[slug].skill]?.name || GAME_MAP[slug].skill,
        best: Number(st.best) || 0,
        sessions: Number(st.sessions) || 0,
        bestLevel: Number(st.bestLevel) || 0,
        accuracy: rows.length ? round3(mean(rows.map((s) => s.accuracyN))) : null,
      };
    })
    .sort((a, b) => b.best - a.best);

  // Difficulty progression: mean level of the newest 5 sessions with a level vs the 5 before.
  const levelRows = sessions.filter((s) => Number(s.level ?? s.endingDifficulty) > 0);
  const recentLevels = levelRows.slice(0, 5).map((s) => Number(s.level ?? s.endingDifficulty));
  const previousLevels = levelRows.slice(5, 10).map((s) => Number(s.level ?? s.endingDifficulty));
  const difficulty = {
    enoughData: recentLevels.length >= 3 && previousLevels.length >= 3,
    recentAverage: recentLevels.length ? round3(mean(recentLevels)) : null,
    previousAverage: previousLevels.length ? round3(mean(previousLevels)) : null,
    delta: recentLevels.length >= 3 && previousLevels.length >= 3 ? round3(mean(recentLevels) - mean(previousLevels)) : null,
    highestLevel: levelRows.length ? Math.max(...levelRows.map((s) => Number(s.level ?? s.endingDifficulty))) : null,
    bySkill: trainedSkills.map((s) => ({ id: s.id, name: s.name, maxLevel: s.maxLevel })),
  };

  // Program before-and-after comparisons from saved baseline and final assessments.
  const programComparisons = Object.entries((data && data.programs) || {}).map(([id, st]) => {
    if (!st || !st.baseline || !st.final) return null;
    const pre = Number(st.baseline.accuracy) || 0;
    const post = Number(st.final.accuracy) || 0;
    return {
      id,
      name: PROGRAM_MAP[id]?.name || id,
      difficulty: st.difficulty || 'standard',
      preAccuracy: round3(pre),
      postAccuracy: round3(post),
      deltaPoints: Math.round((post - pre) * 100),
      preScore: Number(st.baseline.score) || 0,
      postScore: Number(st.final.score) || 0,
      completedAt: st.completedAt || st.updatedAt || null,
    };
  }).filter(Boolean);

  // Training calendar: last 84 days (12 weeks) ending today, each day with real counts.
  const todayKey = dateKeyOf(nowDate, tz);
  const todayStart = Date.parse(todayKey + 'T00:00:00Z');
  const dayMap = new Map();
  for (let i = 83; i >= 0; i--) {
    const key = new Date(todayStart - i * dayMs).toISOString().slice(0, 10);
    dayMap.set(key, { key, sessions: 0, minutes: 0, correct: 0, total: 0 });
  }
  for (const s of sessions) {
    const d = dayMap.get(s.dayKey);
    if (!d) continue;
    d.sessions += 1;
    d.minutes += s.minutesN;
    d.correct += Number(s.correct) || 0;
    d.total += Number(s.trials ?? s.total) || 0;
  }
  const calendar = [...dayMap.values()].map((d) => ({ ...d, accuracy: d.total ? round3(d.correct / d.total) : null, level: d.sessions === 0 ? 0 : d.sessions >= 5 ? 3 : d.sessions >= 3 ? 2 : 1 }));

  const saStatus = skillAssessmentStatus(data && data.skillAssessments, nowDate);
  const saLatest = saStatus.latest;
  const saPrevious = saLatest ? previousAssessmentFor((data && data.skillAssessments) || [], saLatest) : null;
  const skillAssessment = {
    status: saStatus,
    latest: saLatest,
    previous: saPrevious,
    comparison: saLatest ? compareSkillAssessments(saLatest, saPrevious) : null,
    profile: saLatest ? startingProfile(saLatest) : null,
  };

  const totalCorrect = sessions.reduce((a, s) => a + (Number(s.correct) || 0), 0);
  const totalTrials = sessions.reduce((a, s) => a + (Number(s.trials ?? s.total) || 0), 0);
  return {
    generatedAt: nowDate.toISOString(),
    empty: !hasSessions,
    totals: {
      sessions: sessions.length,
      minutes: sessions.reduce((a, s) => a + s.minutesN, 0),
      accuracy: totalTrials > 0 ? round3(totalCorrect / totalTrials) : null,
      activeDays: new Set(sessions.map((s) => s.dayKey)).size,
      bestScore: Math.max(
        sessions.reduce((a, s) => Math.max(a, Number(s.rawScore ?? s.score) || 0), 0),
        ...Object.values((data && data.gameStats) || {}).map((st) => Number(st && st.best) || 0),
      ),
      medianMs: median(sessions.map((s) => Number(s.medianMs || s.medianReactionMs)).filter((v) => v > 0)),
    },
    consistency,
    fatigue,
    weeklySummary: summaryBlock(last7, prev7),
    monthlySummary: summaryBlock(last30, prev30),
    weeklyTrend,
    monthlyTrend,
    skillTrends,
    strengths,
    improvementAreas,
    personalBests,
    difficulty,
    programComparisons,
    calendar,
    reassessment: reassessmentStatus(data, nowDate),
    skillAssessment,
    recommendations: nextSessionSuggestions(data, nowDate, 3),
  };
}

// Human sentence for a speed change. Negative delta = faster.
export function speedChangeText(deltaMs) {
  if (deltaMs === null || deltaMs === undefined) return 'needs more timed sessions';
  if (deltaMs === 0) return 'same speed as before';
  const abs = Math.abs(Math.round(deltaMs));
  return deltaMs < 0 ? `${abs} ms faster than before` : `${abs} ms slower than before`;
}

export { pct as toPercent };
