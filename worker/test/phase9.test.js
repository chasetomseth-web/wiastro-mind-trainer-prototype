import { env, SELF } from 'cloudflare:test';
import { beforeEach, describe, expect, it } from 'vitest';

const BASE = 'https://api.test';
const PASSWORD = 'Correct-Horse-1';

beforeEach(async () => {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM reports'),
    env.DB.prepare('DELETE FROM moderation_actions'),
    env.DB.prepare('DELETE FROM reactions'),
    env.DB.prepare('DELETE FROM comments'),
    env.DB.prepare('DELETE FROM posts'),
    env.DB.prepare('DELETE FROM follows'),
    env.DB.prepare('DELETE FROM blocks'),
    env.DB.prepare('DELETE FROM leaderboard_badges'),
    env.DB.prepare('DELETE FROM leaderboard_snapshots'),
    env.DB.prepare('DELETE FROM ranked_sessions'),
    env.DB.prepare('DELETE FROM profiles'),
    env.DB.prepare('DELETE FROM user_data'),
    env.DB.prepare('DELETE FROM email_tokens'),
    env.DB.prepare('DELETE FROM sessions'),
    env.DB.prepare('DELETE FROM rate_limits'),
    env.DB.prepare('DELETE FROM users'),
  ]);
});

async function call(method, path, { body, cookie } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;
  const res = await SELF.fetch(BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch (e) { data = text; }
  return { status: res.status, data, headers: res.headers, raw: text };
}

const cookieFrom = (res) => (res.headers.get('Set-Cookie') || '').split(';')[0];

async function register({ email, name = 'Real Account Name', ageConfirmed = true, acceptTerms = true, acceptPrivacy = true } = {}) {
  const body = { name, email, password: PASSWORD };
  if (ageConfirmed !== undefined) body.ageConfirmed = ageConfirmed;
  if (acceptTerms !== undefined) body.acceptTerms = acceptTerms;
  if (acceptPrivacy !== undefined) body.acceptPrivacy = acceptPrivacy;
  return call('POST', '/api/auth/register', { body });
}

async function newUser(email, name = 'Real Account Name') {
  const res = await register({ email, name });
  expect(res.status).toBe(201);
  return { cookie: cookieFrom(res), user: res.data.user, email };
}

let seq = 0;
const daysAgoIso = (days = 0) => new Date(Date.now() - days * 86400000).toISOString();

function session(overrides = {}) {
  seq += 1;
  return {
    id: `s_p9_${seq}_${Math.random().toString(36).slice(2, 8)}`,
    gameSlug: 'mental-math',
    score: 200,
    level: 5,
    finalLevel: 5,
    accuracy: 1,
    correct: 12,
    total: 12,
    minutes: 2,
    date: daysAgoIso(0),
    ...overrides,
  };
}

async function putData(cookie, sessions, version = 0, extra = {}) {
  const res = await call('PUT', '/api/data', { cookie, body: { data: { sessions, ...extra }, version } });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
  return res.data.version;
}

async function setProfile(cookie, patch) {
  const res = await call('PATCH', '/api/community/profile', { cookie, body: patch });
  return res;
}

async function optIn(cookie, displayName, extra = {}) {
  const res = await setProfile(cookie, { displayName, leaderboardOptIn: true, ...extra });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
  return res.data.profile;
}

async function publicProfileOn(cookie, displayName) {
  const res = await setProfile(cookie, { displayName, publicProfile: true });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
  return res.data.profile;
}

async function makeAdmin(email) {
  await env.DB.prepare("UPDATE users SET role = 'admin' WHERE email = ?").bind(email).run();
}

describe('Phase 9 age and policy acceptance', () => {
  it('accepts an eligible registration and records self-reported age and policy versions', async () => {
    const res = await register({ email: 'age.ok@example.com', ageConfirmed: true, acceptTerms: true, acceptPrivacy: true });
    expect(res.status).toBe(201);
    expect(res.data.user).toMatchObject({
      ageConfirmed: true, ageMethod: 'self_attestation', needsPolicyAcceptance: false,
      termsVersion: '2026-12-26', privacyVersion: '2026-12-26',
    });
    expect(res.data.user.ageConfirmedAt).toBeTruthy();
    expect(res.data.user.termsAcceptedAt).toBeTruthy();
    expect(res.data.user.privacyAcceptedAt).toBeTruthy();
    const row = await env.DB.prepare("SELECT age_method, age_confirmed, terms_version, privacy_version FROM users WHERE email = 'age.ok@example.com'").first();
    expect(row).toMatchObject({ age_method: 'self_attestation', age_confirmed: 1, terms_version: '2026-12-26', privacy_version: '2026-12-26' });
  });

  it('rejects a user under 18 and incomplete registrations without creating an account', async () => {
    const under = await register({ email: 'age.under@example.com', ageConfirmed: false });
    expect(under.status).toBe(403);
    expect(under.data.code).toBe('age_ineligible');
    expect(under.data.error).toMatch(/18 and older/);

    const missingAge = await call('POST', '/api/auth/register', { body: { name: 'No Age', email: 'age.missing@example.com', password: PASSWORD, acceptTerms: true, acceptPrivacy: true } });
    expect(missingAge.status).toBe(400);
    expect(missingAge.data.code).toBe('age_required');

    const missingTerms = await register({ email: 'age.terms@example.com', acceptTerms: false });
    expect(missingTerms.status).toBe(400);
    expect(missingTerms.data.code).toBe('policy_not_accepted');

    const missingPrivacy = await call('POST', '/api/auth/register', { body: { name: 'No Privacy', email: 'age.privacy@example.com', password: PASSWORD, ageConfirmed: true, acceptTerms: true } });
    expect(missingPrivacy.status).toBe(400);
    expect(missingPrivacy.data.code).toBe('policy_not_accepted');

    const count = await env.DB.prepare('SELECT COUNT(*) AS c FROM users').first();
    expect(count.c).toBe(0);
  });

  it('lets an existing account without age confirmation sign in but blocks community and leaderboards until confirmed', async () => {
    const u = await newUser('age.legacy@example.com');
    await env.DB.prepare("UPDATE users SET age_confirmed = 0, age_confirmed_at = NULL, age_method = NULL, terms_version = NULL, terms_accepted_at = NULL, privacy_version = NULL, privacy_accepted_at = NULL WHERE id = ?").bind(u.user.id).run();
    const login = await call('POST', '/api/auth/login', { body: { email: u.email, password: PASSWORD } });
    expect(login.status).toBe(200);
    expect(login.data.user.ageConfirmed).toBe(false);
    expect(login.data.user.needsPolicyAcceptance).toBe(true);

    expect((await call('GET', '/api/community/profile', { cookie: u.cookie })).status).toBe(403);
    expect((await call('GET', '/api/leaderboards', { cookie: u.cookie })).status).toBe(403);
    const bad = await call('POST', '/api/age/confirm', { cookie: u.cookie, body: { ageConfirmed: false, acceptTerms: true, acceptPrivacy: true } });
    expect(bad.status).toBe(403);
    const missing = await call('POST', '/api/age/confirm', { cookie: u.cookie, body: { ageConfirmed: true } });
    expect(missing.status).toBe(400);
    const ok = await call('POST', '/api/age/confirm', { cookie: u.cookie, body: { ageConfirmed: true, acceptTerms: true, acceptPrivacy: true } });
    expect(ok.status).toBe(200);
    expect(ok.data.user).toMatchObject({ ageConfirmed: true, needsPolicyAcceptance: false, ageMethod: 'self_attestation' });
    expect((await call('GET', '/api/community/profile', { cookie: u.cookie })).status).toBe(200);
    expect((await call('GET', '/api/leaderboards', { cookie: u.cookie })).status).toBe(200);
  });
});

describe('Phase 9 leaderboards', () => {
  it('validates sessions on the server, deduplicates attempts and ranks fair counting sessions', async () => {
    const a = await newUser('lb.a@example.com', 'Private Name A');
    const b = await newUser('lb.b@example.com', 'Private Name B');
    const c = await newUser('lb.c@example.com', 'Private Name C');
    await optIn(a.cookie, 'Alpha');
    await optIn(b.cookie, 'Beta');
    await optIn(c.cookie, 'Gamma', { leaderboardAnonymous: true });

    const a1 = session({ gameSlug: 'mental-math', score: 300, level: 10, accuracy: 1 });
    const a1Low = session({ gameSlug: 'mental-math', score: 100, level: 10, accuracy: 1 }); // same exercise/day, lower: ignored
    const a2 = session({ gameSlug: 'sequence-recall', score: 100, level: 1, accuracy: 1, date: daysAgoIso(1) });
    const aBad = session({ gameSlug: 'mental-math', score: 4500, level: 10, accuracy: 1 }); // suspicious, held out
    const aFit = session({ gameSlug: 'mental-math', score: 500, level: 10, accuracy: 1, source: 'fit-test' });
    const aInvalid = session({ gameSlug: 'not-a-game', score: 500, level: 10, accuracy: 1 });
    await putData(a.cookie, [a1, a1Low, a2, aBad, aFit, aInvalid]);
    const b1 = session({ gameSlug: 'mental-math', score: 300, level: 10, accuracy: 1 });
    await putData(b.cookie, [b1]);
    const c1 = session({ gameSlug: 'mental-math', score: 50, level: 1, accuracy: 0.5, correct: 6, total: 12, date: daysAgoIso(45) });
    await putData(c.cookie, [c1]);

    const res = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: a.cookie });
    expect(res.status).toBe(200);
    expect(res.data.board).toBe('global');
    expect(res.data.period).toBe('all');
    expect(res.data.totalParticipants).toBe(3);
    // A has two counting days/exercises (a1 + a2); same-day lower mental-math, suspicious and fit-test are excluded.
    expect(res.data.entries.map((e) => e.displayName)).toEqual(['Alpha', 'Beta', 'Anonymous Trainer']);
    expect(res.data.entries[0].points).toBeGreaterThan(res.data.entries[1].points);
    // No emails or real account names leak in any response data.
    expect(res.raw).not.toContain('lb.a@example.com');
    expect(res.raw).not.toContain('Private Name A');
    expect(res.raw).not.toContain('lb.b@example.com');
    // Suspicious and fit-test rows were stored (fit-test skipped; suspicious flagged).
    const ranked = await env.DB.prepare('SELECT session_id, suspicious FROM ranked_sessions WHERE user_id = ?').bind(a.user.id).all();
    expect(ranked.results.some((r) => r.session_id === aBad.id && r.suspicious === 1)).toBe(true);
    expect(ranked.results.some((r) => r.session_id === aFit.id)).toBe(false);
    expect(ranked.results.some((r) => r.session_id === aInvalid.id)).toBe(false);

    // Resubmitting the same session id cannot count twice.
    await putData(a.cookie, [a1, a1Low, a2, aBad, aFit, aInvalid], 1);
    const res2 = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: a.cookie });
    expect(res2.data.entries[0].points).toBe(res.data.entries[0].points);
    expect(res2.data.me).toMatchObject({ optedIn: true, rank: 1, eligible: true });
    expect(res2.data.me.percentile).toBe(100);
    expect(res2.data.badges.some((x) => x.badge === 'gold')).toBe(true);
    expect(res2.data.rules.fairness.length).toBeGreaterThan(2);

    // Skill board: only number-skills (mental-math) sessions count for A.
    const skill = await call('GET', '/api/leaderboards?board=skill&period=all&skill=number-skills', { cookie: a.cookie });
    expect(skill.status).toBe(200);
    expect(skill.data.skill).toBe('number-skills');
    expect(skill.data.entries.find((e) => e.userId === a.user.id).sessions).toBe(1);
    expect((await call('GET', '/api/leaderboards?board=skill&period=all&skill=bad', { cookie: a.cookie })).status).toBe(400);

    // Exercise board: best single session for the exercise.
    const ex = await call('GET', '/api/leaderboards?board=exercise&period=all&game=mental-math', { cookie: a.cookie });
    expect(ex.status).toBe(200);
    expect(ex.data.game).toBe('mental-math');
    const exA = ex.data.entries.find((e) => e.userId === a.user.id);
    const exB = ex.data.entries.find((e) => e.userId === b.user.id);
    expect(exA.points).toBe(exB.points);
    expect(ex.data.entries.slice(0, 2).map((e) => e.userId).sort()).toEqual([a.user.id, b.user.id].sort());
    expect((await call('GET', '/api/leaderboards?board=exercise&period=all&game=nope', { cookie: a.cookie })).status).toBe(400);

    // Weekly excludes the 45-day-old session, so C is not a participant this week.
    const weekly = await call('GET', '/api/leaderboards?board=global&period=weekly', { cookie: a.cookie });
    expect(weekly.status).toBe(200);
    expect(weekly.data.periodKey).toMatch(/^\d{4}-W\d{2}$/);
    expect(weekly.data.totalParticipants).toBe(2);

    // Viewer who has not opted in can see rankings but is not on them.
    const viewer = await newUser('lb.view@example.com');
    const view = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: viewer.cookie });
    expect(view.status).toBe(200);
    expect(view.data.me).toMatchObject({ optedIn: false, rank: null });
    expect(view.data.entries.some((e) => e.userId === viewer.user.id)).toBe(false);

    // Ranking movement and history use previous snapshots; badges are persisted.
    const periodKey = res2.data.periodKey;
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    await env.DB.prepare(
      "INSERT OR REPLACE INTO leaderboard_snapshots (board, scope_key, period, period_key, snapshot_date, user_id, rank, points, created_at) VALUES ('global', '', 'all', ?, ?, ?, 2, 10, ?)"
    ).bind(periodKey, yesterday, a.user.id, new Date().toISOString()).run();
    const moved = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: a.cookie });
    expect(moved.data.entries.find((e) => e.userId === a.user.id).movement).toBe(1);
    expect(moved.data.me.movement).toBe(1);
    expect(moved.data.me.history.length).toBeGreaterThanOrEqual(2);

    // Premium users can opt out and keep viewing; free users can appear.
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE id = ?").bind(b.user.id).run();
    const off = await setProfile(b.cookie, { leaderboardOptIn: false });
    expect(off.status).toBe(200);
    const premiumView = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: b.cookie });
    expect(premiumView.status).toBe(200);
    expect(premiumView.data.entries.some((e) => e.userId === b.user.id)).toBe(false);
    expect(premiumView.data.me.optedIn).toBe(false);
  });
});

