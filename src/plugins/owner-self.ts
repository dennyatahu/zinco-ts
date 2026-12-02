import { Plugin } from "@/plugin";
import { selfManager } from "@/managers";
import { splitString } from "@/utils";

const usage = "Usage: self [on|off|-h]";

const help = [
  usage,
  "self on - enable self mode",
  "self off - disable self mode",
  "self -h - show this help",
].join("\n");

export default Plugin({
  props: {
    name: "self manager",
    commands: ["self"],
    category: "owner",
    options: {
      bypassPrefix: true,
      ownerOnly: true,
    },
  },
  fn: ({ m, text }) => {
    const { first } = splitString(text);

    switch (first) {
      case undefined:
        return m.reply(`Self mode is ${selfManager.isOn ? "on" : "off"}.`);
      case "on":
        return m.reply(selfManager.enable().message);
      case "off":
        return m.reply(selfManager.disable().message);
      case "-h":
        return m.reply(help);
      default:
        return m.reply(usage);
    }
  },
});
