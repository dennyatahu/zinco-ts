import { pluginManager } from "@/managers";
import { Plugin } from "@/plugin";

export default Plugin({
  props: {
    name: "reload",
    commands: ["r"],
    category: "owner",
    options: {
      bypassPrefix: true,
      ownerOnly: true,
    },
  },

  fn: async ({ m }) => {
    await pluginManager.load();

    const commands = new Set(
      pluginManager.array.flatMap((plugin) =>
        plugin.props.commands.map((command) => command.toLowerCase()),
      ),
    ).size;

    const lines = [
      `Loaded ${pluginManager.array.length} plugins (${commands} commands).`,
      ...pluginManager.failures.map(
        (failure) => `Failed: ${failure.path}: ${failure.message}`,
      ),
    ];

    return m.reply(lines.join("\n"));
  },
});
