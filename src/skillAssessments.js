// 12-skill in-app performance check for WIASTRO Mind Trainer.
//
// This is a product feature, not a clinical or IQ instrument. Every result comes
// from the user's own answers in the app. Copy in this module and in the UI must
// keep that clear. No result is a diagnosis, an IQ score or a brain-age measure.

import { SKILLS, SKILL_MAP, GAME_MAP } from './data.js';

export const ASSESSMENT_LEVEL = 3;
export const ASSESSMENT_VERSION = 'skill-assessment-v1';
export const REASSESS_AFTER_DAYS = 28;
export const ASSESSMENT_DISCLAIMER =
  'These are in-app performance checks on these exercises today. They are not a clinical test, an IQ test, a diagnosis or a brain-age measure. They do not prove that training changes real-world ability.';

// Two exercises per skill. The short check uses the first one for each skill.
// The extended check uses both. Every check runs at the same fixed level (3).
export const ASSESSMENT_SKILL_EXERCISES = [
  { skill: 'working-memory', exercises: ['sequence-recall', 'memory-matrix'] },
  { skill: 'long-term-memory', exercises: ['memory-match', 'image-recall'] },
  { skill: 'attention', exercises: ['visual-search', 'go-no-go'] },
  { skill: 'thinking-speed', exercises: ['speed-match', 'quick-compare'] },
  { skill: 'mental-flexibility', exercises: ['rule-switch', 'reverse-rules'] },
  { skill: 'logical-reasoning', exercises: ['sequence-logic', 'syllogisms'] },
  { skill: 'problem-solving', exercises: ['route-optimizer', 'tower-planner'] },
  { skill: 'spatial-reasoning', exercises: ['mental-rotation', 'mirror-image'] },
  { skill: 'verbal-intelligence', exercises: ['reading-comprehension', 'verbal-analogies'] },
  { skill: 'number-skills', exercises: ['mental-math', 'estimation'] },
  { skill: 'self-control', exercises: ['impulse-control', 'rule-inhibition'] },
  { skill: 'social-cognition', exercises: ['emotion-recognition', 'social-scenarios'] },
];

export const ASSESSMENT_MODES = {
  short: {
    id: 'short',
    name: 'Short check',
    label: 'Short check',
    description: 'One exercise for each of the 12 skills. The quickest full picture.',
    perSkill: 1,
    count: 12,
  },
  extended: {
    id: 'extended',
    name: 'Extended check',
    label: 'Extended check',
    description: 'Two exercises for each skill, so each skill is sampled more deeply.',
    perSkill: 2,
    count: 24,
  },
};

const round3 = (x) => Math.round(x * 1000) / 1000;
const validMs = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Math.round(Number(v)) : 0);
const mean = (list) => (list.length ? Math.round(list.reduce((a, b) => a + b, 0) / list.length) : 0);

export function medianMsOf(list) {
  const x = list.map(validMs).filter((v) => v > 0).sort((a, b) => a - b);
  if (!x.length) return 0;
  const mid = Math.floor(x.length / 2);
  return x.length % 2 ? x[mid] : Math.round((x[mid - 1] + x[mid]) / 2);
}

export function formatMs(ms) {
  const n = Number(ms);
  if (!Number.isFinite(n) || n <= 0) return '—';
  if (n < 1000) return `${Math.round(n)} ms`;
  return `${(n / 1000).toFixed(1)} s`;
}

