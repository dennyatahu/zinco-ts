import { definePlugin, pluginRegistry } from "@/modules/plugins";

export default definePlugin({
  name: "reload",
  commands: ["r"],
  category: "owner",
  bypassPrefix: true,
  ownerOnly: true,

  run: async ({ m }) => {
    await pluginRegistry.reload();

    const { plugins, commandCount, failures } = pluginRegistry;

    return m.reply(
      [
        `Loaded ${plugins.length} plugins (${commandCount} commands).`,
        ...failures.map(({ path, message }) => `Failed: ${path}: ${message}`),
      ].join("\n"),
    );
  },
});
