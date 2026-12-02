import { Database } from "bun:sqlite";

import { config } from "@config";

export const db = new Database(config.paths.database);

db.run(`
  PRAGMA busy_timeout = 5000;
  PRAGMA journal_mode = WAL;
  PRAGMA synchronous = NORMAL;
  PRAGMA foreign_keys = ON;
`);

db.run(`
  CREATE TABLE IF NOT EXISTS contacts (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    push_name    TEXT,
    username     TEXT,
    jid_pn       TEXT UNIQUE,
    jid_lid      TEXT UNIQUE,
    update_at    INTEGER NOT NULL DEFAULT (unixepoch())
  );
`);

db.run(`
  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );
`);

db.run(`
  CREATE TABLE IF NOT EXISTS prefixes (
    position INTEGER PRIMARY KEY,
    value    TEXT NOT NULL UNIQUE
  );
`);

export function transaction<T>(fn: () => T): T {
  return db.transaction(fn)();
}

export function getSetting(key: string): string | undefined {
  const row = db
    .query<{ value: string }, [string]>("SELECT value FROM settings WHERE key = ?")
    .get(key);

  return row?.value;
}

export function setSetting(key: string, value: string): void {
  db.run(
    `
      INSERT INTO settings (key, value) VALUES (?, ?)
      ON CONFLICT(key) DO UPDATE SET value = excluded.value
    `,
    [key, value],
  );
}