export function formatSeconds(totalSeconds) {
  const s = Math.max(0, Math.round(Number(totalSeconds) || 0));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

// Build the ordered list of exercises for a check. The order is fixed by skill
// so two checks of the same mode use the same conditions and can be compared.
export function buildAssessmentSteps(mode = 'short') {
  const info = ASSESSMENT_MODES[mode];
  if (!info) throw new Error(`Unknown assessment mode: ${mode}`);
  const steps = [];
  for (let round = 0; round < info.perSkill; round++) {
    for (const entry of ASSESSMENT_SKILL_EXERCISES) {
      const slug = entry.exercises[round];
      const game = GAME_MAP[slug];
      if (!game) throw new Error(`Assessment exercise not found: ${slug}`);
      const skill = SKILL_MAP[entry.skill];
      steps.push({
        index: steps.length,
        skill: entry.skill,
        skillName: skill ? skill.name : entry.skill,
        slug,
        name: game.name,
        engine: game.engine,
        minutes: game.minutes,
        level: ASSESSMENT_LEVEL,
        round: round + 1,
        roundsPerSkill: info.perSkill,
      });
    }
  }
  return steps;
}

export function assessmentExerciseSlugs(skillId) {
  const entry = ASSESSMENT_SKILL_EXERCISES.find((e) => e.skill === skillId);
  return entry ? [...entry.exercises] : [];
}

// Validate and score a completed check. Throws on missing skills or bad counts,
// so a partial or corrupted check can never be saved as a full result.
export function summarizeSkillAssessment({ id, mode, startedAt, completedAt, drills } = {}) {
  const info = ASSESSMENT_MODES[mode];
  if (!info) throw new Error(`Unknown assessment mode: ${mode}`);
  if (!Array.isArray(drills)) throw new Error('Assessment drills are missing');
  const expected = buildAssessmentSteps(mode);
  if (drills.length !== expected.length) {
    throw new Error(`Expected ${expected.length} drills for the ${mode} check, got ${drills.length}`);
  }

  const allowedSkills = new Set(SKILLS.map((s) => s.id));
  const clean = drills.map((raw, i) => {
    const step = expected[i];
    const skill = raw && raw.skill;
    if (!allowedSkills.has(skill)) throw new Error(`Unknown skill in drill ${i}: ${skill}`);
    if (raw.slug !== step.slug || skill !== step.skill) {
      throw new Error(`Drill ${i} does not match the ${mode} check plan`);
    }
    const total = Number(raw.total);
    const correct = Number(raw.correct);
    if (!Number.isFinite(total) || total <= 0) throw new Error(`Drill ${i} has no trials`);
    if (!Number.isFinite(correct) || correct < 0 || correct > total) throw new Error(`Drill ${i} has a bad correct count`);
    const skillInfo = SKILL_MAP[skill];
    return {
      slug: step.slug,
      name: step.name,
      engine: step.engine,
      skill,
      skillName: skillInfo ? skillInfo.name : step.skillName,
      level: ASSESSMENT_LEVEL,
      finalLevel: Number.isFinite(Number(raw.finalLevel)) ? Number(raw.finalLevel) : ASSESSMENT_LEVEL,
      correct: Math.round(correct),
      total: Math.round(total),
      accuracy: round3(correct / total),
      score: Math.max(0, Math.round(Number(raw.score) || 0)),
      medianMs: validMs(raw.medianMs),
      timingSource: raw.timingSource === 'task-average' ? 'task-average' : 'response',
      seconds: Math.max(0, Math.round(Number(raw.seconds) || 0)),
    };
  });

  // Every skill must be present, and the extended check needs two drills per skill.
  for (const sk of SKILLS) {
    const rows = clean.filter((d) => d.skill === sk.id);
    if (rows.length !== info.perSkill) {
      throw new Error(`Skill ${sk.id} needs ${info.perSkill} drill(s), got ${rows.length}`);
    }
  }

  const skills = SKILLS.map((sk) => {
    const rows = clean.filter((d) => d.skill === sk.id);
    const correct = rows.reduce((a, d) => a + d.correct, 0);
    const total = rows.reduce((a, d) => a + d.total, 0);
    const times = rows.filter((d) => d.medianMs > 0);
    return {
      skill: sk.id,
      skillName: sk.name,
      correct,
      total,
      accuracy: total > 0 ? round3(correct / total) : 0,
      medianMs: medianMsOf(times.map((d) => d.medianMs)),
      meanMs: mean(times.map((d) => d.medianMs)),
      timingSource: rows.every((d) => d.timingSource === 'task-average') ? 'task-average' : 'response',
      score: rows.reduce((a, d) => a + d.score, 0),
      drills: rows.length,
      slugs: rows.map((d) => d.slug),
    };
  });

  const totalCorrect = clean.reduce((a, d) => a + d.correct, 0);
  const totalTrials = clean.reduce((a, d) => a + d.total, 0);
  const timed = clean.filter((d) => d.medianMs > 0);
  const completed = completedAt || new Date().toISOString();
  const started = startedAt || completed;

  return {
    id: id || `sa_${Date.parse(completed) || Date.now()}`,
    version: ASSESSMENT_VERSION,
    mode,
    modeName: info.name,
    level: ASSESSMENT_LEVEL,
    startedAt: started,
    completedAt: completed,
    seconds: Math.max(0, Math.round((Date.parse(completed) - Date.parse(started)) / 1000) || 0),
    overall: {
      correct: totalCorrect,
      total: totalTrials,
      accuracy: totalTrials > 0 ? round3(totalCorrect / totalTrials) : 0,
      medianMs: medianMsOf(timed.map((d) => d.medianMs)),
      meanMs: mean(timed.map((d) => d.medianMs)),
      score: clean.reduce((a, d) => a + d.score, 0),
      drills: clean.length,
    },
    skills,
    drills: clean,
    disclaimer: ASSESSMENT_DISCLAIMER,
  };
}

// Sorted newest first.
export function assessmentHistory(records) {
  return (Array.isArray(records) ? records : [])
    .filter((r) => r && r.completedAt && r.overall && Array.isArray(r.skills))
    .slice()
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)));
}

