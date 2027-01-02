-- WIASTRO Mind Trainer reminder scheduling, version 4.
-- Records the local date of the last successful reminder so hourly checks
-- cannot send the same account two reminders on one local day.

ALTER TABLE users ADD COLUMN reminder_last_sent_date TEXT;