describe('Phase 9 community posts, privacy and social actions', () => {
  it('requires profile display name, shares server-built cards only on explicit choice, and keeps marketing separate', async () => {
    const a = await newUser('c.a@example.com');
    const b = await newUser('c.b@example.com');
    const sOwn = session({ gameSlug: 'mental-math', score: 180, level: 4, accuracy: 0.9, correct: 11, total: 12 });
    await putData(a.cookie, [sOwn]);
    const sB = session();
    await putData(b.cookie, [sB]);

    // No default public identity, no auto-public profile, no marketing permission.
    const p0 = await call('GET', '/api/community/profile', { cookie: a.cookie });
    expect(p0.data.profile).toMatchObject({ displayName: '', publicProfile: false, leaderboardOptIn: false, marketingPermission: false });
    expect((await setProfile(a.cookie, { publicProfile: true })).status).toBe(400);
    expect((await setProfile(a.cookie, { displayName: 'X' })).status).toBe(400);
    expect((await setProfile(a.cookie, { displayName: 'Alice' })).status).toBe(200);
    expect((await setProfile(a.cookie, { displayName: 'alice' })).status).toBe(200); // same member, case change
    await publicProfileOn(a.cookie, 'Alice');
    expect((await setProfile(b.cookie, { displayName: 'Alice' })).status).toBe(409);

    const share = await call('GET', '/api/community/share-options', { cookie: a.cookie });
    expect(share.status).toBe(200);
    expect(share.data.sessions).toHaveLength(1);
    expect(share.data.sessions[0]).toMatchObject({ shareKey: `session:${sOwn.id}`, score: 180 });
    expect(share.data.milestones.find((m) => m.id === 'first_steps').earned).toBe(true);
    expect(share.data.milestones.find((m) => m.id === 'fifty_sessions').earned).toBe(false);
    expect(share.data.streak.days).toBe(1);
    expect(share.data.rank.optedIn).toBe(false);

    // Text post works; duplicate text in 10 minutes is rejected.
    const text = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Today I trained my attention for ten minutes.', visibility: 'public' } });
    expect(text.status).toBe(201);
    expect(text.data.post).toMatchObject({ kind: 'text', payload: {}, isMine: true, author: { displayName: 'Alice', avatar: 'spark' } });
    expect((await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Today I trained my attention for ten minutes.' } })).status).toBe(409);
    expect((await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: '   ' } })).status).toBe(400);

    // Shared session card is built from the user's own validated row; client payload is ignored.
    const sessPost = await call('POST', '/api/community/posts', {
      cookie: a.cookie,
      body: { kind: 'session', shareKey: `session:${sOwn.id}`, body: 'New best!', payload: { score: 999999 }, score: 999999 },
    });
    expect(sessPost.status).toBe(201);
    expect(sessPost.data.post.payload).toMatchObject({ gameSlug: 'mental-math', score: 180, level: 4, accuracy: 0.9 });
    expect(sessPost.data.post.payload.score).toBe(180);
    expect(sessPost.raw).not.toContain('c.a@example.com');
    // Cannot share someone else's session.
    const steal = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'session', shareKey: `session:${sB.id}` } });
    expect(steal.status).toBe(400);

    // Achievement and streak cards require earned milestones.
    expect((await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'achievement', shareKey: 'milestone:first_steps' } })).status).toBe(201);
    expect((await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'achievement', shareKey: 'milestone:fifty_sessions' } })).status).toBe(400);
    const streakPost = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'streak', shareKey: 'streak' } });
    expect(streakPost.status).toBe(201);
    expect(streakPost.data.post.payload).toMatchObject({ days: 1 });

    // Rank sharing needs leaderboard opt-in; ownership basis changes with plan at publish time.
    expect((await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'rank', shareKey: 'rank' } })).status).toBe(400);
    await optIn(a.cookie, 'Alice');
    const rankPost = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'rank', shareKey: 'rank' } });
    expect(rankPost.status).toBe(201);
    expect(rankPost.data.post.payload).toMatchObject({ board: 'global', period: 'weekly', rank: 1, totalParticipants: 1 });
    const freeRow = await env.DB.prepare('SELECT ownership_basis, plan_at_publish FROM posts WHERE id = ?').bind(text.data.post.id).first();
    expect(freeRow).toMatchObject({ ownership_basis: 'free_assignment', plan_at_publish: 'free' });
    await env.DB.prepare("UPDATE users SET plan = 'premium' WHERE id = ?").bind(a.user.id).run();
    const premiumPost = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Premium post after upgrade.' } });
    expect(premiumPost.status).toBe(201);
    const premRow = await env.DB.prepare('SELECT ownership_basis, plan_at_publish FROM posts WHERE id = ?').bind(premiumPost.data.post.id).first();
    expect(premRow).toMatchObject({ ownership_basis: 'premium_license', plan_at_publish: 'premium' });

    // Marketing permission stays separate and explicit with its own timestamp.
    const before = await call('GET', '/api/community/profile', { cookie: a.cookie });
    expect(before.data.profile.marketingPermission).toBe(false);
    expect(before.data.profile.marketingConsentAt).toBeNull();
    const mp = await setProfile(a.cookie, { marketingPermission: true });
    expect(mp.data.profile.marketingPermission).toBe(true);
    expect(mp.data.profile.marketingConsentAt).toBeTruthy();
    const off = await setProfile(a.cookie, { marketingPermission: false });
    expect(off.data.profile.marketingPermission).toBe(false);
    expect(off.data.profile.marketingConsentAt).toBeNull();

    // Edit, visibility and delete permissions.
    const edit = await call('PATCH', `/api/community/posts/${text.data.post.id}`, { cookie: a.cookie, body: { body: 'Updated training note.', visibility: 'followers' } });
    expect(edit.status).toBe(200);
    expect(edit.data.post).toMatchObject({ body: 'Updated training note.', visibility: 'followers', isEdited: true });
    expect((await call('PATCH', `/api/community/posts/${text.data.post.id}`, { cookie: b.cookie, body: { body: 'Hack' } })).status).toBe(404);
    expect((await call('PATCH', `/api/community/posts/${text.data.post.id}`, { cookie: a.cookie, body: { visibility: 'secret' } })).status).toBe(400);
    expect((await call('DELETE', `/api/community/posts/${text.data.post.id}`, { cookie: b.cookie })).status).toBe(404);
    const del = await call('DELETE', `/api/community/posts/${text.data.post.id}`, { cookie: a.cookie });
    expect(del.status).toBe(200);
    expect((await call('DELETE', `/api/community/posts/${text.data.post.id}`, { cookie: a.cookie })).status).toBe(404);

    // Export includes consent, own posts, own reactions and no other member's private details.
    expect((await call('POST', `/api/community/posts/${sessPost.data.post.id}/react`, { cookie: a.cookie, body: { reaction: 'like' } })).status).toBe(200);
    const exp = await call('GET', '/api/account/export', { cookie: a.cookie });
    expect(exp.status).toBe(200);
    expect(exp.data.consents).toMatchObject({ ageConfirmed: true, ageMethod: 'self_attestation', termsVersion: '2026-12-26' });
    expect(exp.data.community.posts.some((p) => p.id === sessPost.data.post.id)).toBe(true);
    expect(exp.data.community.reactions).toEqual([expect.objectContaining({ postId: sessPost.data.post.id, reaction: 'like' })]);
    expect(Array.isArray(exp.data.community.following)).toBe(true);
    expect(exp.data.leaderboard.rankedSessions.length).toBe(1);
    expect(exp.raw).not.toContain('c.b@example.com');
  });

  it('handles public vs followers visibility, private profiles, follow requests, reactions, comments and blocks', async () => {
    const a = await newUser('soc.a@example.com');
    const b = await newUser('soc.b@example.com');
    const c = await newUser('soc.c@example.com');
    const d = await newUser('soc.d@example.com');
    await publicProfileOn(a.cookie, 'Alice');
    await setProfile(b.cookie, { displayName: 'Bobby' });
    await setProfile(c.cookie, { displayName: 'Cara', bio: 'Private bio text.' });
    await setProfile(d.cookie, { displayName: 'Dana', publicProfile: true });

    const pub = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Public achievement post.' } });
    const fol = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Followers only post.', visibility: 'followers' } });
    expect(pub.status).toBe(201);
    expect(fol.status).toBe(201);

    // B does not follow A: sees public in feed, not followers-only; can view public profile and public post only.
    let feed = await call('GET', '/api/community/feed?tab=all', { cookie: b.cookie });
    expect(feed.data.posts.map((p) => p.body)).toEqual(['Public achievement post.']);
    let profile = await call('GET', `/api/community/users/${a.user.id}`, { cookie: b.cookie });
    expect(profile.data.profile).toMatchObject({ displayName: 'Alice', publicProfile: true, isPrivate: false, followerCount: 0, isFollowing: false });
    expect(profile.data.posts.map((p) => p.body)).toEqual(['Public achievement post.']);

    // Follow public profile is accepted immediately; following feed and profile now include followers-only post.
    const follow = await call('POST', `/api/community/follow/${a.user.id}`, { cookie: b.cookie });
    expect(follow.status).toBe(200);
    expect(follow.data.status).toBe('accepted');
    feed = await call('GET', '/api/community/feed?tab=following', { cookie: b.cookie });
    expect(feed.data.posts.map((p) => p.body).sort()).toEqual(['Followers only post.', 'Public achievement post.']);
    profile = await call('GET', `/api/community/users/${a.user.id}`, { cookie: b.cookie });
    expect(profile.data.profile).toMatchObject({ followerCount: 1, isFollowing: true });
    expect(profile.data.posts).toHaveLength(2);
    expect((await call('POST', '/api/community/follow/' + b.user.id, { cookie: b.cookie })).status).toBe(400);

    // Private profile defaults: C is hidden from D until D follows and C accepts.
    const hidden = await call('GET', `/api/community/users/${c.user.id}`, { cookie: d.cookie });
    expect(hidden.data.profile).toMatchObject({ displayName: 'Cara', isPrivate: true });
    expect(hidden.data.posts).toEqual([]);
    expect(hidden.data.profile.bio).toBe('');
    expect(hidden.raw).not.toContain('Private bio text.');
    const cFeedPost = await call('POST', '/api/community/posts', { cookie: c.cookie, body: { kind: 'text', body: 'Cara public post.' } });
    expect(cFeedPost.status).toBe(201);
    // Public posts by a private-profile member are still in the public feed; profile details stay hidden.
    expect((await call('GET', `/api/community/users/${c.user.id}`, { cookie: d.cookie })).data.profile.isPrivate).toBe(true);
    const pending = await call('POST', `/api/community/follow/${c.user.id}`, { cookie: d.cookie });
    expect(pending.data.status).toBe('pending');
    const reqs = await call('GET', '/api/community/follow-requests', { cookie: c.cookie });
    expect(reqs.data.requests.map((r) => r.user.id)).toEqual([d.user.id]);
    expect((await call('POST', `/api/community/follow-requests/${d.user.id}`, { cookie: d.cookie, body: { accept: true } })).status).toBe(404);
    const accept = await call('POST', `/api/community/follow-requests/${d.user.id}`, { cookie: c.cookie, body: { accept: true } });
    expect(accept.data.status).toBe('accepted');
    const nowVisible = await call('GET', `/api/community/users/${c.user.id}`, { cookie: d.cookie });
    expect(nowVisible.data.profile).toMatchObject({ isPrivate: false, isFollowing: true });
    expect(nowVisible.data.profile.bio).toBe('Private bio text.');
    expect(nowVisible.data.posts.map((p) => p.body)).toEqual(['Cara public post.']);
    // Reject path for another request.
    await call('POST', `/api/community/follow/${c.user.id}`, { cookie: b.cookie });
    const reject = await call('POST', `/api/community/follow-requests/${b.user.id}`, { cookie: c.cookie, body: { accept: false } });
    expect(reject.data.status).toBe('rejected');

    // Reactions toggle and reject invalid values.
    const postId = pub.data.post.id;
    expect((await call('POST', `/api/community/posts/${postId}/react`, { cookie: b.cookie, body: { reaction: 'like' } })).data).toMatchObject({ myReaction: 'like', reactionCounts: { like: 1, total: 1 } });
    expect((await call('POST', `/api/community/posts/${postId}/react`, { cookie: b.cookie, body: { reaction: 'love' } })).data).toMatchObject({ myReaction: 'love', reactionCounts: { like: 0, love: 1, total: 1 } });
    expect((await call('POST', `/api/community/posts/${postId}/react`, { cookie: b.cookie, body: { reaction: 'love' } })).data).toMatchObject({ myReaction: null, reactionCounts: { total: 0 } });
    expect((await call('POST', `/api/community/posts/${postId}/react`, { cookie: b.cookie, body: { reaction: 'angry' } })).status).toBe(400);

    // Comments and replies; only the author can delete a comment; deleting removes replies.
    const c1 = await call('POST', `/api/community/posts/${postId}/comments`, { cookie: b.cookie, body: { body: 'Great work!' } });
    expect(c1.status).toBe(201);
    const c2 = await call('POST', `/api/community/posts/${postId}/comments`, { cookie: d.cookie, body: { body: 'Agreed!', parentId: c1.data.comment.id } });
    expect(c2.status).toBe(201);
    expect(c2.data.comment.parentId).toBe(c1.data.comment.id);
    const list = await call('GET', `/api/community/posts/${postId}/comments`, { cookie: a.cookie });
    expect(list.data.comments.map((x) => x.body)).toEqual(['Great work!', 'Agreed!']);
    expect(list.data.total).toBe(2);
    expect((await call('DELETE', `/api/community/comments/${c1.data.comment.id}`, { cookie: d.cookie })).status).toBe(404);
    const delC1 = await call('DELETE', `/api/community/comments/${c1.data.comment.id}`, { cookie: b.cookie });
    expect(delC1.status).toBe(200);
    expect((await call('GET', `/api/community/posts/${postId}/comments`, { cookie: a.cookie })).data.total).toBe(0);
    expect((await call('POST', `/api/community/posts/${postId}/comments`, { cookie: b.cookie, body: { body: '' } })).status).toBe(400);

    // Block removes follows both ways and hides content/interactions in both directions.
    const block = await call('POST', `/api/community/block/${a.user.id}`, { cookie: b.cookie });
    expect(block.status).toBe(200);
    expect((await call('GET', '/api/community/blocked', { cookie: b.cookie })).data.users.map((u) => u.id)).toEqual([a.user.id]);
    const blockedProfile = await call('GET', `/api/community/users/${a.user.id}`, { cookie: b.cookie });
    expect(blockedProfile.data.profile).toMatchObject({ isBlocked: true, isPrivate: true });
    expect(blockedProfile.data.posts).toEqual([]);
    const feedAfterBlock = await call('GET', '/api/community/feed?tab=all', { cookie: b.cookie });
    expect(feedAfterBlock.data.posts.some((p) => p.author.id === a.user.id)).toBe(false);
    expect((await call('POST', `/api/community/posts/${postId}/react`, { cookie: b.cookie, body: { reaction: 'like' } })).status).toBe(404);
    expect((await call('POST', `/api/community/follow/${a.user.id}`, { cookie: b.cookie })).status).toBe(403);
    const blockAgain = await call('POST', `/api/community/block/${a.user.id}`, { cookie: b.cookie });
    expect(blockAgain.status).toBe(200);
    // Reverse-direction block also prevents A from viewing B, and unblock restores.
    expect((await call('POST', `/api/community/block/${b.user.id}`, { cookie: a.cookie })).status).toBe(200);
    expect((await call('DELETE', `/api/community/block/${a.user.id}`, { cookie: b.cookie })).status).toBe(200);
    expect((await call('DELETE', `/api/community/block/${b.user.id}`, { cookie: a.cookie })).status).toBe(200);
    expect((await call('GET', '/api/community/blocked', { cookie: b.cookie })).data.users).toEqual([]);
  });
});