// Find the check to compare against: the newest earlier check of the same mode,
// or the newest earlier check of the other mode if no same-mode earlier check exists.
export function previousAssessmentFor(records, current) {
  if (!current) return null;
  const others = assessmentHistory(records).filter((r) => r.id !== current.id && String(r.completedAt) <= String(current.completedAt));
  const sameMode = others.find((r) => r.mode === current.mode);
  return sameMode || others[0] || null;
}

export function compareSkillAssessments(current, previous) {
  if (!current) return null;
  if (!previous) {
    return { hasPrevious: false, previousId: null, previousDate: null, previousMode: null, skills: [], overall: null };
  }
  const prevBySkill = new Map((previous.skills || []).map((s) => [s.skill, s]));
  const skills = (current.skills || []).map((s) => {
    const prev = prevBySkill.get(s.skill) || null;
    if (!prev) return { skill: s.skill, skillName: s.skillName, accuracy: s.accuracy, medianMs: s.medianMs, prevAccuracy: null, prevMedianMs: null, accuracyDeltaPts: null, msDelta: null, status: 'new' };
    const accuracyDeltaPts = Math.round((s.accuracy - prev.accuracy) * 100);
    const msDelta = s.medianMs > 0 && prev.medianMs > 0 ? s.medianMs - prev.medianMs : null;
    const status = accuracyDeltaPts > 0 ? 'higher' : accuracyDeltaPts < 0 ? 'lower' : 'same';
    return {
      skill: s.skill, skillName: s.skillName, accuracy: s.accuracy, medianMs: s.medianMs,
      prevAccuracy: prev.accuracy, prevMedianMs: prev.medianMs, accuracyDeltaPts, msDelta, status,
    };
  });
  const cur = current.overall || {};
  const prev = previous.overall || {};
  return {
    hasPrevious: true,
    previousId: previous.id,
    previousDate: previous.completedAt,
    previousMode: previous.mode,
    sameMode: current.mode === previous.mode,
    overall: {
      accuracy: cur.accuracy, prevAccuracy: prev.accuracy,
      accuracyDeltaPts: Math.round(((cur.accuracy || 0) - (prev.accuracy || 0)) * 100),
      medianMs: cur.medianMs, prevMedianMs: prev.medianMs,
      msDelta: cur.medianMs > 0 && prev.medianMs > 0 ? cur.medianMs - prev.medianMs : null,
    },
    skills,
  };
}

