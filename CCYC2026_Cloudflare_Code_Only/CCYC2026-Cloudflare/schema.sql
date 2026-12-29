PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS ccyc_users (
 id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('admin','volunteer')),
 password_hash TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE TABLE IF NOT EXISTS ccyc_sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES ccyc_users(id) ON DELETE CASCADE, credential_tag TEXT NOT NULL,
 expires_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS session_expiry ON ccyc_sessions(expires_at);
CREATE TABLE IF NOT EXISTS ccyc_participants (
 id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL, age TEXT DEFAULT '', sex TEXT DEFAULT '', phone TEXT DEFAULT '', address TEXT DEFAULT '',
 organization TEXT DEFAULT '', position TEXT DEFAULT '', source TEXT NOT NULL DEFAULT 'Website',
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','denied')),
 pass_code TEXT UNIQUE NOT NULL, tracking_code TEXT UNIQUE NOT NULL,
 attended_at TEXT, attendance_method TEXT, attendance_by TEXT,
 attendance_review TEXT NOT NULL DEFAULT 'unreviewed' CHECK(attendance_review IN ('unreviewed','approved','rejected')),
 reviewed_at TEXT, reviewed_by TEXT, cert_ref TEXT UNIQUE, cert_issued_at TEXT, cert_name TEXT
);
CREATE INDEX IF NOT EXISTS ccyc_status ON ccyc_participants(status,attendance_review);
CREATE TABLE IF NOT EXISTS ccyc_settings (
 id INTEGER PRIMARY KEY CHECK(id=1), registration_open INTEGER NOT NULL DEFAULT 1, scan_open INTEGER NOT NULL DEFAULT 0,
 release_enabled INTEGER NOT NULL DEFAULT 0, release_at TEXT NOT NULL DEFAULT '2026-12-31T07:00:00.000Z'
);
INSERT OR IGNORE INTO ccyc_settings(id) VALUES(1);
CREATE TABLE IF NOT EXISTS ccyc_audit (
 id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')), actor TEXT NOT NULL, action TEXT NOT NULL, detail TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS ccyc_rate (k TEXT PRIMARY KEY,n INTEGER NOT NULL,until_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS ccyc_v2_settings (id INTEGER PRIMARY KEY CHECK(id=1),google_open INTEGER NOT NULL DEFAULT 1,release_override INTEGER NOT NULL DEFAULT 0,active_template TEXT NOT NULL DEFAULT 'v2',template_ready INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO ccyc_v2_settings(id) VALUES(1);
CREATE TABLE IF NOT EXISTS ccyc_portal (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE,short_code TEXT UNIQUE NOT NULL,reviewed_at TEXT,cert_template TEXT,rotation INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ccyc_portal_sessions (token_hash TEXT PRIMARY KEY,participant_id TEXT NOT NULL REFERENCES ccyc_participants(id) ON DELETE CASCADE,rotation INTEGER NOT NULL,expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ccyc_portal_sessions_participant ON ccyc_portal_sessions(participant_id);
CREATE TABLE IF NOT EXISTS ccyc_templates (id TEXT PRIMARY KEY,title TEXT NOT NULL,media_type TEXT NOT NULL,image_base64 TEXT NOT NULL,name_y REAL NOT NULL,created_at TEXT NOT NULL);
UPDATE ccyc_participants SET attendance_review='approved',reviewed_at=coalesce(reviewed_at,attended_at),reviewed_by=coalesce(reviewed_by,'V2 migration') WHERE status='approved' AND attended_at IS NOT NULL AND attendance_review='unreviewed';

UPDATE ccyc_participants SET name=upper(trim(name)) WHERE cert_ref IS NULL AND name<>upper(trim(name));
CREATE TABLE IF NOT EXISTS ccyc_v3_profile (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE, barangay TEXT NOT NULL DEFAULT '', shirt_size TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS ccyc_v3_permissions (user_id TEXT PRIMARY KEY REFERENCES ccyc_users(id) ON DELETE CASCADE, permissions TEXT NOT NULL DEFAULT '["scan"]');
CREATE TABLE IF NOT EXISTS ccyc_eval_form (id INTEGER PRIMARY KEY CHECK(id=1), draft TEXT NOT NULL DEFAULT '[]', published TEXT NOT NULL DEFAULT '[]', version INTEGER NOT NULL DEFAULT 0, is_open INTEGER NOT NULL DEFAULT 0, published_at TEXT);
INSERT OR IGNORE INTO ccyc_eval_form(id) VALUES(1);
CREATE TABLE IF NOT EXISTS ccyc_eval_responses (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE, version INTEGER NOT NULL, questions TEXT NOT NULL, answers TEXT NOT NULL, submitted_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ccyc_eval_version ON ccyc_eval_responses(version);
