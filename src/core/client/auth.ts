import type { WaClient } from "zapo-js";

import { config } from "@/core/config";
import { logger } from "@/shared/logger";

const formatPairingCode = (code: string): string =>
  code.replace(/[^A-Za-z0-9]/g, "").replace(/^(.{4})(.+)$/, "$1-$2");

export function registerAuth(client: WaClient): void {
  let requested = false;

  const request = async (): Promise<void> => {
    requested = true;

    try {
      await client.auth.requestPairingCode(config.botPn, true);
    } catch (error) {
      requested = false;
      logger.error("Failed to request pairing code", { error });
    }
  };

  client.on("auth_pairing_code", ({ code }) => {
    logger.info("Pairing code ready, enter it on your phone", {
      code: formatPairingCode(code),
    });
  });

  client.on("auth_paired", ({ credentials }) => {
    requested = false;
    logger.info("Device paired successfully", { jid: credentials.meJid });
  });

  client.on("auth_qr", () => {
    if (requested) return;
    void request();
  });

  client.on("auth_pairing_required", ({ forceManual }) => {
    if (!forceManual) return;
    void request();
  });

  client.on("connection", (event) => {
    if (event.status === "close") requested = false;
  });
}