// Per-skill series of saved checks, oldest to newest.
export function skillAssessmentSeries(records, skillId) {
  return assessmentHistory(records)
    .slice()
    .reverse()
    .map((r) => {
      const row = (r.skills || []).find((s) => s.skill === skillId);
      return row ? { id: r.id, date: r.completedAt, mode: r.mode, accuracy: row.accuracy, medianMs: row.medianMs } : null;
    })
    .filter(Boolean);
}

// A plain starting training profile built from one saved check.
export function startingProfile(record) {
  if (!record || !Array.isArray(record.skills)) {
    return { strengths: [], focus: [], focusIds: [], summary: '', tips: [] };
  }
  const ranked = record.skills
    .slice()
    .sort((a, b) => b.accuracy - a.accuracy || a.medianMs - b.medianMs || a.skill.localeCompare(b.skill));
  const strengths = ranked.slice(0, 2).map((s) => ({ ...s }));
  const weakest = ranked.slice().reverse().slice(0, 2).map((s) => ({ ...s }));
  const focusIds = weakest.map((s) => s.skill);
  const tips = weakest.map((s) => {
    const slugs = assessmentExerciseSlugs(s.skill);
    const slug = slugs.find((x) => GAME_MAP[x]) || GAME_MAP[Object.keys(GAME_MAP)[0]].slug;
    const game = GAME_MAP[slug];
    return {
      skill: s.skill,
      skillName: s.skillName,
      accuracy: s.accuracy,
      slug: game.slug,
      gameName: game.name,
      reason: `${s.skillName} had your lowest accuracy in this check (${Math.round(s.accuracy * 100)}%). Start with ${game.name}.`,
    };
  });
  const pctText = (x) => `${Math.round((x || 0) * 100)}%`;
  const summary = strengths.length && weakest.length
    ? `Today your highest accuracy was in ${strengths.map((s) => s.skillName).join(' and ')}. Your starting focus is ${weakest.map((s) => s.skillName).join(' and ')}. This is a starting point for practice, not a fixed label.`
    : '';
  return { strengths, focus: weakest, focusIds, summary, tips };
}

// Reassessment state for the 12-skill check.
export function skillAssessmentStatus(records, now = new Date()) {
  const nowDate = now instanceof Date ? now : new Date(now);
  const history = assessmentHistory(records);
  const latest = history[0] || null;
  const intervalDays = REASSESS_AFTER_DAYS;
  if (!latest) {
    return { hasAssessment: false, latest: null, latestId: null, count: 0, daysSince: null, due: false, intervalDays, note: 'No 12-skill check saved yet. Take the short check to set a starting point.' };
  }
  const t = Date.parse(latest.completedAt);
  const daysSince = Number.isFinite(t) ? Math.max(0, Math.floor((nowDate.getTime() - t) / 86400000)) : 0;
  const due = daysSince >= intervalDays;
  const nextDate = Number.isFinite(t) ? new Date(t + intervalDays * 86400000).toISOString().slice(0, 10) : null;
  const note = due
    ? `It has been ${daysSince} days since your last 12-skill check. Take a new check to compare.`
    : `Next suggested check: ${nextDate} (${intervalDays - daysSince} day${intervalDays - daysSince === 1 ? '' : 's'} from now).`;
  return { hasAssessment: true, latest, latestId: latest.id, count: history.length, daysSince, due, intervalDays, nextDate, note };
}

export function assessmentResultText(record) {
  if (!record || !record.overall) return '';
  const p = (x) => `${Math.round((x || 0) * 100)}%`;
  return `${record.modeName || 'Check'}: ${p(record.overall.accuracy)} accuracy, response time ${formatMs(record.overall.medianMs)}. In-app performance check only.`;
}
