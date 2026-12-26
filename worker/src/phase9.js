// Phase 9: age and policy acceptance, leaderboards, community and moderation.
// All public rankings and shared cards are built on the server from validated
// records. Private account data (email, name, progress, assessments) is never
// placed in a public profile, feed or leaderboard response.

import { GAME_CATALOG, SKILLS, SKILL_MAP } from './catalog.js';
import { moderationMessage } from './email.js';

export const LEGAL_VERSIONS = { terms: '2026-12-26', privacy: '2026-12-26' };
export const AGE_METHOD = 'self_attestation';

const AVATARS = ['spark', 'brain', 'target', 'star', 'flame', 'leaf', 'mountain', 'wave', 'shield', 'heart'];
const REPORT_REASONS = ['spam', 'harassment', 'hate', 'sexual', 'violence', 'medical_misinformation', 'impersonation', 'privacy', 'intellectual_property', 'other'];
const REACTIONS = ['like', 'love', 'clap', 'celebrate'];
const DISPLAY_NAME_RE = /^[A-Za-z0-9 _.-]{2,30}$/;

const isoNow = () => new Date().toISOString();
const isoDay = (d = new Date()) => new Date(d).toISOString().slice(0, 10);
const addMsIso = (ms) => new Date(Date.now() + ms).toISOString();

function cleanText(value, max, { multiline = true, field = 'Text' } = {}) {
  let s = String(value === undefined || value === null ? '' : value).replace(/\r\n/g, '\n').trim();
  if (multiline) s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  else s = s.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim();
  if (s.length > max) throw new Error(`${field} must be ${max} characters or fewer.`);
  return s;
}

/* ================= Legal acceptance ================= */

export function assertRegistrationAcceptance(body, HttpError) {
  if (body.ageConfirmed === false) {
    throw new HttpError(403, 'WiAstro Mind Trainer is for adults aged 18 and older. You cannot create an account.', { code: 'age_ineligible' });
  }
  if (body.ageConfirmed !== true) {
    throw new HttpError(400, 'Please confirm that you are 18 or older.', { code: 'age_required' });
  }
  if (body.acceptTerms !== true || body.acceptPrivacy !== true) {
    throw new HttpError(400, 'Please accept the Terms of Service and Privacy Policy to create an account.', { code: 'policy_not_accepted' });
  }
}

async function confirmAge(request, env, ctx) {
  const { user } = await ctx.requireUser(request, env);
  const body = await ctx.readJson();
  assertRegistrationAcceptance(body, ctx.HttpError);
  const stamp = isoNow();
  await env.DB.prepare(
    `UPDATE users SET age_confirmed = 1, age_confirmed_at = ?, age_method = ?, terms_version = ?, terms_accepted_at = ?, privacy_version = ?, privacy_accepted_at = ?, updated_at = ? WHERE id = ?`
  ).bind(stamp, AGE_METHOD, LEGAL_VERSIONS.terms, stamp, LEGAL_VERSIONS.privacy, stamp, stamp, user.id).run();
  const fresh = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(user.id).first();
  return ctx.json({ user: ctx.publicUser(fresh) });
}

/* ================= Rate limits (per account) ================= */

async function subjectLimit(env, HttpError, key, limit, windowSec) {
  const row = await env.DB.prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?').bind(key).first();
  const t = Date.now();
  if (!row || new Date(row.reset_at).getTime() <= t) {
    await env.DB.prepare('INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?) ON CONFLICT(key) DO UPDATE SET count = 1, reset_at = excluded.reset_at')
      .bind(key, addMsIso(windowSec * 1000)).run();
    return;
  }
  if (row.count >= limit) throw new HttpError(429, 'Too many actions. Wait a little, then try again.');
  await env.DB.prepare('UPDATE rate_limits SET count = count + 1 WHERE key = ?').bind(key).run();
}

async function requireAdult(ctx, request, env, { write = false } = {}) {
  const { user } = await ctx.requireUser(request, env);
  const needs = !user.age_confirmed
    || String(user.terms_version || '') !== LEGAL_VERSIONS.terms
    || String(user.privacy_version || '') !== LEGAL_VERSIONS.privacy;
  if (needs) {
    throw new ctx.HttpError(403, 'Confirm that you are 18 or older and accept the current policies first.', { code: 'age_confirmation_required' });
  }
  if (write && user.community_suspended) {
    throw new ctx.HttpError(403, 'Community posting is restricted on your account. Email support@wiastro.com to appeal.', { code: 'community_suspended' });
  }
  return user;
}

/* ================= Profiles ================= */

async function getProfileRow(env, userId) {
  return env.DB.prepare('SELECT * FROM profiles WHERE user_id = ?').bind(userId).first();
}

async function ensureProfile(env, userId) {
  let row = await getProfileRow(env, userId);
  if (row) return row;
  const stamp = isoNow();
  await env.DB.prepare('INSERT OR IGNORE INTO profiles (user_id, display_name, bio, avatar, public_profile, leaderboard_opt_in, leaderboard_anonymous, marketing_permission, created_at, updated_at) VALUES (?, NULL, \'\', \'spark\', 0, 0, 0, 0, ?, ?)')
    .bind(userId, stamp, stamp).run();
  row = await getProfileRow(env, userId);
  return row;
}

function profileDto(row) {
  return {
    userId: row.user_id,
    displayName: row.display_name || '',
    bio: row.bio || '',
    avatar: row.avatar || 'spark',
    publicProfile: !!row.public_profile,
    leaderboardOptIn: !!row.leaderboard_opt_in,
    leaderboardAnonymous: !!row.leaderboard_anonymous,
    marketingPermission: !!row.marketing_permission,
    marketingConsentAt: row.marketing_consent_at || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    canParticipate: true,
  };
}

async function authorCard(env, userId) {
  const p = await getProfileRow(env, userId);
  return {
    id: userId,
    displayName: (p && p.display_name) || 'WiAstro Member',
    avatar: (p && p.avatar) || 'spark',
  };
}

