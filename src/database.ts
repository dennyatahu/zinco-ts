import { Database } from "bun:sqlite";

import { config } from "@/config";

const db = new Database(config.paths.database);

db.run(`
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA busy_timeout = 5000;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS contacts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    push_name TEXT,
    username TEXT,
    jid_pn TEXT UNIQUE,
    jid_lid TEXT UNIQUE,
    username_checked_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    CHECK (jid_pn IS NOT NULL OR jid_lid IS NOT NULL)
  );

  CREATE INDEX IF NOT EXISTS contacts_username
    ON contacts (username) WHERE username IS NOT NULL;
`);

const columns = db.query<{ name: string }, []>("PRAGMA table_info(contacts)").all();

if (!columns.some((column) => column.name === "username_checked_at")) {
  db.run("ALTER TABLE contacts ADD COLUMN username_checked_at INTEGER");
}

export { db };
