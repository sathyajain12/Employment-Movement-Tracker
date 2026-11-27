-- Migration number: 0005 	 2026-11-02T08:00:00.000Z

-- One row per device (browser or installed app) that agreed to push notifications.
-- The endpoint identifies the device; signing in on it as someone else moves it to them.
CREATE TABLE push_subscriptions (
  id          INTEGER PRIMARY KEY,
  staff_id    INTEGER NOT NULL REFERENCES staff(id),
  endpoint    TEXT NOT NULL UNIQUE,
  p256dh      TEXT NOT NULL,
  auth        TEXT NOT NULL,
  user_agent  TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);

CREATE INDEX idx_push_staff ON push_subscriptions(staff_id);
