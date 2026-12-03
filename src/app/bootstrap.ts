import { createConnection } from "@/connection";
import { registerDispatcher } from "@/app/dispatcher";
import { createShutdown, registerProcessHandlers } from "@/app/lifecycle";
import { createWhatsAppClient } from "@/infra/whatsapp";
import { registerMenu } from "@/modules/menu";
import { pluginRegistry } from "@/modules/plugins";
import { pStore } from "@/modules/P";
import { selfMode } from "@/modules/self";

export async function bootstrap(): Promise<void> {
  const { client, store } = createWhatsAppClient();

  pStore.load();
  selfMode.load();
  registerMenu(client);
  await pluginRegistry.reload();
  registerDispatcher(client);

  const connection = createConnection(client, { exit: (code) => shutdown(code) });
  const shutdown = createShutdown({ client, store, connection });

  registerProcessHandlers(shutdown);

  await connection.start();
}
