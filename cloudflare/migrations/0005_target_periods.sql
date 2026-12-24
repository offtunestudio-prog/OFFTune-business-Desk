-- Targets for any dates: from any day, for any number of days.
CREATE TABLE IF NOT EXISTS target_periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  start_day TEXT NOT NULL,
  end_day TEXT NOT NULL,
  goal INTEGER NOT NULL DEFAULT 0,
  courses_json TEXT NOT NULL DEFAULT '{}',
  days_json TEXT NOT NULL DEFAULT '{}',
  note TEXT NOT NULL DEFAULT '',
  set_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_target_periods_user ON target_periods(user_id, end_day);
