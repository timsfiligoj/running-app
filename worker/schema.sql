-- D1 (SQLite) schema for the running app. Replaces the Supabase Postgres tables
-- the app still uses; the v2 tables (runs, exercises, …) live only in the
-- backup export, since nothing reads them.

CREATE TABLE IF NOT EXISTS workout_progress (
  plan_id            TEXT    NOT NULL DEFAULT 'istrski-2026',
  id                 TEXT    NOT NULL,            -- "${week}-${dayIndex}"
  session_index      INTEGER NOT NULL DEFAULT 0,
  completed          INTEGER NOT NULL DEFAULT 0,  -- 0/1
  skipped            INTEGER NOT NULL DEFAULT 0,  -- 0/1
  actual_workout     TEXT,
  activity_type      TEXT,
  run_type           TEXT,
  distance_km        REAL,
  duration_seconds   INTEGER,
  elevation_meters   INTEGER,
  avg_heart_rate     INTEGER,
  comment            TEXT,
  strava_url         TEXT,
  -- Text, not INTEGER: Strava ids go 64-bit after 1.6.2027 and JS numbers
  -- lose precision past 2^53 on the way out of the Worker.
  strava_activity_id TEXT,
  -- A planned session the athlete deleted or moved away: the plan itself is static
  -- code, so the row stands in for "this slot is gone". Added 14.12.2026 with
  --   ALTER TABLE workout_progress ADD COLUMN removed INTEGER NOT NULL DEFAULT 0;
  removed            INTEGER NOT NULL DEFAULT 0,  -- 0/1
  -- YYYY-MM-DD the session was moved from; it then counts as a workout of its own
  -- on its new day. Added 14.12.2026 with
  --   ALTER TABLE workout_progress ADD COLUMN moved_from TEXT;
  moved_from         TEXT,
  updated_at         TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (plan_id, id, session_index)
);

-- A Strava activity can only be attached once across the app.
CREATE UNIQUE INDEX IF NOT EXISTS idx_workout_progress_strava_activity_id
  ON workout_progress (strava_activity_id)
  WHERE strava_activity_id IS NOT NULL;

-- Every activity the automatic Strava sync is done with: attached by it, or unlinked or
-- deleted by the athlete. Kept apart from the session, so a deleted one does not return.
CREATE TABLE IF NOT EXISTS strava_imports (
  activity_id TEXT PRIMARY KEY,
  imported_at TEXT NOT NULL
);

-- Last Strava refresh of the #forma page, as one JSON blob per key, so the page
-- keeps that state across reloads and devices instead of the bundled snapshot.
CREATE TABLE IF NOT EXISTS snapshots (
  key        TEXT PRIMARY KEY,
  data       TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS week_overrides (
  plan_id    TEXT    NOT NULL DEFAULT 'istrski-2026',
  week_num   INTEGER NOT NULL,
  phase      TEXT,
  focus      TEXT,
  updated_at TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (plan_id, week_num)
);
