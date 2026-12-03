import { createConnection } from "@/connection";
import { registerDispatcher } from "@/app/dispatcher";
import { createShutdown, registerProcessHandlers } from "@/app/lifecycle";
import { createWhatsAppClient } from "@/infra/whatsapp";
import { pluginRegistry } from "@/modules/plugins";
import { prefixStore } from "@/modules/prefix";
import { selfMode } from "@/modules/self";

export async function bootstrap(): Promise<void> {
  const { client, store } = createWhatsAppClient();

  prefixStore.load();
  selfMode.load();
  await pluginRegistry.reload();
  registerDispatcher(client);

  const connection = createConnection(client, { exit: (code) => shutdown(code) });
  const shutdown = createShutdown({ client, store, connection });

  registerProcessHandlers(shutdown);

  await connection.start();
}