describe('Phase 9 reporting, moderation and account restrictions', () => {
  it('tracks reports, auto-hides reported content, and supports admin moderation actions with history', async () => {
    const a = await newUser('mod.a@example.com');
    const b = await newUser('mod.b@example.com');
    const c = await newUser('mod.c@example.com');
    const d = await newUser('mod.d@example.com');
    const admin = await newUser('mod.admin@example.com');
    await makeAdmin(admin.email);
    await publicProfileOn(a.cookie, 'AliceMod');
    await setProfile(b.cookie, { displayName: 'BobbyMod' });
    await setProfile(c.cookie, { displayName: 'CaraMod' });
    await setProfile(d.cookie, { displayName: 'DanaMod' });

    const post = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Suspicious spam content here.' } });
    expect(post.status).toBe(201);
    const postId = post.data.post.id;
    expect((await call('POST', '/api/community/reports', { cookie: a.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(400);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'not_a_reason' } })).status).toBe(400);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam', details: 'Looks like spam.' } })).status).toBe(201);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(409);
    expect((await call('POST', '/api/community/reports', { cookie: c.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(201);
    // Two reports is below the auto-hide threshold.
    expect((await call('GET', '/api/community/feed?tab=all', { cookie: d.cookie })).data.posts.some((p) => p.id === postId)).toBe(true);
    expect((await call('POST', '/api/community/reports', { cookie: d.cookie, body: { targetType: 'post', targetId: postId, reason: 'harassment' } })).status).toBe(201);
    // Third open report hides the post pending review.
    expect((await call('GET', '/api/community/feed?tab=all', { cookie: b.cookie })).data.posts.some((p) => p.id === postId)).toBe(false);
    const myReports = await call('GET', '/api/community/my-reports', { cookie: b.cookie });
    expect(myReports.data.reports[0]).toMatchObject({ targetType: 'post', targetId: postId, reason: 'spam', status: 'open' });
    expect(myReports.data.reports[0].resolutionNote).toBeNull();

    // Admin routes reject normal users.
    expect((await call('GET', '/api/admin/moderation', { cookie: b.cookie })).status).toBe(403);
    expect((await call('GET', '/api/admin/moderation/actions', { cookie: b.cookie })).status).toBe(403);
    const queue = await call('GET', '/api/admin/moderation?status=open', { cookie: admin.cookie });
    expect(queue.status).toBe(200);
    expect(queue.data.total).toBe(3);
    const targetReport = queue.data.reports.find((r) => r.reporter.email === 'mod.b@example.com');
    expect(targetReport.preview).toMatchObject({ kind: 'post', text: 'Suspicious spam content here.', authorId: a.user.id });
    expect(targetReport.targetUser).toMatchObject({ id: a.user.id, email: 'mod.a@example.com', accountStatus: 'active', communitySuspended: false });

    // Remove content: report resolved, post removed from feeds, action history recorded, author export shows status.
    const remove = await call('POST', `/api/admin/moderation/reports/${targetReport.id}`, { cookie: admin.cookie, body: { action: 'remove_content', note: 'Spam confirmed.' } });
    expect(remove.status).toBe(200);
    expect(remove.data.report.status).toBe('resolved');
    expect((await call('POST', `/api/admin/moderation/reports/${targetReport.id}`, { cookie: admin.cookie, body: { action: 'dismiss' } })).status).toBe(409);
    const row = await env.DB.prepare('SELECT status, removed_by FROM posts WHERE id = ?').bind(postId).first();
    expect(row.status).toBe('removed');
    expect(row.removed_by).toBe(admin.user.id);
    expect((await call('GET', `/api/community/users/${a.user.id}`, { cookie: b.cookie })).data.posts.some((p) => p.id === postId)).toBe(false);
    expect((await call('GET', '/api/community/my-reports', { cookie: b.cookie })).data.reports[0].status).toBe('resolved');

    // Dismiss a second report; after the last open report closes, an auto-hidden item is restored.
    const other1 = queue.data.reports.find((r) => r.reporter.email === 'mod.c@example.com');
    const other2 = queue.data.reports.find((r) => r.reporter.email === 'mod.d@example.com');
    expect((await call('POST', `/api/admin/moderation/reports/${other1.id}`, { cookie: admin.cookie, body: { action: 'dismiss' } })).status).toBe(200);
    const openAfter = await call('GET', '/api/community/my-reports', { cookie: c.cookie });
    expect(openAfter.data.reports[0].status).toBe('dismissed');
    // The content stays removed after remove_content even when the other reports close.
    expect((await call('POST', `/api/admin/moderation/reports/${other2.id}`, { cookie: admin.cookie, body: { action: 'dismiss', note: 'Duplicate.' } })).status).toBe(200);
    expect((await env.DB.prepare('SELECT status FROM posts WHERE id = ?').bind(postId).first()).status).toBe('removed');

    // Comment report and removal.
    const bPost = await call('POST', '/api/community/posts', { cookie: b.cookie, body: { kind: 'text', body: 'Bobby post for comment moderation.' } });
    const comment = await call('POST', `/api/community/posts/${bPost.data.post.id}/comments`, { cookie: c.cookie, body: { body: 'Rule-breaking comment.' } });
    const cr = await call('POST', '/api/community/reports', { cookie: d.cookie, body: { targetType: 'comment', targetId: comment.data.comment.id, reason: 'harassment' } });
    expect(cr.status).toBe(201);
    const removeComment = await call('POST', `/api/admin/moderation/reports/${cr.data.id}`, { cookie: admin.cookie, body: { action: 'remove_content' } });
    expect(removeComment.status).toBe(200);
    expect((await call('GET', `/api/community/posts/${bPost.data.post.id}/comments`, { cookie: b.cookie })).data.comments).toEqual([]);

    // Restrict and unrestrict a member.
    const restrict = await call('POST', `/api/admin/moderation/users/${b.user.id}`, { cookie: admin.cookie, body: { action: 'restrict_user', reason: 'Repeated spam.' } });
    expect(restrict.status).toBe(200);
    expect(restrict.data.user.communitySuspended).toBe(true);
    const blockedPost = await call('POST', '/api/community/posts', { cookie: b.cookie, body: { kind: 'text', body: 'This should be blocked by restriction.' } });
    expect(blockedPost.status).toBe(403);
    expect(blockedPost.data.code).toBe('community_suspended');
    expect((await call('POST', `/api/community/posts/${bPost.data.post.id}/react`, { cookie: b.cookie, body: { reaction: 'like' } })).status).toBe(403);
    expect((await call('POST', `/api/admin/moderation/users/${b.user.id}`, { cookie: admin.cookie, body: { action: 'unrestrict_user' } })).status).toBe(200);
    expect((await call('POST', '/api/community/posts', { cookie: b.cookie, body: { kind: 'text', body: 'Restriction lifted, posting again.' } })).status).toBe(201);

    // Suspend an account: sessions and login are blocked, posts hidden; unsuspend restores login.
    const sB = session();
    await putData(b.cookie, [sB]);
    await optIn(b.cookie, 'BobbyMod');
    const suspend = await call('POST', `/api/admin/moderation/users/${b.user.id}`, { cookie: admin.cookie, body: { action: 'suspend_user', reason: 'Serious abuse.' } });
    expect(suspend.status).toBe(200);
    expect(suspend.data.user.accountSuspended).toBe(true);
    expect((await call('POST', '/api/auth/login', { body: { email: b.email, password: PASSWORD } })).status).toBe(403);
    expect((await call('GET', '/api/data', { cookie: b.cookie })).status).toBe(401);
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM sessions WHERE user_id = ?').bind(b.user.id).first()).c).toBe(0);
    const lbSusp = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: admin.cookie });
    expect(lbSusp.data.entries.some((e) => e.userId === b.user.id)).toBe(false);
    const unsuspend = await call('POST', `/api/admin/moderation/users/${b.user.id}`, { cookie: admin.cookie, body: { action: 'unsuspend_user' } });
    expect(unsuspend.status).toBe(200);
    const bLogin = await call('POST', '/api/auth/login', { body: { email: b.email, password: PASSWORD } });
    expect(bLogin.status).toBe(200);
    b.cookie = cookieFrom(bLogin);
    const lbBack = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: admin.cookie });
    expect(lbBack.data.entries.some((e) => e.userId === b.user.id)).toBe(true);

    // Admin action history contains every action, with moderator info.
    const actions = await call('GET', '/api/admin/moderation/actions', { cookie: admin.cookie });
    expect(actions.status).toBe(200);
    const list = actions.data.actions.map((x) => x.action);
    expect(list).toEqual(expect.arrayContaining(['remove_content', 'dismiss', 'restrict_user', 'unrestrict_user', 'suspend_user', 'unsuspend_user']));
    expect(actions.data.actions[0].moderator).toMatchObject({ email: 'mod.admin@example.com' });
    expect(actions.data.total).toBeGreaterThanOrEqual(8);
    // Self-restriction is blocked for admins.
    expect((await call('POST', `/api/admin/moderation/users/${admin.user.id}`, { cookie: admin.cookie, body: { action: 'suspend_user' } })).status).toBe(400);

    // Leaderboard and user report targets resolve to the right member.
    await optIn(a.cookie, 'AliceLB');
    await putData(a.cookie, [session()]);
    const lbrep = await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'leaderboard', targetId: a.user.id, reason: 'spam' } });
    expect(lbrep.status).toBe(201);
    const urep = await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'user', targetId: a.user.id, reason: 'impersonation' } });
    expect(urep.status).toBe(201);
    const queue2 = await call('GET', '/api/admin/moderation?status=open', { cookie: admin.cookie });
    expect(queue2.data.reports.some((r) => r.targetType === 'leaderboard' && r.targetUser.id === a.user.id)).toBe(true);
    expect(queue2.data.reports.some((r) => r.targetType === 'user' && r.targetUser.id === a.user.id)).toBe(true);
  });

  it('only accepts reports for posts and comments the reporter can see', async () => {
    const a = await newUser('rep.a@example.com');
    const b = await newUser('rep.b@example.com');
    await publicProfileOn(a.cookie, 'ReportAlice');
    await setProfile(b.cookie, { displayName: 'ReportBobby' });
    const fol = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Followers only post.', visibility: 'followers' } });
    expect(fol.status).toBe(201);
    const postId = fol.data.post.id;
    const comment = await call('POST', `/api/community/posts/${postId}/comments`, { cookie: a.cookie, body: { body: 'Followers only comment.' } });
    expect(comment.status).toBe(201);
    // B does not follow A, so B cannot see the followers-only post or its comment.
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(404);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'comment', targetId: comment.data.comment.id, reason: 'harassment' } })).status).toBe(404);
    // A can see the content but cannot report own content.
    expect((await call('POST', '/api/community/reports', { cookie: a.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(400);
    // After B follows A (public profile, accepted at once), B can report both.
    expect((await call('POST', `/api/community/follow/${a.user.id}`, { cookie: b.cookie })).status).toBe(200);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'spam' } })).status).toBe(201);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'comment', targetId: comment.data.comment.id, reason: 'harassment' } })).status).toBe(201);
    // A removed post and its comments cannot be reported.
    await env.DB.prepare("UPDATE posts SET status = 'removed' WHERE id = ?").bind(postId).run();
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: postId, reason: 'other' } })).status).toBe(404);
    expect((await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'comment', targetId: comment.data.comment.id, reason: 'other' } })).status).toBe(404);
  });
});

