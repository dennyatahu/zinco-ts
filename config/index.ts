import { env } from "./env";
import { paths } from "./paths";

export const config = {
  botPn: env.botPn,
  owners: new Set(env.owners) as ReadonlySet<string>,
  logLevel: env.logLevel,
  sessionId: "default",
  menu: {
    title: env.menuTitle,
    description: env.menuDescription,
  },
  paths,
} as const;
