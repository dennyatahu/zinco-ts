import { Database } from "bun:sqlite";

import { config } from "@/core/config";

export const db = new Database(config.paths.database);

db.run(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    push_name TEXT,
    username TEXT,
    display_name TEXT,
    jid_pn TEXT UNIQUE,
    jid_lid TEXT UNIQUE,
    username_checked_at INTEGER,
    source TEXT,
    source_updated_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CHECK (jid_pn IS NOT NULL OR jid_lid IS NOT NULL)
  );

  CREATE INDEX IF NOT EXISTS contacts_username
    ON contacts (username) WHERE username IS NOT NULL;
  CREATE INDEX IF NOT EXISTS contacts_display_name
    ON contacts (display_name) WHERE display_name IS NOT NULL;
  CREATE INDEX IF NOT EXISTS contacts_username_checked_at
    ON contacts (username_checked_at);
  CREATE INDEX IF NOT EXISTS contacts_updated_at
    ON contacts (updated_at);
`);

export function closeContactsDatabase(): void {
  db.run("PRAGMA optimize");
  db.close();
}
