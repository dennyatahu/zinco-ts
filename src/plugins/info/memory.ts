import { definePlugin } from "@/modules/plugins";
import { formatBytes } from "@/shared/format-bytes";

export default definePlugin({
  name: "memory",
  commands: ["mem"],
  category: "info",
  bypassPrefix: true,

  run: ({ m }) => {
    const usage = process.memoryUsage();

    return m.reply(
      [
        "*Memory Usage:*",
        ...Object.entries(usage).map(([name, bytes]) => `${name}: ${formatBytes(bytes)}`),
      ].join("\n"),
    );
  },
});
