import { definePlugin } from "@/modules/plugins";
import { prefixStore } from "@/modules/prefix";
import { splitFirstWord } from "@/shared/split-first-word";

const usage = "Usage: prefix [on|off|add <text>|del <prefix|index>|-h]";

const help = [
  usage,
  "prefix on - enable prefix mode",
  "prefix off - disable prefix mode",
  "prefix add <text> - add a prefix",
  "prefix del <prefix|index> - delete a prefix",
  "prefix -h - show this help",
].join("\n");

const formatStatus = (): string => {
  const { enabled, prefixes } = prefixStore.snapshot();
  const list = prefixes.map((value, index) => `  ${index + 1}: "${value}",`).join("\n");

  return `status: ${enabled ? "on" : "off"}\n\`\`\`prefix: {\n${list}\n}\`\`\``;
};

export default definePlugin({
  name: "prefix",
  commands: ["prefix"],
  category: "owner",
  bypassPrefix: true,
  ownerOnly: true,

  run: ({ m, text }) => {
    const { head, tail } = splitFirstWord(text);

    switch (head) {
      case undefined:
        return m.reply(formatStatus());
      case "on":
        return m.reply(prefixStore.enable().message);
      case "off":
        return m.reply(prefixStore.disable().message);
      case "add":
        return m.reply(prefixStore.add(tail).message);
      case "del":
        return m.reply(tail ? prefixStore.remove(tail).message : usage);
      case "-h":
        return m.reply(help);
      default:
        return m.reply(usage);
    }
  },
});
