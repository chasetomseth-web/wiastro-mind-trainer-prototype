// Server-side advanced analytics for Premium accounts. Every number comes from
// the user's saved sessions. No scores are invented or predicted.

// Mirrors SKILLS in src/data.js. Keep the ids and labels in step with the app.
const SKILL_NAMES = {
  'working-memory': 'Working Memory',
  'long-term-memory': 'Long-Term Memory',
  attention: 'Attention',
  'thinking-speed': 'Thinking Speed',
  'mental-flexibility': 'Mental Flexibility',
  'logical-reasoning': 'Logical Reasoning',
  'problem-solving': 'Problem-Solving',
  'spatial-reasoning': 'Spatial Reasoning',
  'verbal-intelligence': 'Verbal Intelligence',
  'number-skills': 'Number Skills',
  'self-control': 'Self-Control & Planning',
  'social-cognition': 'Social Cognition',
};

const DAY = 86400000;
const round = (n, places = 4) => {
  const f = 10 ** places;
  return Math.round((Number(n) || 0) * f) / f;
};
const clampAcc = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(1, Number(v))) : 0);
const titleCase = (id) => String(id).split(/[-_\s]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');

function skillIdOf(session) {
  if (session && typeof session.skill === 'string' && session.skill.trim()) return session.skill.trim();
  if (session && typeof session.primaryDomain === 'string' && session.primaryDomain.trim()) return session.primaryDomain.trim();
  return 'other';
}

function skillNameOf(id) {
  return SKILL_NAMES[id] || (id === 'other' ? 'Other training' : titleCase(id));
}

export function buildInsights(data, nowMs = Date.now()) {
  const raw = data && typeof data === 'object' && Array.isArray(data.sessions) ? data.sessions : [];
  const sessions = raw
    .filter((s) => s && typeof s === 'object')
    .map((s) => {
      const time = Date.parse(s.date || s.completedAt || '');
      return {
        skill: skillIdOf(s),
        gameSlug: typeof s.gameSlug === 'string' ? s.gameSlug : null,
        accuracy: clampAcc(s.accuracy),
        minutes: Number.isFinite(Number(s.minutes)) ? Math.max(0, Number(s.minutes)) : 0,
        score: Number.isFinite(Number(s.rawScore ?? s.score)) ? Number(s.rawScore ?? s.score) : 0,
        time: Number.isFinite(time) ? time : null,
      };
    });

  const dated = sessions.filter((s) => s.time !== null);
  const avg = (arr) => (arr.length ? round(arr.reduce((a, s) => a + s.accuracy, 0) / arr.length, 4) : null);

  const totals = {
    sessions: sessions.length,
    minutes: Math.round(sessions.reduce((a, s) => a + s.minutes, 0)),
    accuracy: sessions.length ? round(sessions.reduce((a, s) => a + s.accuracy, 0) / sessions.length, 4) : 0,
  };

  const inWindow = (s, fromDays, toDays) => s.time !== null && s.time >= nowMs - fromDays * DAY && s.time < nowMs - (toDays || 0) * DAY;
  const recent28 = dated.filter((s) => inWindow(s, 28, 0));
  const prev28 = dated.filter((s) => inWindow(s, 56, 28));
  const recentAcc = avg(recent28);
  const prevAcc = avg(prev28);
  const activeDays = new Set(recent28.map((s) => new Date(s.time).toISOString().slice(0, 10))).size;
  const window = {
    days: 28,
    sessions: recent28.length,
    accuracy: recentAcc === null ? 0 : recentAcc,
    previousAccuracy: prevAcc,
    accuracyDelta: recentAcc !== null && prevAcc !== null ? round(recentAcc - prevAcc, 4) : null,
    activeDays,
  };

  const bySkill = new Map();
  for (const s of sessions) {
    if (!bySkill.has(s.skill)) bySkill.set(s.skill, []);
    bySkill.get(s.skill).push(s);
  }
  const skills = [...bySkill.entries()].map(([id, list]) => {
    const datedList = list.filter((s) => s.time !== null);
    const last = datedList.length ? datedList.reduce((a, b) => (b.time > a.time ? b : a)) : null;
    const lastGame = datedList.length ? [...datedList].sort((a, b) => b.time - a.time).find((s) => s.gameSlug) : null;
    const rec = avg(datedList.filter((s) => inWindow(s, 14, 0)));
    const prev = avg(datedList.filter((s) => inWindow(s, 28, 14)));
    return {
      id,
      name: skillNameOf(id),
      sessions: list.length,
      accuracy: round(list.reduce((a, s) => a + s.accuracy, 0) / list.length, 4),
      avgScore: round(list.reduce((a, s) => a + s.score, 0) / list.length, 1),
      bestScore: Math.max(...list.map((s) => s.score)),
      lastPlayed: last ? new Date(last.time).toISOString() : null,
      recentAccuracy: rec,
      previousAccuracy: prev,
      trend: rec !== null && prev !== null ? round(rec - prev, 4) : 0,
      lastSlug: lastGame ? lastGame.gameSlug : null,
    };
  }).sort((a, b) => a.accuracy - b.accuracy || b.sessions - a.sessions);

  const pick = (list) => (list.length ? { id: list[0].id, name: list[0].name, accuracy: list[0].accuracy, sessions: list[0].sessions, actionSlug: list[0].lastSlug || null } : null);
  const strongest = pick([...skills].sort((a, b) => b.accuracy - a.accuracy || b.sessions - a.sessions));
  const weakest = pick(skills);

  const recommendations = [];
  if (sessions.length === 0) {
    recommendations.push({
      skill: null,
      name: null,
      reason: 'You have no saved sessions yet. Play one short exercise to set your starting point.',
      actionSlug: null,
    });
  } else {
    if (weakest) {
      recommendations.push({
        skill: weakest.id,
        name: weakest.name,
        reason: `${weakest.name} is your lowest accuracy skill (${Math.round(weakest.accuracy * 100)}%). One short session there will help balance your training.`,
        actionSlug: weakest.actionSlug,
      });
    }
    const last7 = dated.filter((s) => s.time >= nowMs - 7 * DAY).length;
    if (last7 === 0) {
      recommendations.push({
        skill: null,
        name: null,
        reason: 'You have not played in the last 7 days. Start with one short daily workout to get back into the habit.',
        actionSlug: null,
      });
    } else if (activeDays >= 3) {
      recommendations.push({
        skill: null,
        name: null,
        reason: `You trained on ${activeDays} days in the last 28 days. Keep the same pace and try a less-practised skill this week.`,
        actionSlug: null,
      });
    }
    const improving = [...skills].filter((s) => s.sessions >= 2 && s.recentAccuracy !== null && s.previousAccuracy !== null && s.trend > 0.05).sort((a, b) => b.trend - a.trend)[0];
    if (improving) {
      recommendations.push({
        skill: improving.id,
        name: improving.name,
        reason: `${improving.name} improved by ${Math.round(improving.trend * 100)} points of accuracy over the last two weeks. Keep it in your rotation.`,
        actionSlug: improving.actionSlug,
      });
    }
    if (recommendations.length < 3) {
      const untried = Object.keys(SKILL_NAMES).filter((id) => !bySkill.has(id));
      if (untried.length) {
        const id = untried[0];
        recommendations.push({
          skill: id,
          name: SKILL_NAMES[id],
          reason: `You have not trained ${SKILL_NAMES[id]} yet. A short session adds a new skill to your record.`,
          actionSlug: null,
        });
      }
    }
  }

  return {
    generatedAt: new Date(nowMs).toISOString(),
    totals,
    window,
    skills: skills.map(({ lastSlug, ...rest }) => rest),
    strongest,
    weakest,
    recommendations: recommendations.slice(0, 3),
  };
}
