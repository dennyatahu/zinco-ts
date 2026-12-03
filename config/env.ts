const logLevels = ["trace", "debug", "info", "warn", "error", "silent"] as const;

export type LogLevelName = (typeof logLevels)[number];

const readEnv = (name: string): string => Bun.env[name]?.trim() ?? "";

const parseList = (value: string): string[] =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parseLogLevel = (value: string): LogLevelName =>
  logLevels.find((level) => level === value) ?? "info";

const requireBotPn = (): string => {
  const value = readEnv("BOT_PN");

  if (!/^\d{8,15}$/.test(value)) {
    console.error("missing or invalid BOT_PN, set it in .env (format 628xxxxxxxxxx)");
    process.exit(1);
  }

  return value;
};

export const env = {
  botPn: requireBotPn(),
  owners: parseList(readEnv("OWNER")),
  logLevel: parseLogLevel(readEnv("LOG_LEVEL")),
  menuTitle: readEnv("TITLE_MENU") || "Zinco",
  menuDescription: readEnv("DESC_MENU") || "WhatsApp bot built with zapo-js and TypeScript.",
} as const;
