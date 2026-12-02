import { createRequire } from "node:module";
import util from "node:util";

import * as zapo from "zapo-js";

import { logger } from "@/logger";
import { pluginManager, prefixManager, selfManager } from "@/managers";
import type { PluginContext, PluginInstance } from "@/plugin";

const require = createRequire(import.meta.url);

const stringify = (value: unknown): string =>
  typeof value === "string" ? value : util.inspect(value);

export interface CreateEvalPluginOptions {
  readonly name: string;
  readonly trigger: string;
  readonly wrap?: (code: string) => string;
}

export const createEvalPlugin = ({
  name,
  trigger,
  wrap = (code: string): string => code,
}: CreateEvalPluginOptions): PluginInstance => ({
  props: {
    name,
    commands: [trigger],
    category: "owner",
    options: {
      bypassPrefix: true,
      ownerOnly: true,
    },
  },

  fn: async (ctx: PluginContext) => {
    const { client, jid, m, q, prefix, text } = ctx;

    const code = text?.trimStart();
    const command = trigger;

    if (!code) return m.reply(`*Usage*\n▸ ${trigger} <code>`);

    try {
      const result = await eval(wrap(code));

      return await (q ?? m).reply(stringify(result));
    } catch (err) {
      logger.error("eval failed", { error: err, command });

      const message = err instanceof Error ? err.message : String(err);
      return await m.reply(`*Error*\n▸ ${message}`);
    }
  },
});
