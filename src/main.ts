import { createClient, createConnection } from "@/core";
import { closeContactsDatabase, contactStore, registerContactSync } from "@/features/contacts";
import { logger } from "@/shared";

const { client, store } = createClient();
const connection = createConnection(client, { exit: (code) => close(code) });

registerContactSync(client, store);

logger.info("Contacts in database", { total: contactStore.count() });

let closing = false;

async function close(code: number): Promise<void> {
  if (closing) return;

  closing = true;
  connection.stop();

  try {
    await client.disconnect();
  } catch (error) {
    logger.error("Failed to disconnect client", { error });
  }

  try {
    await store.destroy();
  } catch (error) {
    logger.error("Failed to close store", { error });
  }

  try {
    closeContactsDatabase();
  } catch (error) {
    logger.error("Failed to close database", { error });
  }

  process.exit(code);
}

process.on("SIGINT", () => void close(0));
process.on("SIGTERM", () => void close(0));

process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", { error });
  void close(1);
});

process.on("unhandledRejection", (error) => {
  logger.error("Unhandled rejection", { error });
  void close(1);
});

await connection.start();