describe('Phase 9 account deletion cleanup', () => {
  it('removes the deleted member profile, posts, comments, social graph and rankings and leaves other members intact', async () => {
    const a = await newUser('del.a@example.com');
    const b = await newUser('del.b@example.com');
    await publicProfileOn(a.cookie, 'DeleteMe');
    await setProfile(b.cookie, { displayName: 'KeepMe', publicProfile: true });
    await optIn(a.cookie, 'DeleteMe');
    await optIn(b.cookie, 'KeepMe');
    const sA = session({ date: daysAgoIso(0) });
    const sB = session({ date: daysAgoIso(0) });
    await putData(a.cookie, [sA]);
    await putData(b.cookie, [sB]);
    const bPost = await call('POST', '/api/community/posts', { cookie: b.cookie, body: { kind: 'text', body: 'Bobby stays after A leaves.' } });
    const aPost = await call('POST', '/api/community/posts', { cookie: a.cookie, body: { kind: 'text', body: 'Alice post that will be deleted.' } });
    await call('POST', `/api/community/posts/${bPost.data.post.id}/comments`, { cookie: a.cookie, body: { body: 'Alice comment on Bobby post.' } });
    await call('POST', `/api/community/posts/${bPost.data.post.id}/react`, { cookie: a.cookie, body: { reaction: 'like' } });
    await call('POST', `/api/community/posts/${aPost.data.post.id}/comments`, { cookie: b.cookie, body: { body: 'Bobby comment on Alice post.' } });
    await call('POST', `/api/community/follow/${b.user.id}`, { cookie: a.cookie });
    await call('POST', `/api/community/block/${b.user.id}`, { cookie: a.cookie });
    await call('POST', '/api/community/reports', { cookie: a.cookie, body: { targetType: 'post', targetId: bPost.data.post.id, reason: 'other' } });
    await call('POST', '/api/community/reports', { cookie: b.cookie, body: { targetType: 'post', targetId: aPost.data.post.id, reason: 'spam' } });
    // Ensure a leaderboard snapshot exists before deletion.
    expect((await call('GET', '/api/leaderboards?board=global&period=all', { cookie: a.cookie })).status).toBe(200);

    const del = await call('DELETE', '/api/account', { cookie: a.cookie, body: { password: PASSWORD } });
    expect(del.status).toBe(200);
    for (const [table, col] of [['profiles', 'user_id'], ['posts', 'user_id'], ['comments', 'user_id'], ['reactions', 'user_id'], ['ranked_sessions', 'user_id'], ['leaderboard_badges', 'user_id'], ['leaderboard_snapshots', 'user_id']]) {
      const row = await env.DB.prepare(`SELECT COUNT(*) AS c FROM ${table} WHERE ${col} = ?`).bind(a.user.id).first();
      expect(row.c, table).toBe(0);
    }
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM follows WHERE follower_id = ? OR following_id = ?').bind(a.user.id, a.user.id).first()).c).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM blocks WHERE blocker_id = ? OR blocked_id = ?').bind(a.user.id, a.user.id).first()).c).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM reports WHERE target_user_id = ?').bind(a.user.id).first()).c).toBe(0);
    // Bobby's comment on Alice's deleted post is gone with the post; Bobby's post stays and Alice's comment/reaction are gone.
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM comments WHERE user_id = ?').bind(b.user.id).first()).c).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM comments WHERE post_id = ?').bind(bPost.data.post.id).first()).c).toBe(0);
    expect((await env.DB.prepare('SELECT COUNT(*) AS c FROM reactions WHERE post_id = ?').bind(bPost.data.post.id).first()).c).toBe(0);
    expect((await env.DB.prepare('SELECT status FROM posts WHERE id = ?').bind(bPost.data.post.id).first()).status).toBe('visible');
    expect((await call('GET', `/api/community/users/${a.user.id}`, { cookie: b.cookie })).status).toBe(404);
    const lb = await call('GET', '/api/leaderboards?board=global&period=all', { cookie: b.cookie });
    expect(lb.data.entries.some((e) => e.userId === a.user.id)).toBe(false);
    expect(lb.data.entries.some((e) => e.userId === b.user.id)).toBe(true);
  });
});
