export const pragmas = `
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
  PRAGMA temp_store = MEMORY;
  PRAGMA cache_size = -16000;
`;

export const schema = `
  CREATE TABLE IF NOT EXISTS contacts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    push_name    TEXT,
    username     TEXT,
    jid_pn       TEXT UNIQUE,
    jid_lid      TEXT UNIQUE,
    update_at    INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS prefixes (
    position INTEGER PRIMARY KEY,
    value    TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS menu_profile (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    url         TEXT NOT NULL DEFAULT '',
    title       TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    update_at   INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS menu_active_media (
    kind      TEXT PRIMARY KEY CHECK (kind IN ('thumbnail', 'favicon')),
    image     BLOB NOT NULL,
    message   BLOB NOT NULL,
    update_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS menu_default_media (
    kind      TEXT PRIMARY KEY CHECK (kind IN ('thumbnail', 'favicon')),
    image     BLOB NOT NULL,
    message   BLOB,
    update_at INTEGER NOT NULL DEFAULT (unixepoch())
  );

  CREATE TABLE IF NOT EXISTS menu_saved_media (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    kind      TEXT NOT NULL CHECK (kind IN ('thumbnail', 'favicon')),
    name      TEXT NOT NULL,
    image     BLOB NOT NULL,
    update_at INTEGER NOT NULL DEFAULT (unixepoch()),
    UNIQUE (kind, name)
  );

  CREATE INDEX IF NOT EXISTS idx_menu_saved_media_kind ON menu_saved_media (kind, id);
`;
