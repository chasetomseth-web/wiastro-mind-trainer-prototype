-- WIASTRO Mind Trainer Phase 9: age and policy acceptance, leaderboards,
-- community, moderation. No existing rows are deleted or rewritten.
-- Apply with: wrangler d1 migrations apply <DB_NAME> --remote --env <env>

ALTER TABLE users ADD COLUMN age_confirmed INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN age_confirmed_at TEXT;
ALTER TABLE users ADD COLUMN age_method TEXT;
ALTER TABLE users ADD COLUMN terms_version TEXT;
ALTER TABLE users ADD COLUMN terms_accepted_at TEXT;
ALTER TABLE users ADD COLUMN privacy_version TEXT;
ALTER TABLE users ADD COLUMN privacy_accepted_at TEXT;
ALTER TABLE users ADD COLUMN account_status TEXT NOT NULL DEFAULT 'active';
ALTER TABLE users ADD COLUMN community_suspended INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN community_suspended_at TEXT;
ALTER TABLE users ADD COLUMN community_suspended_reason TEXT;

-- Public identity is separate from the private account record (email, name).
CREATE TABLE IF NOT EXISTS profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name TEXT COLLATE NOCASE,
  bio TEXT NOT NULL DEFAULT '',
  avatar TEXT NOT NULL DEFAULT 'spark',
  public_profile INTEGER NOT NULL DEFAULT 0,
  leaderboard_opt_in INTEGER NOT NULL DEFAULT 0,
  leaderboard_anonymous INTEGER NOT NULL DEFAULT 0,
  marketing_permission INTEGER NOT NULL DEFAULT 0,
  marketing_consent_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_display_name ON profiles(display_name COLLATE NOCASE)
  WHERE display_name IS NOT NULL AND display_name != '';

CREATE TABLE IF NOT EXISTS posts (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('text', 'session', 'achievement', 'streak', 'rank')),
  body TEXT NOT NULL DEFAULT '',
  payload TEXT NOT NULL DEFAULT '{}',
  visibility TEXT NOT NULL DEFAULT 'public' CHECK (visibility IN ('public', 'followers')),
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'removed')),
  ownership_basis TEXT,
  plan_at_publish TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  edited_at TEXT,
  removed_at TEXT,
  removed_by TEXT
);
CREATE INDEX IF NOT EXISTS idx_posts_user_created ON posts(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_posts_status_created ON posts(status, created_at);

CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES comments(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'visible' CHECK (status IN ('visible', 'hidden', 'removed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  edited_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_comments_post_created ON comments(post_id, created_at);
CREATE INDEX IF NOT EXISTS idx_comments_user ON comments(user_id);

CREATE TABLE IF NOT EXISTS reactions (
  post_id TEXT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reaction TEXT NOT NULL CHECK (reaction IN ('like', 'love', 'clap', 'celebrate')),
  created_at TEXT NOT NULL,
  PRIMARY KEY (post_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_reactions_user ON reactions(user_id);

CREATE TABLE IF NOT EXISTS follows (
  follower_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  following_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id != following_id)
);
CREATE INDEX IF NOT EXISTS idx_follows_following ON follows(following_id, status);

CREATE TABLE IF NOT EXISTS blocks (
  blocker_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blocked_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  PRIMARY KEY (blocker_id, blocked_id),
  CHECK (blocker_id != blocked_id)
);
CREATE INDEX IF NOT EXISTS idx_blocks_blocked ON blocks(blocked_id);

CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY,
  reporter_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  target_type TEXT NOT NULL CHECK (target_type IN ('post', 'comment', 'user', 'leaderboard')),
  target_id TEXT NOT NULL,
  target_user_id TEXT,
  reason TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'hidden', 'resolved', 'dismissed')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  resolved_at TEXT,
  resolved_by TEXT,
  resolution_note TEXT
);
CREATE INDEX IF NOT EXISTS idx_reports_status_created ON reports(status, created_at);
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reports_reporter ON reports(reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_target_user ON reports(target_user_id);

CREATE TABLE IF NOT EXISTS moderation_actions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  moderator_id TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  target_user_id TEXT,
  reason TEXT,
  note TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_moderation_actions_created ON moderation_actions(created_at);

-- Validated results used to build leaderboards. Raw scores are normalized by
-- level and accuracy and capped per exercise per day in the ranking queries.
CREATE TABLE IF NOT EXISTS ranked_sessions (
  session_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  game_slug TEXT NOT NULL,
  game_name TEXT NOT NULL,
  skill TEXT NOT NULL,
  level INTEGER NOT NULL,
  final_level INTEGER,
  score INTEGER NOT NULL,
  ranked_points INTEGER NOT NULL,
  accuracy REAL NOT NULL,
  correct INTEGER NOT NULL,
  total INTEGER NOT NULL,
  duration_minutes INTEGER,
  session_date TEXT NOT NULL,
  suspicious INTEGER NOT NULL DEFAULT 0,
  suspicion_reason TEXT,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_ranked_user_date ON ranked_sessions(user_id, session_date);
CREATE INDEX IF NOT EXISTS idx_ranked_skill_date ON ranked_sessions(skill, session_date);
CREATE INDEX IF NOT EXISTS idx_ranked_game_date ON ranked_sessions(game_slug, session_date);

CREATE TABLE IF NOT EXISTS leaderboard_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  board TEXT NOT NULL,
  scope_key TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL,
  period_key TEXT NOT NULL,
  snapshot_date TEXT NOT NULL,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rank INTEGER NOT NULL,
  points INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (board, scope_key, period, period_key, snapshot_date, user_id)
);
CREATE INDEX IF NOT EXISTS idx_lb_snapshots_user ON leaderboard_snapshots(user_id, snapshot_date);
CREATE INDEX IF NOT EXISTS idx_lb_snapshots_lookup ON leaderboard_snapshots(board, scope_key, period, period_key, snapshot_date);

CREATE TABLE IF NOT EXISTS leaderboard_badges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  badge TEXT NOT NULL,
  board TEXT NOT NULL,
  scope_key TEXT NOT NULL DEFAULT '',
  period TEXT NOT NULL,
  period_key TEXT NOT NULL,
  earned_at TEXT NOT NULL,
  UNIQUE (user_id, badge, board, scope_key, period, period_key)
);
CREATE INDEX IF NOT EXISTS idx_lb_badges_user ON leaderboard_badges(user_id);
