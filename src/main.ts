import { createClient } from "@/client";
import { createConnection } from "@/connection";
import { logger } from "@/logger";

const { client, store } = createClient();
const connection = createConnection(client, { exit: (code) => close(code) });

let closing = false;

async function close(code: number): Promise<void> {
  if (closing) return;

  closing = true;
  connection.stop();

  try {
    await client.disconnect();
  } catch (error) {
    logger.error("failed to disconnect client", { error });
  }

  try {
    await store.destroy();
  } catch (error) {
    logger.error("failed to close store", { error });
  }

  process.exit(code);
}

process.on("SIGINT", () => void close(0));
process.on("SIGTERM", () => void close(0));

process.on("uncaughtException", (error) => {
  logger.error("uncaught exception", { error });
  void close(1);
});

process.on("unhandledRejection", (error) => {
  logger.error("unhandled rejection", { error });
  void close(1);
});

await connection.start();
