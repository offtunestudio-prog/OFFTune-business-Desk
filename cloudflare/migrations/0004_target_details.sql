-- Extra parts of a monthly target (calls, collection, note) the days a person ticks, and the goal they choose for themselves.
CREATE TABLE IF NOT EXISTS target_details (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, month TEXT NOT NULL,
    collect_minor INTEGER NOT NULL DEFAULT 0, calls INTEGER NOT NULL DEFAULT 0, note TEXT NOT NULL DEFAULT '',
    PRIMARY KEY(user_id, month)
);
CREATE TABLE IF NOT EXISTS target_day_checks (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, day TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '', checked_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY(user_id, day)
);
CREATE TABLE IF NOT EXISTS target_self_goals (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, month TEXT NOT NULL,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE, count INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY(user_id, month, product_id)
);
CREATE INDEX IF NOT EXISTS idx_followup_logs_user ON followup_logs(user_id, created_at);