async function updateProfile(request, env, ctx) {
  const user = await requireAdult(ctx, request, env);
  const body = await ctx.readJson();
  const row = await ensureProfile(env, user.id);
  const next = {
    display_name: row.display_name,
    bio: row.bio || '',
    avatar: row.avatar || 'spark',
    public_profile: row.public_profile,
    leaderboard_opt_in: row.leaderboard_opt_in,
    leaderboard_anonymous: row.leaderboard_anonymous,
    marketing_permission: row.marketing_permission,
    marketing_consent_at: row.marketing_consent_at,
  };
  const boolFields = [['publicProfile', 'public_profile'], ['leaderboardOptIn', 'leaderboard_opt_in'], ['leaderboardAnonymous', 'leaderboard_anonymous'], ['marketingPermission', 'marketing_permission']];
  for (const [inKey, col] of boolFields) {
    if (body[inKey] !== undefined) {
      if (typeof body[inKey] !== 'boolean') throw new ctx.HttpError(400, `${inKey} must be true or false.`);
      next[col] = body[inKey] ? 1 : 0;
    }
  }
  if (body.displayName !== undefined) {
    if (typeof body.displayName !== 'string') throw new ctx.HttpError(400, 'Display name must be text.');
    const name = body.displayName.trim().replace(/\s+/g, ' ');
    if (name === '') next.display_name = null;
    else {
      if (!DISPLAY_NAME_RE.test(name)) throw new ctx.HttpError(400, 'Display names must be 2 to 30 characters: letters, numbers, spaces, dots, dashes or underscores.');
      const taken = await env.DB.prepare('SELECT user_id FROM profiles WHERE display_name = ? COLLATE NOCASE AND user_id != ?').bind(name, user.id).first();
      if (taken) throw new ctx.HttpError(409, 'That display name is taken.');
      next.display_name = name;
    }
  }
  if (body.bio !== undefined) {
    if (typeof body.bio !== 'string') throw new ctx.HttpError(400, 'Bio must be text.');
    let bio;
    try { bio = cleanText(body.bio, 160, { field: 'Bio' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
    next.bio = bio;
  }
  if (body.avatar !== undefined) {
    if (!AVATARS.includes(body.avatar)) throw new ctx.HttpError(400, 'Choose one of the available avatars.');
    next.avatar = body.avatar;
  }
  if ((next.public_profile || next.leaderboard_opt_in) && !next.display_name) {
    throw new ctx.HttpError(400, 'Choose a public display name first.');
  }
  const stamp = isoNow();
  if (next.marketing_permission && !row.marketing_permission) next.marketing_consent_at = stamp;
  if (!next.marketing_permission) next.marketing_consent_at = null;
  try {
    await env.DB.prepare(
      `UPDATE profiles SET display_name = ?, bio = ?, avatar = ?, public_profile = ?, leaderboard_opt_in = ?, leaderboard_anonymous = ?, marketing_permission = ?, marketing_consent_at = ?, updated_at = ? WHERE user_id = ?`
    ).bind(next.display_name, next.bio, next.avatar, next.public_profile, next.leaderboard_opt_in, next.leaderboard_anonymous, next.marketing_permission, next.marketing_consent_at, stamp, user.id).run();
  } catch (e) {
    if (String(e && e.message).includes('UNIQUE')) throw new ctx.HttpError(409, 'That display name is taken.');
    throw e;
  }
  const fresh = await getProfileRow(env, user.id);
  return ctx.json({ profile: profileDto(fresh) });
}

/* ================= Blocks and follows ================= */

async function isBlockedBetween(env, a, b) {
  if (!a || !b || a === b) return false;
  const row = await env.DB.prepare('SELECT 1 AS x FROM blocks WHERE (blocker_id = ? AND blocked_id = ?) OR (blocker_id = ? AND blocked_id = ?) LIMIT 1').bind(a, b, b, a).first();
  return !!row;
}

async function followStatus(env, followerId, targetId) {
  if (!followerId || !targetId || followerId === targetId) return null;
  const row = await env.DB.prepare('SELECT status FROM follows WHERE follower_id = ? AND following_id = ?').bind(followerId, targetId).first();
  return row ? row.status : null;
}

async function followUser(request, env, ctx, targetId) {
  const user = await requireAdult(ctx, request, env, { write: true });
  await subjectLimit(env, ctx.HttpError, `u:follow:${user.id}`, 60, 3600);
  if (targetId === user.id) throw new ctx.HttpError(400, 'You cannot follow yourself.');
  const target = await env.DB.prepare("SELECT id, account_status FROM users WHERE id = ?").bind(targetId).first();
  if (!target || target.account_status !== 'active') throw new ctx.HttpError(404, 'Member not found.');
  if (await isBlockedBetween(env, user.id, targetId)) throw new ctx.HttpError(403, 'You cannot follow this member.');
  const targetProfile = await ensureProfile(env, targetId);
  const status = targetProfile.public_profile ? 'accepted' : 'pending';
  const existing = await env.DB.prepare('SELECT status FROM follows WHERE follower_id = ? AND following_id = ?').bind(user.id, targetId).first();
  if (existing && existing.status === 'accepted') return ctx.json({ status: 'accepted' });
  const stamp = isoNow();
  await env.DB.prepare(
    `INSERT INTO follows (follower_id, following_id, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(follower_id, following_id) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at`
  ).bind(user.id, targetId, status, stamp, stamp).run();
  return ctx.json({ status });
}

async function unfollowUser(request, env, ctx, targetId) {
  const user = await requireAdult(ctx, request, env);
  await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').bind(user.id, targetId).run();
  return ctx.json({ ok: true });
}

async function blockUser(request, env, ctx, targetId) {
  const user = await requireAdult(ctx, request, env);
  if (targetId === user.id) throw new ctx.HttpError(400, 'You cannot block yourself.');
  const target = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
  if (!target) throw new ctx.HttpError(404, 'Member not found.');
  const stamp = isoNow();
  await env.DB.batch([
    env.DB.prepare('INSERT OR IGNORE INTO blocks (blocker_id, blocked_id, created_at) VALUES (?, ?, ?)').bind(user.id, targetId, stamp),
    env.DB.prepare('DELETE FROM follows WHERE (follower_id = ? AND following_id = ?) OR (follower_id = ? AND following_id = ?)').bind(user.id, targetId, targetId, user.id),
  ]);
  return ctx.json({ ok: true });
}

async function unblockUser(request, env, ctx, targetId) {
  const user = await requireAdult(ctx, request, env);
  await env.DB.prepare('DELETE FROM blocks WHERE blocker_id = ? AND blocked_id = ?').bind(user.id, targetId).run();
  return ctx.json({ ok: true });
}

/* ================= Milestones and streaks ================= */

async function userRankedRows(env, userId) {
  // Sync first so results saved before this request also appear.
  const dataRow = await env.DB.prepare('SELECT data FROM user_data WHERE user_id = ?').bind(userId).first();
  if (dataRow) {
    try { await syncUserForRequest(env, userId, JSON.parse(dataRow.data)); } catch (e) { /* ignore malformed legacy data */ }
  }
  const res = await env.DB.prepare(
    "SELECT session_id, game_slug, game_name, skill, score, level, accuracy, session_date, created_at FROM ranked_sessions WHERE user_id = ? AND suspicious = 0 ORDER BY session_date DESC, created_at DESC"
  ).bind(userId).all();
  return res.results || [];
}

// Imported lazily to avoid a cycle with index.js; ranked.js has no dependency on it.
import { syncRankedSessions as syncUserForRequest } from './ranked.js';

function dayDiff(a, b) {
  return Math.round((Date.parse(a + 'T00:00:00Z') - Date.parse(b + 'T00:00:00Z')) / 86400000);
}

function streakInfo(rows, today = isoDay()) {
  const dates = [...new Set(rows.map((r) => r.session_date))].sort().reverse();
  let best = 0;
  let run = 0;
  let prev = null;
  for (const d of dates) {
    if (prev && dayDiff(prev, d) === 1) run += 1;
    else run = 1;
    if (run > best) best = run;
    prev = d;
  }
  let current = 0;
  if (dates.length) {
    const newest = dates[0];
    if (newest === today || dayDiff(today, newest) === 1) {
      current = 1;
      let p = newest;
      for (let i = 1; i < dates.length; i++) {
        if (dayDiff(p, dates[i]) === 1) { current += 1; p = dates[i]; } else break;
      }
    }
  }
  return { days: current, bestDays: best };
}

const MILESTONES = [
  { id: 'first_steps', label: 'First steps', detail: 'Completed your first ranked training session.', earned: (s) => s.count >= 1 },
  { id: 'ten_sessions', label: 'Ten sessions', detail: 'Completed 10 ranked training sessions.', earned: (s) => s.count >= 10 },
  { id: 'fifty_sessions', label: 'Fifty sessions', detail: 'Completed 50 ranked training sessions.', earned: (s) => s.count >= 50 },
  { id: 'hundred_sessions', label: 'Century club', detail: 'Completed 100 ranked training sessions.', earned: (s) => s.count >= 100 },
  { id: 'week_streak', label: 'Seven-day streak', detail: 'Trained on 7 days in a row.', earned: (s) => s.streak.bestDays >= 7 },
  { id: 'month_streak', label: 'Thirty-day streak', detail: 'Trained on 30 days in a row.', earned: (s) => s.streak.bestDays >= 30 },
  { id: 'five_skills', label: 'Five skills', detail: 'Trained at least 5 different cognitive skills.', earned: (s) => s.skills >= 5 },
  { id: 'all_skills', label: 'Full spectrum', detail: 'Trained all 12 cognitive skills.', earned: (s) => s.skills >= 12 },
];

function milestoneState(rows) {
  const stats = { count: rows.length, skills: new Set(rows.map((r) => r.skill)).size, streak: streakInfo(rows) };
  return { stats, milestones: MILESTONES.map((m) => ({ id: m.id, label: m.label, detail: m.detail, earned: m.earned(stats), shareKey: `milestone:${m.id}` })) };
}

/* ================= Leaderboards ================= */

function startOfWeekUtc(d) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() - (dow - 1));
  return x;
}

function isoWeekKey(d) {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const dow = x.getUTCDay() || 7;
  x.setUTCDate(x.getUTCDate() + 4 - dow);
  const y = x.getUTCFullYear();
  const first = new Date(Date.UTC(y, 0, 1));
  const week = Math.ceil((((x - first) / 86400000) + 1) / 7);
  return `${y}-W${String(week).padStart(2, '0')}`;
}

function periodInfo(period, nowDate = new Date()) {
  if (period === 'monthly') {
    const key = `${nowDate.getUTCFullYear()}-${String(nowDate.getUTCMonth() + 1).padStart(2, '0')}`;
    const start = `${key}-01`;
    return { key, start, label: 'This month' };
  }
  if (period === 'all') return { key: 'all', start: '0000-01-01', label: 'All time' };
  return { key: isoWeekKey(nowDate), start: isoDay(startOfWeekUtc(nowDate)), label: 'This week' };
}

const LEADERBOARD_RULES = {
  version: '2026-12-25',
  title: 'How rankings work',
  summary: 'Rankings use completed training sessions that pass server-side checks. You appear only when you opt in with a public display name; anonymous mode hides your name.',
  points: [
    'Each session earns ranked points from your score, adjusted by exercise level and accuracy.',
    'Higher levels are worth more: a level 10 session carries a much larger weight than a level 1 session.',
    'Accuracy must be high to earn full points. Low-accuracy sessions earn less.',
    'Global and skill boards add your counting sessions in the period. Exercise boards show your best single session for that exercise.',
  ],
  fairness: [
    'Only the best attempt per exercise per UTC day counts, so repeating one easy drill does not stack points.',
    'At most 25 counting sessions per day are included, which limits unlimited-attempt farming.',
    'Sessions outside plausible score, level, date or accuracy ranges are held out of rankings for review.',
    'Results are validated and ranked on the server. The app never sends a rank or a leaderboard total.',
  ],
  periods: [
    'Weekly runs from Monday 00:00 UTC to the current time.',
    'Monthly runs from the first day of the month UTC to the current time.',
    'All-time includes every counting session.',
    'Ranking movement compares your current position with the most recent earlier snapshot for the same board and period.',
  ],
  privacy: [
    'Leaderboards are opt-in. You can view rankings without joining.',
    'You can show a display name or appear as Anonymous Trainer. Your email, private account details and assessment results never appear.',
    'You can leave leaderboards or change your name at any time in Community settings.',
  ],
};

function aggregateBoard(sessions, board) {
  const byUser = new Map();
  for (const s of sessions) {
    if (!byUser.has(s.user_id)) byUser.set(s.user_id, []);
    byUser.get(s.user_id).push(s);
  }
  const list = [];
  for (const [userId, rows] of byUser) {
    if (board === 'exercise') {
      // Best single-session normalized performance for this exercise.
      let best = rows[0];
      for (const r of rows) {
        if (r.ranked_points > best.ranked_points || (r.ranked_points === best.ranked_points && r.session_date < best.session_date)) best = r;
      }
      list.push({ userId, points: best.ranked_points, sessions: 1, bestScore: best.score, displayName: best.display_name, avatar: best.avatar, anonymous: !!best.leaderboard_anonymous });
    } else {
      // One best attempt per exercise per UTC day, then top 25 sessions per day.
      const perDayGame = new Map();
      for (const r of rows) {
        const key = `${r.session_date}|${r.game_slug}`;
        const cur = perDayGame.get(key);
        if (!cur || r.ranked_points > cur.ranked_points) perDayGame.set(key, r);
      }
      const byDay = new Map();
      for (const r of perDayGame.values()) {
        if (!byDay.has(r.session_date)) byDay.set(r.session_date, []);
        byDay.get(r.session_date).push(r);
      }
      const counting = [];
      for (const dayRows of byDay.values()) {
        dayRows.sort((a, b) => b.ranked_points - a.ranked_points || a.session_id.localeCompare(b.session_id));
        counting.push(...dayRows.slice(0, 25));
      }
      const points = counting.reduce((a, r) => a + r.ranked_points, 0);
      const bestScore = counting.reduce((a, r) => Math.max(a, r.score), 0);
      const sample = rows[0];
      list.push({ userId, points, sessions: counting.length, bestScore, displayName: sample.display_name, avatar: sample.avatar, anonymous: !!sample.leaderboard_anonymous });
    }
  }
  list.sort((a, b) => b.points - a.points || b.sessions - a.sessions || a.userId.localeCompare(b.userId));
  list.forEach((x, i) => { x.rank = i + 1; });
  return list;
}

async function fetchBoardSessions(env, { board, period, skill, game }) {
  const info = periodInfo(period);
  const where = [
    'rs.suspicious = 0',
    'p.leaderboard_opt_in = 1',
    "p.display_name IS NOT NULL AND p.display_name != ''",
    'u.age_confirmed = 1',
    "u.account_status = 'active'",
    'rs.session_date >= ?',
  ];
  const params = [info.start];
  if (board === 'skill') { where.push('rs.skill = ?'); params.push(skill); }
  if (board === 'exercise') { where.push('rs.game_slug = ?'); params.push(game); }
  const res = await env.DB.prepare(
    `SELECT rs.session_id, rs.user_id, rs.game_slug, rs.skill, rs.score, rs.ranked_points, rs.level, rs.accuracy, rs.session_date,
            p.display_name, p.avatar, p.leaderboard_anonymous
     FROM ranked_sessions rs
     JOIN profiles p ON p.user_id = rs.user_id
     JOIN users u ON u.id = rs.user_id
     WHERE ${where.join(' AND ')}`
  ).bind(...params).all();
  return { info, sessions: res.results || [] };
}

function boardLabel(board) {
  if (board === 'global') return 'Global';
  if (board === 'skill') return 'Skill';
  return 'Exercise';
}

async function leaderboardView(env, viewer, { board, period, skill, game, record = true }) {
  const { info, sessions } = await fetchBoardSessions(env, { board, period, skill, game });
  const ranked = aggregateBoard(sessions, board);
  const participants = ranked.length;
  const scopeKey = board === 'skill' ? `skill:${skill}` : board === 'exercise' ? `game:${game}` : '';
  const profile = await ensureProfile(env, viewer.id);
  const today = isoDay();
  const opts = (row) => ({
    userId: row.userId,
    displayName: row.anonymous ? 'Anonymous Trainer' : row.displayName,
    avatar: row.anonymous ? 'anonymous' : (row.avatar || 'spark'),
    anonymous: row.anonymous,
    points: row.points,
    sessions: row.sessions,
    bestScore: row.bestScore,
    percentile: participants > 1 ? Math.round(((participants - row.rank) / (participants - 1)) * 100) : 100,
  });

  // Snapshot today's top 100 and the viewer's own position (for history/movement).
  if (record) {
    const stamp = isoNow();
    const top = ranked.slice(0, 100);
    const viewerEntry = ranked.find((r) => r.userId === viewer.id);
    const toSave = [...top];
    if (viewerEntry && !top.some((r) => r.userId === viewer.id)) toSave.push(viewerEntry);
    for (let i = 0; i < toSave.length; i += 50) {
      const chunk = toSave.slice(i, i + 50);
      await env.DB.batch(chunk.map((row) => env.DB.prepare(
        `INSERT OR IGNORE INTO leaderboard_snapshots (board, scope_key, period, period_key, snapshot_date, user_id, rank, points, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).bind(board, scopeKey, period, info.key, today, row.userId, row.rank, row.points, stamp)));
    }
    for (const row of top.slice(0, 10)) {
      const badge = row.rank === 1 ? 'gold' : row.rank <= 3 ? 'silver' : 'bronze';
      await env.DB.prepare(
        `INSERT OR IGNORE INTO leaderboard_badges (user_id, badge, board, scope_key, period, period_key, earned_at) VALUES (?, ?, ?, ?, ?, ?, ?)`
      ).bind(row.userId, badge, board, scopeKey, period, info.key, stamp).run();
    }
  }

  // Previous snapshot for movement (latest day before today).
  const prevLatest = await env.DB.prepare(
    'SELECT MAX(snapshot_date) AS d FROM leaderboard_snapshots WHERE board = ? AND scope_key = ? AND period = ? AND period_key = ? AND snapshot_date < ?'
  ).bind(board, scopeKey, period, info.key, today).first();
  const prevRanks = new Map();
  if (prevLatest && prevLatest.d) {
    const prevRows = await env.DB.prepare(
      'SELECT user_id, rank FROM leaderboard_snapshots WHERE board = ? AND scope_key = ? AND period = ? AND period_key = ? AND snapshot_date = ?'
    ).bind(board, scopeKey, period, info.key, prevLatest.d).all();
    for (const r of prevRows.results || []) prevRanks.set(r.user_id, r.rank);
  }

  const page = 1;
  void page;
  let me;
  const mine = ranked.find((r) => r.userId === viewer.id);
  if (!profile.leaderboard_opt_in || !profile.display_name) {
    me = { optedIn: false, eligible: false, rank: null, percentile: null, points: null, sessions: null, movement: null, displayName: profile.display_name || '', avatar: profile.avatar || 'spark', anonymous: false, history: [] };
  } else if (!mine) {
    me = { optedIn: true, eligible: true, rank: null, percentile: null, points: 0, sessions: 0, movement: null, displayName: profile.display_name, avatar: profile.avatar || 'spark', anonymous: !!profile.leaderboard_anonymous, history: [] };
  } else {
    const prev = prevRanks.get(viewer.id);
    me = {
      optedIn: true,
      eligible: true,
      rank: mine.rank,
      percentile: participants > 1 ? Math.round(((participants - mine.rank) / (participants - 1)) * 100) : 100,
      points: mine.points,
      sessions: mine.sessions,
      movement: prev ? prev - mine.rank : null,
      displayName: profile.display_name,
      avatar: profile.avatar || 'spark',
      anonymous: !!profile.leaderboard_anonymous,
      history: [],
    };
  }
  const hist = await env.DB.prepare(
    'SELECT snapshot_date, period_key, rank, points FROM leaderboard_snapshots WHERE user_id = ? AND board = ? AND scope_key = ? ORDER BY snapshot_date DESC LIMIT 14'
  ).bind(viewer.id, board, scopeKey).all();
  me.history = (hist.results || []).slice().reverse().map((h) => ({ snapshotDate: h.snapshot_date, periodKey: h.period_key, rank: h.rank, points: h.points }));

  const badgeRows = await env.DB.prepare(
    'SELECT badge, board, period, period_key, earned_at FROM leaderboard_badges WHERE user_id = ? ORDER BY earned_at DESC LIMIT 30'
  ).bind(viewer.id).all();
  const badges = (badgeRows.results || []).map((b) => ({
    badge: b.badge,
    label: b.badge === 'gold' ? 'Gold leaderboard badge' : b.badge === 'silver' ? 'Silver leaderboard badge' : 'Bronze leaderboard badge',
    board: b.board,
    period: b.period,
    periodKey: b.period_key,
    earnedAt: b.earned_at,
  }));

  const viewerRows = await userRankedRows(env, viewer.id);
  const { milestones } = milestoneState(viewerRows);

  return {
    board,
    period,
    skill: board === 'skill' ? skill : null,
    game: board === 'exercise' ? game : null,
    periodKey: info.key,
    label: info.label,
    updatedAt: isoNow(),
    totalParticipants: participants,
    entries: ranked,
    me,
    badges,
    milestones: milestones.map(({ id, label, earned }) => ({ id, label, earned })),
    rules: LEADERBOARD_RULES,
    scopeKey,
  };
}

async function getLeaderboard(request, env, ctx, url) {
  const user = await requireAdult(ctx, request, env);
  const q = url.searchParams;
  const board = q.get('board') || 'global';
  const period = q.get('period') || 'weekly';
  const skill = q.get('skill') || '';
  const game = q.get('game') || '';
  if (!['global', 'skill', 'exercise'].includes(board)) throw new ctx.HttpError(400, 'Board must be global, skill or exercise.');
  if (!['weekly', 'monthly', 'all'].includes(period)) throw new ctx.HttpError(400, 'Period must be weekly, monthly or all.');
  if (board === 'skill' && !SKILL_MAP[skill]) throw new ctx.HttpError(400, 'Choose a valid cognitive skill.');
  if (board === 'exercise' && !GAME_CATALOG[game]) throw new ctx.HttpError(400, 'Choose a valid exercise.');
  const page = Math.max(1, parseInt(q.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(q.get('limit') || '20', 10) || 20));
  const view = await leaderboardView(env, user, { board, period, skill, game, record: true });
  const total = view.entries.length;
  const slice = view.entries.slice((page - 1) * limit, page * limit).map((row) => ({
    rank: row.rank,
    userId: row.userId,
    displayName: row.anonymous ? 'Anonymous Trainer' : row.displayName,
    avatar: row.anonymous ? 'anonymous' : (row.avatar || 'spark'),
    anonymous: row.anonymous,
    points: row.points,
    sessions: row.sessions,
    bestScore: row.bestScore,
    movement: null,
    isMe: row.userId === user.id,
    percentile: total > 1 ? Math.round(((total - row.rank) / (total - 1)) * 100) : 100,
  }));
  // Attach movement for page entries from the previous snapshot day.
  const today = isoDay();
  const prevLatest = await env.DB.prepare(
    'SELECT MAX(snapshot_date) AS d FROM leaderboard_snapshots WHERE board = ? AND scope_key = ? AND period = ? AND period_key = ? AND snapshot_date < ?'
  ).bind(board, view.scopeKey, period, view.periodKey, today).first();
  if (prevLatest && prevLatest.d) {
    const prevRows = await env.DB.prepare(
      'SELECT user_id, rank FROM leaderboard_snapshots WHERE board = ? AND scope_key = ? AND period = ? AND period_key = ? AND snapshot_date = ?'
    ).bind(board, view.scopeKey, period, view.periodKey, prevLatest.d).all();
    const map = new Map((prevRows.results || []).map((r) => [r.user_id, r.rank]));
    for (const e of slice) {
      const prev = map.get(e.userId);
      e.movement = prev ? prev - e.rank : null;
    }
  }
  return ctx.json({
    board,
    period,
    skill: view.skill,
    game: view.game,
    periodKey: view.periodKey,
    label: `${view.label} · ${board === 'global' ? 'Global' : board === 'skill' ? `${SKILL_MAP[skill]} skill` : GAME_CATALOG[game].name} leaderboard`,
    updatedAt: view.updatedAt,
    totalParticipants: total,
    entries: slice,
    me: view.me,
    badges: view.badges,
    milestones: view.milestones,
    rules: LEADERBOARD_RULES,
    page,
    limit,
    hasMore: page * limit < total,
  });
}

/* ================= Posts ================= */

function postPayload(row) {
  try { return JSON.parse(row.payload || '{}'); } catch (e) { return {}; }
}

function reactionCountsBase() {
  return { like: 0, love: 0, clap: 0, celebrate: 0, total: 0 };
}

async function serializePost(env, row, viewerId) {
  const [author, rc, mine, cc] = await Promise.all([
    authorCard(env, row.user_id),
    env.DB.prepare('SELECT reaction, COUNT(*) AS c FROM reactions WHERE post_id = ? GROUP BY reaction').bind(row.id).all(),
    env.DB.prepare('SELECT reaction FROM reactions WHERE post_id = ? AND user_id = ?').bind(row.id, viewerId).first(),
    env.DB.prepare("SELECT COUNT(*) AS c FROM comments WHERE post_id = ? AND status = 'visible'").bind(row.id).first(),
  ]);
  const counts = reactionCountsBase();
  for (const r of rc.results || []) {
    if (REACTIONS.includes(r.reaction)) counts[r.reaction] = r.c;
    counts.total += r.c;
  }
  const isMine = row.user_id === viewerId;
  return {
    id: row.id,
    kind: row.kind,
    body: row.body || '',
    payload: postPayload(row),
    visibility: row.visibility,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    editedAt: row.edited_at || null,
    isEdited: !!row.edited_at,
    author,
    reactionCounts: counts,
    myReaction: mine ? mine.reaction : null,
    commentCount: cc ? cc.c : 0,
    isMine,
    canEdit: isMine,
    canDelete: isMine,
  };
}

function getPostRow(env, id) {
  return env.DB.prepare(
    "SELECT p.*, u.account_status FROM posts p JOIN users u ON u.id = p.user_id WHERE p.id = ?"
  ).bind(id).first();
}

async function canViewPost(env, post, viewerId, viewerProfile) {
  if (!post || post.status !== 'visible' || post.account_status !== 'active') return false;
  if (post.user_id === viewerId) return true;
  if (await isBlockedBetween(env, viewerId, post.user_id)) return false;
  if (post.visibility === 'public') return true;
  return (await followStatus(env, viewerId, post.user_id)) === 'accepted';
}

async function feedView(request, env, ctx, url) {
  const user = await requireAdult(ctx, request, env);
  const tab = url.searchParams.get('tab') === 'following' ? 'following' : 'all';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(30, Math.max(1, parseInt(url.searchParams.get('limit') || '10', 10) || 10));
  const where = [
    "p.status = 'visible'",
    "u.account_status = 'active'",
    'NOT EXISTS (SELECT 1 FROM blocks b WHERE (b.blocker_id = ? AND b.blocked_id = p.user_id) OR (b.blocker_id = p.user_id AND b.blocked_id = ?))',
  ];
  const params = [user.id, user.id];
  if (tab === 'following') {
    where.push("(p.user_id = ? OR EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ? AND f.following_id = p.user_id AND f.status = 'accepted'))");
    params.push(user.id, user.id);
    where.push("(p.visibility = 'public' OR p.user_id = ? OR EXISTS (SELECT 1 FROM follows f2 WHERE f2.follower_id = ? AND f2.following_id = p.user_id AND f2.status = 'accepted'))");
    params.push(user.id, user.id);
  } else {
    where.push("p.visibility = 'public'");
  }
  const whereSql = where.join(' AND ');
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM posts p JOIN users u ON u.id = p.user_id WHERE ${whereSql}`).bind(...params).first();
  const total = totalRow ? totalRow.c : 0;
  const rows = await env.DB.prepare(
    `SELECT p.*, u.account_status FROM posts p JOIN users u ON u.id = p.user_id WHERE ${whereSql} ORDER BY p.created_at DESC, p.id DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, (page - 1) * limit).all();
  const posts = [];
  for (const row of rows.results || []) posts.push(await serializePost(env, row, user.id));
  return ctx.json({ posts, page, limit, total, hasMore: page * limit < total });
}

async function buildShareOptions(env, user) {
  const profile = await ensureProfile(env, user.id);
  const rows = await userRankedRows(env, user.id);
  const { milestones, stats } = milestoneState(rows);
  const sessions = rows.slice(0, 8).map((r) => ({
    id: r.session_id,
    shareKey: `session:${r.session_id}`,
    gameSlug: r.game_slug,
    gameName: r.game_name,
    skill: r.skill,
    skillName: SKILL_MAP[r.skill] || r.skill,
    score: r.score,
    level: r.level,
    accuracy: r.accuracy,
    date: r.session_date,
  }));
  let rank = { optedIn: false, eligible: false, board: 'global', period: 'weekly', shareKey: null, rank: null, points: null, percentile: null, totalParticipants: null };
  if (profile.leaderboard_opt_in && profile.display_name) {
    const view = await leaderboardView(env, user, { board: 'global', period: 'weekly', record: false });
    const mine = view.entries.find((e) => e.userId === user.id);
    if (mine) {
      rank = {
        optedIn: true,
        eligible: true,
        board: 'global',
        period: 'weekly',
        shareKey: 'rank',
        rank: mine.rank,
        points: mine.points,
        percentile: view.totalParticipants > 1 ? Math.round(((view.totalParticipants - mine.rank) / (view.totalParticipants - 1)) * 100) : 100,
        totalParticipants: view.totalParticipants,
      };
    } else {
      rank = { optedIn: true, eligible: false, board: 'global', period: 'weekly', shareKey: null, rank: null, points: null, percentile: null, totalParticipants: view.totalParticipants };
    }
  }
  const badgeRows = await env.DB.prepare('SELECT badge, board, period, period_key, earned_at FROM leaderboard_badges WHERE user_id = ? ORDER BY earned_at DESC LIMIT 20').bind(user.id).all();
  const badges = (badgeRows.results || []).map((b) => ({
    badge: b.badge,
    label: b.badge === 'gold' ? 'Gold leaderboard badge' : b.badge === 'silver' ? 'Silver leaderboard badge' : 'Bronze leaderboard badge',
    board: b.board,
    period: b.period,
    periodKey: b.period_key,
    earnedAt: b.earned_at,
  }));
  return { sessions, milestones, streak: { days: stats.streak.days, bestDays: stats.streak.bestDays }, rank, badges };
}

async function createPost(request, env, ctx) {
  const user = await requireAdult(ctx, request, env, { write: true });
  await subjectLimit(env, ctx.HttpError, `u:post:${user.id}`, 20, 3600);
  const body = await ctx.readJson();
  const kind = body.kind;
  if (!['text', 'session', 'achievement', 'streak', 'rank'].includes(kind)) throw new ctx.HttpError(400, 'Choose a post type.');
  const visibility = body.visibility === undefined ? 'public' : body.visibility;
  if (!['public', 'followers'].includes(visibility)) throw new ctx.HttpError(400, 'Visibility must be public or followers.');
  const shareKey = typeof body.shareKey === 'string' ? body.shareKey : '';
  let payload = {};
  let text = '';
  const caption = () => {
    if (body.body === undefined || body.body === null) return '';
    try { return cleanText(body.body, 280, { field: 'Caption' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  };
  if (kind === 'text') {
    try { text = cleanText(body.body, 1000, { field: 'Post' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
    if (!text) throw new ctx.HttpError(400, 'Write a message before posting.');
    const cutoff = new Date(Date.now() - 10 * 60000).toISOString();
    const dup = await env.DB.prepare("SELECT id FROM posts WHERE user_id = ? AND kind = 'text' AND body = ? AND status != 'removed' AND created_at >= ? LIMIT 1").bind(user.id, text, cutoff).first();
    if (dup) throw new ctx.HttpError(409, 'You already posted that message.');
  } else if (kind === 'session') {
    const m = shareKey.match(/^session:([A-Za-z0-9_-]{1,80})$/);
    if (!m) throw new ctx.HttpError(400, 'Choose a training result to share.');
    const r = await env.DB.prepare('SELECT * FROM ranked_sessions WHERE session_id = ? AND user_id = ? AND suspicious = 0').bind(m[1], user.id).first();
    if (!r) throw new ctx.HttpError(400, 'That training result is not available to share.');
    payload = {
      gameSlug: r.game_slug, gameName: r.game_name, skill: r.skill, skillName: SKILL_MAP[r.skill] || r.skill,
      score: r.score, level: r.level, accuracy: r.accuracy, date: r.session_date,
    };
    text = caption();
  } else if (kind === 'achievement') {
    const m = shareKey.match(/^milestone:([a-z_]+)$/);
    if (!m) throw new ctx.HttpError(400, 'Choose an earned milestone to share.');
    const rows = await userRankedRows(env, user.id);
    const { milestones } = milestoneState(rows);
    const found = milestones.find((x) => x.id === m[1] && x.earned);
    if (!found) throw new ctx.HttpError(400, 'That milestone is not earned yet.');
    payload = { id: found.id, title: found.label, detail: found.detail };
    text = caption();
  } else if (kind === 'streak') {
    if (shareKey !== 'streak') throw new ctx.HttpError(400, 'Choose your training streak to share.');
    const rows = await userRankedRows(env, user.id);
    const streak = streakInfo(rows);
    if (streak.days < 1) throw new ctx.HttpError(400, 'Train today before sharing a streak.');
    payload = { days: streak.days, bestDays: streak.bestDays };
    text = caption();
  } else if (kind === 'rank') {
    if (shareKey !== 'rank') throw new ctx.HttpError(400, 'Choose your leaderboard rank to share.');
    const profile = await ensureProfile(env, user.id);
    if (!profile.leaderboard_opt_in || !profile.display_name) throw new ctx.HttpError(400, 'Join leaderboards with a display name before sharing a rank.');
    const view = await leaderboardView(env, user, { board: 'global', period: 'weekly', record: false });
    const mine = view.entries.find((e) => e.userId === user.id);
    if (!mine) throw new ctx.HttpError(400, 'Complete a training session to earn a ranking first.');
    payload = {
      board: 'global', period: 'weekly', rank: mine.rank, points: mine.points,
      percentile: view.totalParticipants > 1 ? Math.round(((view.totalParticipants - mine.rank) / (view.totalParticipants - 1)) * 100) : 100,
      totalParticipants: view.totalParticipants,
    };
    text = caption();
  }
  const stamp = isoNow();
  const id = ctx.newId('p');
  await env.DB.prepare(
    `INSERT INTO posts (id, user_id, kind, body, payload, visibility, status, ownership_basis, plan_at_publish, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 'visible', ?, ?, ?, ?)`
  ).bind(id, user.id, kind, text, JSON.stringify(payload), visibility, user.plan === 'premium' ? 'premium_license' : 'free_assignment', user.plan, stamp, stamp).run();
  const row = await getPostRow(env, id);
  return ctx.json({ post: await serializePost(env, row, user.id) }, 201);
}

async function editPost(request, env, ctx, id) {
  const user = await requireAdult(ctx, request, env, { write: true });
  const row = await getPostRow(env, id);
  if (!row || row.user_id !== user.id || row.status === 'removed') throw new ctx.HttpError(404, 'Post not found.');
  const body = await ctx.readJson();
  let text = row.body || '';
  if (body.body !== undefined) {
    try { text = cleanText(body.body, row.kind === 'text' ? 1000 : 280, { field: row.kind === 'text' ? 'Post' : 'Caption' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
    if (row.kind === 'text' && !text) throw new ctx.HttpError(400, 'Write a message before posting.');
  }
  let visibility = row.visibility;
  if (body.visibility !== undefined) {
    if (!['public', 'followers'].includes(body.visibility)) throw new ctx.HttpError(400, 'Visibility must be public or followers.');
    visibility = body.visibility;
  }
  const stamp = isoNow();
  await env.DB.prepare('UPDATE posts SET body = ?, visibility = ?, updated_at = ?, edited_at = ? WHERE id = ?').bind(text, visibility, stamp, stamp, id).run();
  const fresh = await getPostRow(env, id);
  return ctx.json({ post: await serializePost(env, fresh, user.id) });
}

async function deletePost(request, env, ctx, id) {
  const user = await requireAdult(ctx, request, env);
  const row = await getPostRow(env, id);
  if (!row || row.user_id !== user.id) throw new ctx.HttpError(404, 'Post not found.');
  await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(id).run();
  return ctx.json({ ok: true });
}

async function reactToPost(request, env, ctx, id) {
  const user = await requireAdult(ctx, request, env, { write: true });
  await subjectLimit(env, ctx.HttpError, `u:react:${user.id}`, 120, 3600);
  const body = await ctx.readJson();
  if (!REACTIONS.includes(body.reaction)) throw new ctx.HttpError(400, 'Choose a valid reaction.');
  const post = await getPostRow(env, id);
  if (!post || !(await canViewPost(env, post, user.id))) throw new ctx.HttpError(404, 'Post not found.');
  const existing = await env.DB.prepare('SELECT reaction FROM reactions WHERE post_id = ? AND user_id = ?').bind(id, user.id).first();
  if (existing && existing.reaction === body.reaction) {
    await env.DB.prepare('DELETE FROM reactions WHERE post_id = ? AND user_id = ?').bind(id, user.id).run();
  } else {
    await env.DB.prepare(
      `INSERT INTO reactions (post_id, user_id, reaction, created_at) VALUES (?, ?, ?, ?)
       ON CONFLICT(post_id, user_id) DO UPDATE SET reaction = excluded.reaction`
    ).bind(id, user.id, body.reaction, isoNow()).run();
  }
  const rc = await env.DB.prepare('SELECT reaction, COUNT(*) AS c FROM reactions WHERE post_id = ? GROUP BY reaction').bind(id).all();
  const counts = reactionCountsBase();
  for (const r of rc.results || []) { if (REACTIONS.includes(r.reaction)) counts[r.reaction] = r.c; counts.total += r.c; }
  const mine = await env.DB.prepare('SELECT reaction FROM reactions WHERE post_id = ? AND user_id = ?').bind(id, user.id).first();
  return ctx.json({ reactionCounts: counts, myReaction: mine ? mine.reaction : null });
}

async function listComments(request, env, ctx, url, postId) {
  const user = await requireAdult(ctx, request, env);
  const post = await getPostRow(env, postId);
  if (!post || !(await canViewPost(env, post, user.id))) throw new ctx.HttpError(404, 'Post not found.');
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
  const res = await env.DB.prepare("SELECT * FROM comments WHERE post_id = ? AND status = 'visible' ORDER BY created_at ASC, id ASC").bind(postId).all();
  const blockedCache = new Map();
  const filtered = [];
  for (const c of res.results || []) {
    if (c.user_id !== user.id) {
      if (!blockedCache.has(c.user_id)) blockedCache.set(c.user_id, await isBlockedBetween(env, user.id, c.user_id));
      if (blockedCache.get(c.user_id)) continue;
    }
    filtered.push(c);
  }
  const total = filtered.length;
  const slice = filtered.slice((page - 1) * limit, page * limit);
  const comments = [];
  for (const c of slice) {
    const author = await authorCard(env, c.user_id);
    comments.push({
      id: c.id, postId: c.post_id, parentId: c.parent_id || null, body: c.body,
      createdAt: c.created_at, updatedAt: c.updated_at, editedAt: c.edited_at || null, isEdited: !!c.edited_at,
      author, isMine: c.user_id === user.id, canDelete: c.user_id === user.id,
    });
  }
  return ctx.json({ comments, page, limit, total, hasMore: page * limit < total });
}

async function createComment(request, env, ctx, postId) {
  const user = await requireAdult(ctx, request, env, { write: true });
  await subjectLimit(env, ctx.HttpError, `u:comment:${user.id}`, 30, 3600);
  const body = await ctx.readJson();
  let text;
  try { text = cleanText(body.body, 500, { field: 'Comment' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  if (!text) throw new ctx.HttpError(400, 'Write a comment first.');
  const post = await getPostRow(env, postId);
  if (!post || !(await canViewPost(env, post, user.id))) throw new ctx.HttpError(404, 'Post not found.');
  let parentId = null;
  if (body.parentId) {
    const parent = await env.DB.prepare("SELECT * FROM comments WHERE id = ? AND post_id = ? AND status = 'visible'").bind(String(body.parentId), postId).first();
    if (!parent) throw new ctx.HttpError(400, 'That comment is no longer available.');
    parentId = parent.parent_id || parent.id;
  }
  const id = ctx.newId('c');
  const stamp = isoNow();
  await env.DB.prepare('INSERT INTO comments (id, post_id, user_id, parent_id, body, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, \'visible\', ?, ?)').bind(id, postId, user.id, parentId, text, stamp, stamp).run();
  const author = await authorCard(env, user.id);
  return ctx.json({
    comment: { id, postId, parentId, body: text, createdAt: stamp, updatedAt: stamp, editedAt: null, isEdited: false, author, isMine: true, canDelete: true },
  }, 201);
}

async function deleteComment(request, env, ctx, id) {
  const user = await requireAdult(ctx, request, env);
  const row = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(id).first();
  if (!row || row.user_id !== user.id) throw new ctx.HttpError(404, 'Comment not found.');
  await env.DB.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
  return ctx.json({ ok: true });
}

/* ================= Reports and public profiles ================= */

async function createReport(request, env, ctx) {
  const user = await requireAdult(ctx, request, env);
  await ctx.rateLimit(request, env, 'report', 60, 86400);
  await subjectLimit(env, ctx.HttpError, `u:report:${user.id}`, 20, 86400);
  const body = await ctx.readJson();
  const targetType = body.targetType;
  const targetId = String(body.targetId || '');
  const reason = body.reason;
  if (!['post', 'comment', 'user', 'leaderboard'].includes(targetType)) throw new ctx.HttpError(400, 'Choose a valid report type.');
  if (!REPORT_REASONS.includes(reason)) throw new ctx.HttpError(400, 'Choose a reason for the report.');
  if (!targetId) throw new ctx.HttpError(400, 'Choose what to report.');
  let details = '';
  try { details = cleanText(body.details || '', 500, { field: 'Details' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  let targetUserId = null;
  if (targetType === 'post') {
    const row = await getPostRow(env, targetId);
    if (!row || !(await canViewPost(env, row, user.id))) throw new ctx.HttpError(404, 'That post was not found.');
    targetUserId = row.user_id;
  } else if (targetType === 'comment') {
    const row = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(targetId).first();
    const post = row && row.status === 'visible' ? await getPostRow(env, row.post_id) : null;
    if (!row || !post || !(await canViewPost(env, post, user.id))) throw new ctx.HttpError(404, 'That comment was not found.');
    targetUserId = row.user_id;
  } else {
    const row = await env.DB.prepare('SELECT id FROM users WHERE id = ?').bind(targetId).first();
    if (!row) throw new ctx.HttpError(404, 'That member was not found.');
    targetUserId = targetId;
    if (targetType === 'leaderboard') {
      const p = await getProfileRow(env, targetId);
      if (!p || !p.leaderboard_opt_in) throw new ctx.HttpError(404, 'That leaderboard entry was not found.');
    }
  }
  if (targetUserId === user.id) throw new ctx.HttpError(400, 'You cannot report your own content.');
  const dup = await env.DB.prepare("SELECT id FROM reports WHERE reporter_id = ? AND target_type = ? AND target_id = ? AND status = 'open' LIMIT 1").bind(user.id, targetType, targetId).first();
  if (dup) throw new ctx.HttpError(409, 'You already reported this.');
  const id = ctx.newId('r');
  const stamp = isoNow();
  await env.DB.prepare(
    `INSERT INTO reports (id, reporter_id, target_type, target_id, target_user_id, reason, details, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)`
  ).bind(id, user.id, targetType, targetId, targetUserId, reason, details, stamp, stamp).run();
  if (targetType === 'post' || targetType === 'comment') {
    const countRow = await env.DB.prepare("SELECT COUNT(*) AS c FROM reports WHERE target_type = ? AND target_id = ? AND status = 'open'").bind(targetType, targetId).first();
    if (countRow && countRow.c >= 3) {
      if (targetType === 'post') await env.DB.prepare("UPDATE posts SET status = 'hidden', updated_at = ? WHERE id = ? AND status = 'visible'").bind(stamp, targetId).run();
      else await env.DB.prepare("UPDATE comments SET status = 'hidden', updated_at = ? WHERE id = ? AND status = 'visible'").bind(stamp, targetId).run();
    }
  }
  return ctx.json({ id, status: 'open' }, 201);
}

async function myReports(request, env, ctx) {
  const user = await requireAdult(ctx, request, env);
  const rows = await env.DB.prepare('SELECT * FROM reports WHERE reporter_id = ? ORDER BY created_at DESC LIMIT 100').bind(user.id).all();
  return ctx.json({
    reports: (rows.results || []).map((r) => ({
      id: r.id, targetType: r.target_type, targetId: r.target_id, reason: r.reason, details: r.details,
      status: r.status, createdAt: r.created_at, updatedAt: r.updated_at, resolvedAt: r.resolved_at || null, resolutionNote: r.resolution_note || null,
    })),
  });
}

async function publicProfile(request, env, ctx, targetId) {
  const viewer = await requireAdult(ctx, request, env);
  const target = await env.DB.prepare('SELECT id, account_status FROM users WHERE id = ?').bind(targetId).first();
  if (!target) throw new ctx.HttpError(404, 'Member not found.');
  const isMe = viewer.id === targetId;
  const prof = await getProfileRow(env, targetId);
  const displayName = (prof && prof.display_name) || 'WiAstro Member';
  const avatar = (prof && prof.avatar) || 'spark';
  const blocked = !isMe && await isBlockedBetween(env, viewer.id, targetId);
  const fStatus = isMe ? null : await followStatus(env, viewer.id, targetId);
  const isFollowing = fStatus === 'accepted';
  const privateProfile = !isMe && (!prof || !prof.public_profile) && !isFollowing;
  if (blocked || privateProfile) {
    return ctx.json({
      profile: {
        id: targetId, displayName, avatar, bio: '', publicProfile: false, leaderboardOptIn: false, leaderboardAnonymous: false,
        createdAt: null, followerCount: 0, followingCount: 0, isFollowing: false, followStatus: blocked ? null : fStatus,
        isBlocked: blocked, isMe: false, isPrivate: true,
      },
      posts: [], badges: [],
    });
  }
  const followerCount = await env.DB.prepare("SELECT COUNT(*) AS c FROM follows WHERE following_id = ? AND status = 'accepted'").bind(targetId).first();
  const followingCount = await env.DB.prepare("SELECT COUNT(*) AS c FROM follows WHERE follower_id = ? AND status = 'accepted'").bind(targetId).first();
  const visSql = isMe
    ? "p.status = 'visible' AND u.account_status = 'active'"
    : isFollowing
      ? "p.status = 'visible' AND u.account_status = 'active' AND p.visibility IN ('public', 'followers')"
      : "p.status = 'visible' AND u.account_status = 'active' AND p.visibility = 'public'";
  const rows = await env.DB.prepare(
    `SELECT p.*, u.account_status FROM posts p JOIN users u ON u.id = p.user_id WHERE p.user_id = ? AND ${visSql} ORDER BY p.created_at DESC, p.id DESC LIMIT 30`
  ).bind(targetId).all();
  const posts = [];
  for (const row of rows.results || []) posts.push(await serializePost(env, row, viewer.id));
  const badgeRows = await env.DB.prepare('SELECT badge, board, period, period_key, earned_at FROM leaderboard_badges WHERE user_id = ? ORDER BY earned_at DESC LIMIT 20').bind(targetId).all();
  const badges = (badgeRows.results || []).map((b) => ({
    badge: b.badge, label: b.badge === 'gold' ? 'Gold leaderboard badge' : b.badge === 'silver' ? 'Silver leaderboard badge' : 'Bronze leaderboard badge',
    board: b.board, period: b.period, periodKey: b.period_key, earnedAt: b.earned_at,
  }));
  return ctx.json({
    profile: {
      id: targetId, displayName, avatar, bio: (prof && prof.bio) || '', publicProfile: !!(prof && prof.public_profile),
      leaderboardOptIn: !!(prof && prof.leaderboard_opt_in), leaderboardAnonymous: !!(prof && prof.leaderboard_anonymous),
      createdAt: (prof && prof.created_at) || null,
      followerCount: followerCount ? followerCount.c : 0, followingCount: followingCount ? followingCount.c : 0,
      isFollowing, followStatus: fStatus, isBlocked: false, isMe, isPrivate: false,
    },
    posts, badges,
  });
}

/* ================= Admin moderation ================= */

async function notifyModeration(ctx, env, userId, actionLabel, reason) {
  if (!userId) return;
  try {
    if (!ctx.emailConfigured(env)) return;
    const target = await env.DB.prepare('SELECT name, email FROM users WHERE id = ?').bind(userId).first();
    if (!target || !target.email) return;
    const sent = await ctx.sendEmail(env, { to: target.email, ...moderationMessage(target.name, actionLabel, reason) });
    if (ctx.trackEmail) await ctx.trackEmail(env, 'moderation', sent);
  } catch (e) { /* notification failure must not block moderation */ }
}

async function logModeration(env, ctx, { moderatorId, action, targetType, targetId, targetUserId, reason, note }) {
  await env.DB.prepare(
    'INSERT INTO moderation_actions (moderator_id, action, target_type, target_id, target_user_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(moderatorId, action, targetType || null, targetId || null, targetUserId || null, reason || null, note || null, isoNow()).run();
}

async function applyUserAction(env, ctx, admin, target, action, reason, note) {
  if (!target) throw new ctx.HttpError(404, 'Member not found.');
  if (target.id === admin.id && ['restrict_user', 'suspend_user'].includes(action)) throw new ctx.HttpError(400, 'You cannot restrict your own account.');
  const stamp = isoNow();
  if (action === 'restrict_user') {
    await env.DB.prepare('UPDATE users SET community_suspended = 1, community_suspended_at = ?, community_suspended_reason = ?, updated_at = ? WHERE id = ?').bind(stamp, reason, stamp, target.id).run();
    await notifyModeration(ctx, env, target.id, 'Community posting restricted', reason);
  } else if (action === 'unrestrict_user') {
    await env.DB.prepare('UPDATE users SET community_suspended = 0, community_suspended_at = NULL, community_suspended_reason = NULL, updated_at = ? WHERE id = ?').bind(stamp, target.id).run();
  } else if (action === 'suspend_user') {
    await env.DB.prepare("UPDATE users SET account_status = 'suspended', updated_at = ? WHERE id = ?").bind(stamp, target.id).run();
    await env.DB.prepare("UPDATE posts SET status = 'hidden', updated_at = ? WHERE user_id = ? AND status = 'visible'").bind(stamp, target.id).run();
    await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(target.id).run();
    await notifyModeration(ctx, env, target.id, 'Account suspended', reason);
  } else if (action === 'unsuspend_user') {
    await env.DB.prepare("UPDATE users SET account_status = 'active', updated_at = ? WHERE id = ?").bind(stamp, target.id).run();
  } else {
    throw new ctx.HttpError(400, 'Choose a valid moderation action.');
  }
  const fresh = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(target.id).first();
  return fresh;
}

function reportDto(r) {
  return {
    id: r.id, targetType: r.target_type, targetId: r.target_id, targetUserId: r.target_user_id || null,
    reason: r.reason, details: r.details || '', status: r.status, createdAt: r.created_at, updatedAt: r.updated_at,
    resolvedAt: r.resolved_at || null, resolutionNote: r.resolution_note || null,
  };
}

async function adminReportPreview(env, r) {
  if (r.target_type === 'post') {
    const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(r.target_id).first();
    if (!row) return { kind: 'post', text: '(deleted post)', authorDisplayName: null, authorId: null, status: 'deleted', createdAt: null };
    const author = await authorCard(env, row.user_id);
    return { kind: 'post', text: (row.body || `[${row.kind} share]`).slice(0, 500), authorDisplayName: author.displayName, authorId: row.user_id, status: row.status, createdAt: row.created_at };
  }
  if (r.target_type === 'comment') {
    const row = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(r.target_id).first();
    if (!row) return { kind: 'comment', text: '(deleted comment)', authorDisplayName: null, authorId: null, status: 'deleted', createdAt: null };
    const author = await authorCard(env, row.user_id);
    return { kind: 'comment', text: (row.body || '').slice(0, 500), authorDisplayName: author.displayName, authorId: row.user_id, status: row.status, createdAt: row.created_at };
  }
  if (r.target_type === 'leaderboard') {
    return { kind: 'leaderboard', text: 'Reported leaderboard result', authorDisplayName: null, authorId: r.target_id, status: 'n/a', createdAt: null };
  }
  return { kind: 'user', text: 'Reported member profile', authorDisplayName: null, authorId: r.target_id, status: 'n/a', createdAt: null };
}

async function adminReports(request, env, ctx, url) {
  await ctx.requireAdmin(request, env);
  const status = url.searchParams.get('status') || 'open';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
  const where = status === 'all' ? '' : 'WHERE r.status = ?';
  const params = status === 'all' ? [] : [status];
  const totalRow = await env.DB.prepare(`SELECT COUNT(*) AS c FROM reports r ${where}`).bind(...params).first();
  const total = totalRow ? totalRow.c : 0;
  const rows = await env.DB.prepare(
    `SELECT r.*, ru.email AS reporter_email, tu.name AS target_name, tu.email AS target_email, tu.account_status AS target_account_status,
            tu.community_suspended AS target_community_suspended, tu.age_confirmed AS target_age_confirmed
     FROM reports r
     LEFT JOIN users ru ON ru.id = r.reporter_id
     LEFT JOIN users tu ON tu.id = r.target_user_id
     ${where}
     ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?`
  ).bind(...params, limit, (page - 1) * limit).all();
  const reports = [];
  for (const r of rows.results || []) {
    reports.push({
      ...reportDto(r),
      reporter: r.reporter_email ? { email: r.reporter_email } : null,
      targetUser: r.target_user_id ? {
        id: r.target_user_id, name: r.target_name || null, email: r.target_email || null,
        accountStatus: r.target_account_status || 'deleted', communitySuspended: !!r.target_community_suspended, ageConfirmed: !!r.target_age_confirmed,
      } : null,
      preview: await adminReportPreview(env, r),
    });
  }
  return ctx.json({ reports, page, limit, total, hasMore: page * limit < total });
}

async function adminActions(request, env, ctx, url) {
  await ctx.requireAdmin(request, env);
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(url.searchParams.get('limit') || '30', 10) || 30));
  const totalRow = await env.DB.prepare('SELECT COUNT(*) AS c FROM moderation_actions').first();
  const total = totalRow ? totalRow.c : 0;
  const rows = await env.DB.prepare(
    `SELECT a.*, m.name AS moderator_name, m.email AS moderator_email
     FROM moderation_actions a LEFT JOIN users m ON m.id = a.moderator_id
     ORDER BY a.created_at DESC, a.id DESC LIMIT ? OFFSET ?`
  ).bind(limit, (page - 1) * limit).all();
  return ctx.json({
    actions: (rows.results || []).map((a) => ({
      id: a.id,
      moderator: a.moderator_email ? { name: a.moderator_name || null, email: a.moderator_email } : null,
      action: a.action, targetType: a.target_type || null, targetId: a.target_id || null, targetUserId: a.target_user_id || null,
      reason: a.reason || null, note: a.note || null, createdAt: a.created_at,
    })),
    page, limit, total, hasMore: page * limit < total,
  });
}

const REPORT_ACTIONS = ['dismiss', 'remove_content', 'restrict_user', 'unrestrict_user', 'suspend_user', 'unsuspend_user'];

async function adminActOnReport(request, env, ctx, reportId) {
  const { user: admin } = await ctx.requireAdmin(request, env);
  const body = await ctx.readJson();
  const action = body.action;
  if (!REPORT_ACTIONS.includes(action)) throw new ctx.HttpError(400, 'Choose a valid moderation action.');
  const report = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(reportId).first();
  if (!report) throw new ctx.HttpError(404, 'Report not found.');
  if (!['open', 'hidden'].includes(report.status)) throw new ctx.HttpError(409, 'This report is already closed.');
  let note = '';
  try { note = cleanText(body.note || '', 500, { field: 'Note' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  let reason = report.reason;
  if (body.reason) {
    try { reason = cleanText(body.reason, 200, { field: 'Reason' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  }
  const stamp = isoNow();
  let targetUserId = report.target_user_id || null;

  if (action === 'remove_content') {
    if (!['post', 'comment'].includes(report.target_type)) throw new ctx.HttpError(400, 'Remove content is only for posts or comments.');
    if (report.target_type === 'post') {
      const row = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(report.target_id).first();
      if (!row) throw new ctx.HttpError(404, 'That content was already deleted.');
      targetUserId = targetUserId || row.user_id;
      await env.DB.prepare("UPDATE posts SET status = 'removed', removed_at = ?, removed_by = ?, updated_at = ? WHERE id = ?").bind(stamp, admin.id, stamp, report.target_id).run();
    } else {
      const row = await env.DB.prepare('SELECT * FROM comments WHERE id = ?').bind(report.target_id).first();
      if (!row) throw new ctx.HttpError(404, 'That content was already deleted.');
      targetUserId = targetUserId || row.user_id;
      await env.DB.prepare("UPDATE comments SET status = 'removed', updated_at = ? WHERE id = ?").bind(stamp, report.target_id).run();
    }
    await notifyModeration(ctx, env, targetUserId, 'Content removed', reason);
  } else if (['restrict_user', 'unrestrict_user', 'suspend_user', 'unsuspend_user'].includes(action)) {
    if (!targetUserId) throw new ctx.HttpError(400, 'No member is attached to this report.');
    const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(targetUserId).first();
    await applyUserAction(env, ctx, admin, target, action, reason, note);
  }

  const status = action === 'dismiss' ? 'dismissed' : 'resolved';
  await env.DB.prepare('UPDATE reports SET status = ?, updated_at = ?, resolved_at = ?, resolved_by = ?, resolution_note = ? WHERE id = ?').bind(status, stamp, stamp, admin.id, note || reason, reportId).run();
  if (['post', 'comment'].includes(report.target_type) && ['dismiss', 'restrict_user', 'suspend_user', 'unsuspend_user'].includes(action)) {
    const remaining = await env.DB.prepare("SELECT COUNT(*) AS c FROM reports WHERE target_type = ? AND target_id = ? AND status = 'open'").bind(report.target_type, report.target_id).first();
    if (remaining && remaining.c === 0) {
      if (report.target_type === 'post') await env.DB.prepare("UPDATE posts SET status = 'visible', updated_at = ? WHERE id = ? AND status = 'hidden'").bind(stamp, report.target_id).run();
      else await env.DB.prepare("UPDATE comments SET status = 'visible', updated_at = ? WHERE id = ? AND status = 'hidden'").bind(stamp, report.target_id).run();
    }
  }
  await logModeration(env, ctx, { moderatorId: admin.id, action, targetType: report.target_type, targetId: report.target_id, targetUserId, reason, note });
  const fresh = await env.DB.prepare('SELECT * FROM reports WHERE id = ?').bind(reportId).first();
  return ctx.json({ report: reportDto(fresh), action });
}

async function adminActOnUser(request, env, ctx, userId) {
  const { user: admin } = await ctx.requireAdmin(request, env);
  const body = await ctx.readJson();
  const action = body.action;
  if (!['restrict_user', 'unrestrict_user', 'suspend_user', 'unsuspend_user'].includes(action)) throw new ctx.HttpError(400, 'Choose a valid moderation action.');
  const target = await env.DB.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
  if (!target) throw new ctx.HttpError(404, 'Member not found.');
  const reason = body.reason ? cleanText(body.reason, 200, { field: 'Reason' }) : 'Community guidelines concern.';
  let note = '';
  try { note = cleanText(body.note || '', 500, { field: 'Note' }); } catch (e) { throw new ctx.HttpError(400, e.message); }
  const fresh = await applyUserAction(env, ctx, admin, target, action, reason, note);
  await logModeration(env, ctx, { moderatorId: admin.id, action, targetType: 'user', targetId: userId, targetUserId: userId, reason, note });
  return ctx.json({ user: ctx.publicUser(fresh), action });
}

/* ================= Account cleanup and export ================= */

export async function cleanupUserCommunity(env, userId) {
  // Reports attached to this member or their content go first, then content.
  await env.DB.prepare('DELETE FROM reports WHERE target_user_id = ?').bind(userId).run();
  await env.DB.prepare('UPDATE reports SET reporter_id = NULL WHERE reporter_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM posts WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM comments WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM reactions WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? OR following_id = ?').bind(userId, userId).run();
  await env.DB.prepare('DELETE FROM blocks WHERE blocker_id = ? OR blocked_id = ?').bind(userId, userId).run();
  await env.DB.prepare('DELETE FROM profiles WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM leaderboard_badges WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM leaderboard_snapshots WHERE user_id = ?').bind(userId).run();
  await env.DB.prepare('DELETE FROM ranked_sessions WHERE user_id = ?').bind(userId).run();
}

export async function buildAccountExport(env, user) {
  const profile = await getProfileRow(env, user.id);
  const postRows = await env.DB.prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all();
  const commentRows = await env.DB.prepare('SELECT * FROM comments WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all();
  const reportRows = await env.DB.prepare('SELECT * FROM reports WHERE reporter_id = ? ORDER BY created_at DESC').bind(user.id).all();
  const reactionRows = await env.DB.prepare('SELECT post_id, reaction, created_at FROM reactions WHERE user_id = ? ORDER BY created_at DESC').bind(user.id).all();
  const followingRows = await env.DB.prepare('SELECT following_id, status, created_at FROM follows WHERE follower_id = ? ORDER BY created_at DESC').bind(user.id).all();
  const blockRows = await env.DB.prepare('SELECT blocked_id, created_at FROM blocks WHERE blocker_id = ?').bind(user.id).all();
  const rankedRows = await env.DB.prepare('SELECT game_name, skill, level, score, ranked_points, accuracy, correct, total, session_date, suspicious, suspicion_reason FROM ranked_sessions WHERE user_id = ? ORDER BY session_date DESC').bind(user.id).all();
  const badgeRows = await env.DB.prepare('SELECT badge, board, period, period_key, earned_at FROM leaderboard_badges WHERE user_id = ?').bind(user.id).all();
  return {
    consents: {
      ageConfirmed: !!user.age_confirmed,
      ageConfirmedAt: user.age_confirmed_at || null,
      ageMethod: user.age_method || null,
      termsVersion: user.terms_version || null,
      termsAcceptedAt: user.terms_accepted_at || null,
      privacyVersion: user.privacy_version || null,
      privacyAcceptedAt: user.privacy_accepted_at || null,
      marketingPermission: !!(profile && profile.marketing_permission),
      marketingConsentAt: (profile && profile.marketing_consent_at) || null,
    },
    community: {
      profile: profile ? profileDto(profile) : null,
      posts: (postRows.results || []).map((p) => ({ id: p.id, kind: p.kind, body: p.body, payload: postPayload(p), visibility: p.visibility, status: p.status, ownershipBasis: p.ownership_basis, planAtPublish: p.plan_at_publish, createdAt: p.created_at, updatedAt: p.updated_at, editedAt: p.edited_at || null })),
      comments: (commentRows.results || []).map((c) => ({ id: c.id, postId: c.post_id, parentId: c.parent_id || null, body: c.body, status: c.status, createdAt: c.created_at })),
      reports: (reportRows.results || []).map((r) => reportDto(r)),
      reactions: (reactionRows.results || []).map((r) => ({ postId: r.post_id, reaction: r.reaction, createdAt: r.created_at })),
      following: (followingRows.results || []).map((f) => ({ userId: f.following_id, status: f.status, createdAt: f.created_at })),
      blockedUserIds: (blockRows.results || []).map((b) => ({ id: b.blocked_id, blockedAt: b.created_at })),
    },
    leaderboard: {
      rankedSessions: (rankedRows.results || []).map((r) => ({
        gameName: r.game_name, skill: r.skill, level: r.level, score: r.score, rankedPoints: r.ranked_points,
        accuracy: r.accuracy, correct: r.correct, total: r.total, date: r.session_date, hiddenForReview: !!r.suspicious,
      })),
      badges: (badgeRows.results || []).map((b) => ({ badge: b.badge, board: b.board, period: b.period, periodKey: b.period_key, earnedAt: b.earned_at })),
    },
  };
}

/* ================= Router ================= */

export async function handlePhase9(request, env, ctx) {
  const { path, method, url } = ctx;

  if (path === '/api/age/confirm' && method === 'POST') return confirmAge(request, env, ctx);

  if (path === '/api/leaderboards' && method === 'GET') return getLeaderboard(request, env, ctx, url);

  // Community routes
  if (path === '/api/community/profile' && method === 'GET') {
    const user = await requireAdult(ctx, request, env);
    return ctx.json({ profile: profileDto(await ensureProfile(env, user.id)) });
  }
  if (path === '/api/community/profile' && method === 'PATCH') return updateProfile(request, env, ctx);
  if (path === '/api/community/feed' && method === 'GET') return feedView(request, env, ctx, url);
  if (path === '/api/community/share-options' && method === 'GET') {
    const user = await requireAdult(ctx, request, env);
    return ctx.json(await buildShareOptions(env, user));
  }
  if (path === '/api/community/posts' && method === 'POST') return createPost(request, env, ctx);
  let m = path.match(/^\/api\/community\/posts\/([A-Za-z0-9_]+)$/);
  if (m && method === 'PATCH') return editPost(request, env, ctx, m[1]);
  if (m && method === 'DELETE') return deletePost(request, env, ctx, m[1]);
  m = path.match(/^\/api\/community\/posts\/([A-Za-z0-9_]+)\/react$/);
  if (m && method === 'POST') return reactToPost(request, env, ctx, m[1]);
  m = path.match(/^\/api\/community\/posts\/([A-Za-z0-9_]+)\/comments$/);
  if (m && method === 'GET') return listComments(request, env, ctx, url, m[1]);
  if (m && method === 'POST') return createComment(request, env, ctx, m[1]);
  m = path.match(/^\/api\/community\/comments\/([A-Za-z0-9_]+)$/);
  if (m && method === 'DELETE') return deleteComment(request, env, ctx, m[1]);
  if (path === '/api/community/my-reports' && method === 'GET') return myReports(request, env, ctx);
  if (path === '/api/community/reports' && method === 'POST') return createReport(request, env, ctx);
  if (path === '/api/community/follow-requests' && method === 'GET') {
    const user = await requireAdult(ctx, request, env);
    const rows = await env.DB.prepare("SELECT follower_id, created_at FROM follows WHERE following_id = ? AND status = 'pending' ORDER BY created_at DESC LIMIT 100").bind(user.id).all();
    const requests = [];
    for (const r of rows.results || []) {
      const p = await getProfileRow(env, r.follower_id);
      requests.push({ user: { id: r.follower_id, displayName: (p && p.display_name) || 'WiAstro Member', avatar: (p && p.avatar) || 'spark' }, createdAt: r.created_at });
    }
    return ctx.json({ requests });
  }
  m = path.match(/^\/api\/community\/follow-requests\/([A-Za-z0-9_]+)$/);
  if (m && method === 'POST') {
    const user = await requireAdult(ctx, request, env, { write: true });
    const body = await ctx.readJson();
    if (typeof body.accept !== 'boolean') throw new ctx.HttpError(400, 'accept must be true or false.');
    const row = await env.DB.prepare("SELECT * FROM follows WHERE follower_id = ? AND following_id = ? AND status = 'pending'").bind(m[1], user.id).first();
    if (!row) throw new ctx.HttpError(404, 'Follow request not found.');
    if (body.accept) {
      await env.DB.prepare("UPDATE follows SET status = 'accepted', updated_at = ? WHERE follower_id = ? AND following_id = ?").bind(isoNow(), m[1], user.id).run();
      return ctx.json({ status: 'accepted' });
    }
    await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND following_id = ?').bind(m[1], user.id).run();
    return ctx.json({ status: 'rejected' });
  }
  m = path.match(/^\/api\/community\/follow\/([A-Za-z0-9_]+)$/);
  if (m && method === 'POST') return followUser(request, env, ctx, m[1]);
  if (m && method === 'DELETE') return unfollowUser(request, env, ctx, m[1]);
  m = path.match(/^\/api\/community\/block\/([A-Za-z0-9_]+)$/);
  if (m && method === 'POST') return blockUser(request, env, ctx, m[1]);
  if (m && method === 'DELETE') return unblockUser(request, env, ctx, m[1]);
  if (path === '/api/community/blocked' && method === 'GET') {
    const user = await requireAdult(ctx, request, env);
    const rows = await env.DB.prepare('SELECT blocked_id, created_at FROM blocks WHERE blocker_id = ? ORDER BY created_at DESC').bind(user.id).all();
    const users = [];
    for (const r of rows.results || []) {
      const p = await getProfileRow(env, r.blocked_id);
      users.push({ id: r.blocked_id, displayName: (p && p.display_name) || 'WiAstro Member', avatar: (p && p.avatar) || 'spark', blockedAt: r.created_at });
    }
    return ctx.json({ users });
  }
  m = path.match(/^\/api\/community\/users\/([A-Za-z0-9_]+)$/);
  if (m && method === 'GET') return publicProfile(request, env, ctx, m[1]);

  // Admin moderation
  if (path === '/api/admin/moderation' && method === 'GET') return adminReports(request, env, ctx, url);
  if (path === '/api/admin/moderation/actions' && method === 'GET') return adminActions(request, env, ctx, url);
  m = path.match(/^\/api\/admin\/moderation\/reports\/([A-Za-z0-9_]+)$/);
  if (m && method === 'POST') return adminActOnReport(request, env, ctx, m[1]);
  m = path.match(/^\/api\/admin\/moderation\/users\/([A-Za-z0-9_]+)$/);
  if (m && method === 'POST') return adminActOnUser(request, env, ctx, m[1]);

  return null;
}
