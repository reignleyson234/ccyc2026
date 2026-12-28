CREATE TABLE IF NOT EXISTS ccyc_v2_settings (id INTEGER PRIMARY KEY CHECK(id=1),google_open INTEGER NOT NULL DEFAULT 1,release_override INTEGER NOT NULL DEFAULT 0,active_template TEXT NOT NULL DEFAULT 'v2',template_ready INTEGER NOT NULL DEFAULT 0);
INSERT OR IGNORE INTO ccyc_v2_settings(id) VALUES(1);
CREATE TABLE IF NOT EXISTS ccyc_portal (participant_id TEXT PRIMARY KEY REFERENCES ccyc_participants(id) ON DELETE CASCADE,short_code TEXT UNIQUE NOT NULL,reviewed_at TEXT,cert_template TEXT,rotation INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS ccyc_portal_sessions (token_hash TEXT PRIMARY KEY,participant_id TEXT NOT NULL REFERENCES ccyc_participants(id) ON DELETE CASCADE,rotation INTEGER NOT NULL,expires_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS ccyc_portal_sessions_participant ON ccyc_portal_sessions(participant_id);
CREATE TABLE IF NOT EXISTS ccyc_templates (id TEXT PRIMARY KEY,title TEXT NOT NULL,media_type TEXT NOT NULL,image_base64 TEXT NOT NULL,name_y REAL NOT NULL,created_at TEXT NOT NULL);
UPDATE ccyc_participants SET attendance_review='approved',reviewed_at=coalesce(reviewed_at,attended_at),reviewed_by=coalesce(reviewed_by,'V2 migration') WHERE status='approved' AND attended_at IS NOT NULL AND attendance_review='unreviewed';

UPDATE ccyc_participants SET name=upper(trim(name)) WHERE cert_ref IS NULL AND name<>upper(trim(name));
