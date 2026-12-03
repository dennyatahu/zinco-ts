import { database } from "@/infra/database/client";

const selectValue = database.query<{ value: string }, [string]>(
  "SELECT value FROM settings WHERE key = ?",
);

const upsertValue = database.query<null, [string, string]>(
  `
    INSERT INTO settings (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `,
);

export const settings = {
  get: (key: string): string | undefined => selectValue.get(key)?.value,
  set: (key: string, value: string): void => {
    upsertValue.run(key, value);
  },
};
