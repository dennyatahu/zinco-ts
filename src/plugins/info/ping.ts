import { Plugin } from "@/plugin";

export default Plugin({
  props: {
    name: "ping",
    commands: ["ping", "p"],
    category: "info",
    options: {
      bypassPrefix: true,
    },
  },

  fn: async ({ client, jid, m }) => {
    const start = performance.now();
    const { id } = await m.reply("pong!");
    const latency = Math.round(performance.now() - start);

    return client.message.send(jid, `${latency} ms`, { editKey: { id } });
  },
});
