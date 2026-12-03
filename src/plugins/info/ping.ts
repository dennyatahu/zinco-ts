import { definePlugin } from "@/modules/plugins";

export default definePlugin({
  name: "ping",
  commands: ["ping", "p"],
  category: "info",
  bypassPrefix: true,

  run: async ({ client, jid, m }) => {
    const startedAt = performance.now();
    const { id } = await m.reply("pong!");
    const latencyMs = Math.round(performance.now() - startedAt);

    return client.message.send(jid, `${latencyMs} ms`, { editKey: { id } });
  },
});
