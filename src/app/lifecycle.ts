import type { WaClient } from "zapo-js";

import { logger } from "@/infra/logger";
import type { Connection } from "@/connection";

export type Shutdown = (code: number) => Promise<void>;

interface ShutdownTargets {
  readonly client: WaClient;
  readonly store: { destroy(): unknown };
  readonly connection: Connection;
}

const attempt = async (failureMessage: string, task: () => unknown): Promise<void> => {
  try {
    await task();
  } catch (error) {
    logger.error(failureMessage, { error });
  }
};

export function createShutdown({ client, store, connection }: ShutdownTargets): Shutdown {
  let closing = false;

  return async (code) => {
    if (closing) return;
    closing = true;

    connection.stop();

    await attempt("failed to disconnect client", () => client.disconnect());
    await attempt("failed to close store", () => store.destroy());

    process.exit(code);
  };
}

export function registerProcessHandlers(shutdown: Shutdown): void {
  for (const signal of ["SIGINT", "SIGTERM"] as const) {
    process.on(signal, () => void shutdown(0));
  }

  process.on("uncaughtException", (error) => {
    logger.error("uncaught exception", { error });
    void shutdown(1);
  });

  process.on("unhandledRejection", (error) => {
    logger.error("unhandled rejection", { error });
    void shutdown(1);
  });
}
