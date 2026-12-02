import type { WaClient } from "zapo-js";

import { CLEAR_SETTLE_MS, CLEAR_TIMEOUT_MS } from "@/connection/constants";

export const waitForSessionCleared = async (client: WaClient): Promise<void> => {
  const deadline = Date.now() + CLEAR_TIMEOUT_MS;

  while (client.getCredentials() && Date.now() < deadline) {
    await Bun.sleep(100);
  }

  await Bun.sleep(CLEAR_SETTLE_MS);
};
