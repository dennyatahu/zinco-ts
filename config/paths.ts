import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "..");
const data = resolve(root, "data");

mkdirSync(data, { recursive: true });

export const paths = {
  root,
  data,
  sessionDb: resolve(data, "session.sqlite"),
  appDb: resolve(data, "database.sqlite"),
  plugins: resolve(root, "src", "plugins"),
} as const;
