import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const logLevels = ["trace", "debug", "info", "warn", "error", "silent"] as const;

type LogLevelName = (typeof logLevels)[number];

const getEnv = (name: string): string => Bun.env[name] ?? "";

const getLogLevel = (): LogLevelName => {
  const level = getEnv("LOG_LEVEL");
  return logLevels.includes(level as LogLevelName) ? (level as LogLevelName) : "info";
};

const botPn = getEnv("BOT_PN");

if (!/^\d{8,15}$/.test(botPn)) {
  console.error("BOT_PN is missing or invalid, set it in .env (format 628xxxxxxxxxx)");
  process.exit(1);
}

const data = resolve(import.meta.dir, "..", "..", "data");

mkdirSync(data, { recursive: true });

export const config = {
  botPn,
  owners: getEnv("OWNERS")
    .split(",")
    .map((owner) => owner.trim())
    .filter(Boolean),
  sessionId: "default",
  logLevel: getLogLevel(),
  paths: {
    data,
    session: resolve(data, "session.sqlite"),
    database: resolve(data, "database.sqlite"),
  },
} as const;
