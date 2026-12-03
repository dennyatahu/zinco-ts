import type { WaClient } from "zapo-js";

import { sessionClearPolicy } from "@/connection/constants";

export async function waitForSessionClear(client: WaClient): Promise<void> {
  const deadline = Date.now() + sessionClearPolicy.timeoutMs;

  while (client.getCredentials() && Date.now() < deadline) {
    await Bun.sleep(sessionClearPolicy.pollMs);
  }

  await Bun.sleep(sessionClearPolicy.settleMs);
}
