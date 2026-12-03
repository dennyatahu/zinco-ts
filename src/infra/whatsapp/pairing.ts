import type { WaClient } from "zapo-js";

import { config } from "@config";
import { logger } from "@/infra/logger";

const formatPairingCode = (code: string): string =>
  code.replace(/[^A-Za-z0-9]/g, "").replace(/^(.{4})(.+)$/, "$1-$2");

export function registerPairing(client: WaClient): void {
  let requested = false;

  const requestCode = async (): Promise<void> => {
    requested = true;

    try {
      await client.auth.requestPairingCode(config.botPn, true);
    } catch (error) {
      requested = false;
      logger.error("failed to request pairing code", { error });
    }
  };

  client.on("auth_pairing_code", ({ code }) => {
    logger.info("pairing code ready, enter it on your phone", {
      code: formatPairingCode(code),
    });
  });

  client.on("auth_paired", ({ credentials }) => {
    requested = false;
    logger.info("device paired successfully", { jid: credentials.meJid });
  });

  client.on("auth_qr", () => {
    if (!requested) void requestCode();
  });

  client.on("auth_pairing_required", ({ forceManual }) => {
    if (forceManual) void requestCode();
  });

  client.on("connection", ({ status }) => {
    if (status === "close") requested = false;
  });
}
