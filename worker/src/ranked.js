// Server-side validation and normalization of completed training sessions.
// Leaderboards are computed only from rows in ranked_sessions; client-supplied
// ranks, totals and display payloads are never trusted.

import { GAME_CATALOG } from './catalog.js';

export const pointsForLevel = (level) => 10 + 2 * level;

export function levelWeight(level) {
  return 0.5 + 0.08 * Math.min(10, Math.max(1, level));
}

export function accuracyFactor(accuracy) {
  if (accuracy >= 0.9) return 1;
  if (accuracy >= 0.7) return 0.85;
  if (accuracy >= 0.5) return 0.7;
  return 0.5;
}

export function rankedPoints(score, level, accuracy) {
  return Math.max(0, Math.round(score * levelWeight(level) * accuracyFactor(accuracy)));
}

// Returns a normalized row or { skip: reason }.
export function validateSession(row) {
  if (!row || typeof row !== 'object') return { skip: 'not an object' };
  const id = typeof row.id === 'string' ? row.id.trim() : '';
  if (!id || id.length > 80) return { skip: 'missing or bad id' };
  // Fit-test and assessment rows never touch public rankings.
  if (row.source === 'fit-test' || row.source === 'skill-assessment' || row.assessmentId) return { skip: 'non-game source' };
  const cat = GAME_CATALOG[row.gameSlug];
  if (!cat) return { skip: 'unknown exercise' };
  const level = Number(row.level);
  const finalLevel = row.finalLevel === undefined || row.finalLevel === null ? level : Number(row.finalLevel);
  if (!Number.isInteger(level) || level < 1 || level > 10) return { skip: 'bad level' };
  if (!Number.isInteger(finalLevel) || finalLevel < 1 || finalLevel > 10) return { skip: 'bad final level' };
  const total = Number(row.total);
  const correct = Number(row.correct);
  if (!Number.isInteger(total) || total < 1 || total > 60) return { skip: 'bad total' };
  if (!Number.isInteger(correct) || correct < 0 || correct > total) return { skip: 'bad correct count' };
  let accuracy = Number(row.accuracy);
  if (!Number.isFinite(accuracy)) accuracy = total ? correct / total : 0;
  if (accuracy < 0 || accuracy > 1) return { skip: 'bad accuracy' };
  if (Math.abs(accuracy - (total ? correct / total : 0)) > 0.15) return { skip: 'accuracy mismatch' };
  const score = Number(row.score);
  if (!Number.isInteger(score) || score <= 0 || score > 5000) return { skip: 'bad score' };
  const rawDate = row.completedAt || row.date;
  const ms = Date.parse(rawDate);
  if (!Number.isFinite(ms)) return { skip: 'bad date' };
  const nowMs = Date.now();
  if (ms > nowMs + 86400000 || ms < nowMs - 3 * 365 * 86400000) return { skip: 'date out of range' };
  const date = new Date(ms).toISOString().slice(0, 10);
  const durationMinutes = Number.isFinite(Number(row.minutes)) ? Math.max(0, Math.min(120, Math.round(Number(row.minutes)))) : null;

  let suspicious = 0;
  let suspicionReason = null;
  if (correct === 0) { suspicious = 1; suspicionReason = 'no correct answers'; }
  else if (score > Math.max(3600, total * pointsForLevel(level) * 4)) { suspicious = 1; suspicionReason = 'score above plausible range'; }
  else if (Math.abs(accuracy - (total ? correct / total : 0)) > 0.05) { suspicious = 1; suspicionReason = 'accuracy mismatch'; }

  return {
    row: {
      session_id: id,
      game_slug: row.gameSlug,
      game_name: cat.name,
      skill: cat.skill,
      level,
      final_level: finalLevel,
      score,
      ranked_points: rankedPoints(score, level, accuracy),
      accuracy,
      correct,
      total,
      duration_minutes: durationMinutes,
      session_date: date,
      suspicious,
      suspicion_reason: suspicionReason,
    },
  };
}

// Stores validated sessions from the user's progress document. INSERT OR IGNORE
// makes this idempotent: repeated saves update nothing and cannot rank a session twice.
export async function syncRankedSessions(env, userId, data) {
  const sessions = data && Array.isArray(data.sessions) ? data.sessions.slice(0, 5000) : [];
  if (!sessions.length) return 0;
  // Skip sessions already stored so frequent progress saves stay cheap.
  const existing = await env.DB.prepare('SELECT session_id FROM ranked_sessions WHERE user_id = ?').bind(userId).all();
  const have = new Set((existing.results || []).map((r) => r.session_id));
  const statements = [];
  for (const row of sessions) {
    if (row && typeof row.id === 'string' && have.has(row.id.trim())) continue;
    const v = validateSession(row);
    if (!v.row) continue;
    const r = v.row;
    statements.push(env.DB.prepare(
      `INSERT OR IGNORE INTO ranked_sessions
        (session_id, user_id, game_slug, game_name, skill, level, final_level, score, ranked_points, accuracy, correct, total, duration_minutes, session_date, suspicious, suspicion_reason, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).bind(
      r.session_id, userId, r.game_slug, r.game_name, r.skill, r.level, r.final_level, r.score, r.ranked_points,
      r.accuracy, r.correct, r.total, r.duration_minutes, r.session_date, r.suspicious, r.suspicion_reason, new Date().toISOString()
    ));
  }
  if (!statements.length) return 0;
  // D1 batch size is generous, but keep groups bounded for very large histories.
  for (let i = 0; i < statements.length; i += 100) {
    await env.DB.batch(statements.slice(i, i + 100));
  }
  return statements.length;
}
