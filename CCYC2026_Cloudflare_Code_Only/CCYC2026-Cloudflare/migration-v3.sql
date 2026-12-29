CREATE TABLE IF NOT EXISTS ccyc_v3_profile (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE, barangay TEXT NOT NULL DEFAULT '', shirt_size TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ccyc_v3_permissions (user_id TEXT PRIMARY KEY REFERENCES ccyc_users(id) ON DELETE CASCADE, permissions TEXT NOT NULL DEFAULT '["scan"]');
CREATE TABLE IF NOT EXISTS ccyc_eval_form (id INTEGER PRIMARY KEY CHECK(id=1), draft TEXT NOT NULL DEFAULT '[]', published TEXT NOT NULL DEFAULT '[]', version INTEGER NOT NULL DEFAULT 0, is_open INTEGER NOT NULL DEFAULT 0, published_at TEXT);
INSERT OR IGNORE INTO ccyc_eval_form(id) VALUES(1);
CREATE TABLE IF NOT EXISTS ccyc_eval_responses (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE, version INTEGER NOT NULL, questions TEXT NOT NULL, answers TEXT NOT NULL, submitted_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ccyc_eval_version ON ccyc_eval_responses(version);
