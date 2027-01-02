-- WIASTRO Mind Trainer billing schema, version 6.
-- Durable Stripe write operations (idempotency) and compare-and-set fields for
-- webhook-driven subscription state. Apply with:
--   wrangler d1 migrations apply <DB_NAME> --remote --env <env>

ALTER TABLE users ADD COLUMN billing_state_version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN billing_state_event TEXT;

-- One row per Stripe write operation. The key is sent as Stripe's
-- Idempotency-Key header. Request bodies are kept so a retry sends the exact
-- same request; completed responses are stored so a repeat does not re-call Stripe.
CREATE TABLE IF NOT EXISTS stripe_operations (
  idempotency_key TEXT PRIMARY KEY,
  user_id TEXT,
  operation TEXT NOT NULL,
  method TEXT NOT NULL,
  path TEXT NOT NULL,
  request_body TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  response_json TEXT,
  created_at TEXT NOT NULL,
  completed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_stripe_operations_pending
  ON stripe_operations(user_id, operation, status, created_at);
