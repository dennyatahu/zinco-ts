import { createClient } from "@/client";
import { createConnection } from "@/connection";
import { closeContactsDatabase } from "@/contacts/database";
import { createHistorySink } from "@/contacts/history";
import { contactStore } from "@/contacts/store";
import { registerContactSync } from "@/contacts/sync";
import { logger } from "@/logger";

const { client, store } = createClient(createHistorySink());
const connection = createConnection(client, { exit: (code) => void close(code) });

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
