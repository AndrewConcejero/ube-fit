import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

export type Db = DatabaseSync;

/** Opens (and creates, if new) the database. Pass ":memory:" in tests. DB_PATH must sit on a persistent volume in production. */
export function openDb(path = process.env.DB_PATH ?? "./data/ube-fit.db") {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  google_sub TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  picture TEXT,
  created_at INTEGER NOT NULL,
  weekly_goal INTEGER,                    -- workouts a week; null until they pick one
  remind_hour INTEGER NOT NULL DEFAULT 18, -- Manila hour for Splitty's nudge
  notif_headsup INTEGER NOT NULL DEFAULT 1, -- "3 days left, 2 to go" when the week gets tight
  notif_daily INTEGER NOT NULL DEFAULT 0,   -- a nudge every day the week isn't done yet
  reminded_on TEXT                          -- last day a reminder went out (one a day at most)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at INTEGER NOT NULL
);
-- a person's own exercises, on top of the built-in list (exercises.ts)
CREATE TABLE IF NOT EXISTS custom_exercises (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  emoji TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('weights','reps','hold','cardio','swim')),
  created_at INTEGER NOT NULL
);
-- one row per set (or per run / swim). A day with any set is a workout day.
CREATE TABLE IF NOT EXISTS sets (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise TEXT NOT NULL,      -- built-in id (exercises.ts) or a custom_exercises id
  date TEXT NOT NULL,          -- YYYY-MM-DD, the person's own calendar day
  weight_kg REAL,              -- weights
  reps INTEGER,                -- weights, reps
  seconds INTEGER,             -- hold, cardio, swim
  meters INTEGER,              -- cardio, swim
  raw TEXT,                    -- what they typed, if they typed it
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sets_user_date ON sets (user_id, date);
CREATE INDEX IF NOT EXISTS sets_user_ex ON sets (user_id, exercise, date);
-- the weekly goal from a given week on, so changing it never rewrites how past weeks are judged
CREATE TABLE IF NOT EXISTS goal_weeks (
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  week TEXT NOT NULL,          -- the Monday, YYYY-MM-DD
  goal INTEGER NOT NULL CHECK (goal BETWEEN 1 AND 7),
  PRIMARY KEY (user_id, week)
);
CREATE TABLE IF NOT EXISTS push_subscriptions (
  endpoint TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS kv (k TEXT PRIMARY KEY, v TEXT NOT NULL);
`);
  // added after launch: new columns for databases made before them (ALTER fails harmlessly when the column is there)
  for (const col of [
    "welcomed_at INTEGER",            // finished or skipped the first-run tour
    "setup_hidden INTEGER NOT NULL DEFAULT 0",   // hid the Get set up checklist
    "install_hidden INTEGER NOT NULL DEFAULT 0", // dismissed the add-to-home-screen suggestion
    "installed_at INTEGER",           // opened from the home screen at least once
  ]) {
    try {
      db.exec(`ALTER TABLE users ADD COLUMN ${col}`);
    } catch {}
  }
  // the muscle group of a person's own exercise (null for ones made before groups: worked out from what they track)
  try {
    db.exec("ALTER TABLE custom_exercises ADD COLUMN grp TEXT");
  } catch {}
  return db;
}
