import { createRequire } from "node:module";
import util from "node:util";

import * as zapo from "zapo-js";

import { logger } from "@/infra/logger";
import { pluginRegistry, type PluginContext, type PluginDefinition } from "@/modules/plugins";
import { prefixStore } from "@/modules/prefix";
import { selfMode } from "@/modules/self";

const require = createRequire(import.meta.url);

const stringify = (value: unknown): string =>
  typeof value === "string" ? value : util.inspect(value);

export interface EvalPluginOptions {
  readonly name: string;
  readonly trigger: string;
  readonly wrapCode?: (code: string) => string;
}

export const createEvalPlugin = ({
  name,
  trigger,
  wrapCode = (code) => code,
}: EvalPluginOptions): PluginDefinition => ({
  name,
  commands: [trigger],
  category: "owner",
  bypassPrefix: true,
  ownerOnly: true,

  run: async (context: PluginContext) => {
    const { client, jid, m, q, prefix, text } = context;

    const code = text?.trimStart();
    const command = trigger;

    if (!code) return m.reply(`Usage:\n ${trigger} <code>`);

    try {
      const result = await eval(wrapCode(code));

      return await (q ?? m).reply(stringify(result));
    } catch (error) {
      logger.error("eval failed", { error, command });

      const message = error instanceof Error ? error.message : String(error);
      return await m.reply(`Error💔:\n ${message}`);
    }
  },
});
