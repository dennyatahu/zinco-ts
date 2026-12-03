import type { WaClient } from "zapo-js";

import { logger } from "@/infra/logger";
import { menuManager } from "@/modules/menu/menu-manager";

export function registerMenu(client: WaClient): void {
  menuManager.load();

  void menuManager.syncDefaults();

  client.on("connection", (event) => {
    if (event.status !== "open") return;

    menuManager.prepare(client).catch((error: unknown) => {
      logger.warn("menu warm-up failed", { error });
    });
  });
}
