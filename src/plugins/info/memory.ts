import { Plugin } from "@/plugin";
import { formatBytes } from "@/utils";

export default Plugin({
  props: {
    name: "memory",
    commands: ["mem"],
    category: "info",
    options: {
      bypassPrefix: true,
    },
  },

  fn: ({ m }) => {
    const { rss, heapTotal, heapUsed, external, arrayBuffers } =
      process.memoryUsage();

    return m.reply(
      [
        "memory usage:",
        `rss: ${formatBytes(rss)}`,
        `heapTotal: ${formatBytes(heapTotal)}`,
        `heapUsed: ${formatBytes(heapUsed)}`,
        `external: ${formatBytes(external)}`,
        `arrayBuffers: ${formatBytes(arrayBuffers)}`,
      ].join("\n"),
    );
  },
});
