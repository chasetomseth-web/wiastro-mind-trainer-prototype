-- WIASTRO Mind Trainer operations and optional reminders, version 3.
-- Ops events hold sanitized, privacy-conscious diagnostics: no emails, names,
-- IP addresses, tokens or passwords. Apply with:
--   wrangler d1 migrations apply <DB_NAME> --remote --env <env>

ALTER TABLE users ADD COLUMN reminders_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN reminders_consent_at TEXT;

CREATE INDEX IF NOT EXISTS idx_users_reminders ON users(reminders_enabled, email_verified);

CREATE TABLE IF NOT EXISTS ops_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL,
  level TEXT NOT NULL DEFAULT 'info',
  route TEXT,
  message TEXT,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_ops_events_kind_created ON ops_events(kind, created_at);
CREATE INDEX IF NOT EXISTS idx_ops_events_created ON ops_events(created_at);
