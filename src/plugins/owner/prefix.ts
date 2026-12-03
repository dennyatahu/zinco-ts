import { prefixManager } from "@/managers";
import { Plugin } from "@/plugin";
import { splitString } from "@/utils";

const usage = "Usage: prefix [on|off|add <text>|del <prefix|index>|-h]";

const help = [
  usage,
  "prefix on - enable prefix mode",
  "prefix off - disable prefix mode",
  "prefix add <text> - add a prefix",
  "prefix del <prefix|index> - delete a prefix",
  "prefix -h - show this help",
].join("\n");

export default Plugin({
  props: {
    name: "prefix",
    commands: ["prefix"],
    category: "owner",
    options: {
      bypassPrefix: true,
      ownerOnly: true,
    },
  },

  fn: ({ m, text }) => {
    const { first, rest } = splitString(text);

    switch (first) {
      case undefined: {
        const { isActive, prefixList } = prefixManager.getConfig();
        const list = prefixList
          .map((value, index) => `  ${index + 1}: "${value}",`)
          .join("\n");

        return m.reply(
          `status: ${isActive ? "on" : "off"}\n\`\`\`prefix: {\n${list}\n}\`\`\``,
        );
      }
      case "on":
        return m.reply(prefixManager.enablePrefix().message);
      case "off":
        return m.reply(prefixManager.disablePrefix().message);
      case "add": {
        const value = rest?.trim();
        if (!value) return m.reply("Prefix can't be empty.");

        return m.reply(prefixManager.addPrefix(value).message);
      }
      case "del":
        return m.reply(rest ? prefixManager.deletePrefix(rest).message : usage);
      case "-h":
        return m.reply(help);
      default:
        return m.reply(usage);
    }
  },
});
