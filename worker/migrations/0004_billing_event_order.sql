-- WIASTRO Mind Trainer billing schema, version 4.
-- Records the Stripe event creation time and its subscription subject so older
-- webhook events that arrive late cannot overwrite a newer subscription state.
-- Apply with: wrangler d1 migrations apply <DB_NAME> --remote --env <env>

ALTER TABLE stripe_events ADD COLUMN event_created INTEGER;
ALTER TABLE stripe_events ADD COLUMN subject_id TEXT;

CREATE INDEX IF NOT EXISTS idx_stripe_events_subject ON stripe_events(subject_id, event_created);
