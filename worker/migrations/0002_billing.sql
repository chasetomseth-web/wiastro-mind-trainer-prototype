-- WIASTRO Mind Trainer billing schema, version 2.
-- Stripe subscriptions, webhook idempotency and a small audit log with no PII.
-- Apply with: wrangler d1 migrations apply <DB_NAME> --remote --env <env>

ALTER TABLE users ADD COLUMN stripe_customer_id TEXT;
ALTER TABLE users ADD COLUMN stripe_subscription_id TEXT;
ALTER TABLE users ADD COLUMN subscription_status TEXT;
ALTER TABLE users ADD COLUMN subscription_interval TEXT;
ALTER TABLE users ADD COLUMN current_period_end TEXT;
ALTER TABLE users ADD COLUMN cancel_at_period_end INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_users_stripe_customer ON users(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_users_stripe_subscription ON users(stripe_subscription_id);

-- Stripe webhook events already processed. The event id is the idempotency key.
CREATE TABLE IF NOT EXISTS stripe_events (
  event_id TEXT PRIMARY KEY,
  type TEXT NOT NULL,
  received_at TEXT NOT NULL
);

-- Sanitized billing audit trail: event type, opaque user id (nullable) and a
-- short status. No emails, names, card data or Stripe secrets.
CREATE TABLE IF NOT EXISTS billing_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL,
  user_id TEXT,
  status TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_billing_events_created ON billing_events(created_at);
