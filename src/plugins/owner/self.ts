import { definePlugin } from "@/modules/plugins";
import { selfMode } from "@/modules/self";
import { splitFirstWord } from "@/shared/split-first-word";

const usage = "Usage: self [on|off|-h]";

const help = [
  usage,
  "self on - enable self mode",
  "self off - disable self mode",
  "self -h - show this help",
].join("\n");

export default definePlugin({
  name: "self",
  commands: ["self"],
  category: "owner",
  bypassPrefix: true,
  ownerOnly: true,

  run: ({ m, text }) => {
    switch (splitFirstWord(text).head) {
      case undefined:
        return m.reply(`Self mode is ${selfMode.enabled ? "on" : "off"}.`);
      case "on":
        return m.reply(selfMode.enable().message);
      case "off":
        return m.reply(selfMode.disable().message);
      case "-h":
        return m.reply(help);
      default:
        return m.reply(usage);
    }
  },
});
