-- Failed sign-in attempts, used to slow down password guessing.
CREATE TABLE IF NOT EXISTS login_attempts (
    id INTEGER PRIMARY KEY,
    bucket TEXT NOT NULL,
    attempted_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_login_attempts_bucket_time ON login_attempts(bucket, attempted_at);
