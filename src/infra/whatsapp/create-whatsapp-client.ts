import { createSqliteStore } from "@zapo-js/store-sqlite";
import { createStore, WaClient, type WaHistorySyncSink } from "zapo-js";

import { config } from "@config";
import { logger } from "@/infra/logger";
import {
  batchSizes,
  cacheLayer,
  cacheProviders,
  cacheTtlMs,
  clientOptions,
  storeProviders,
} from "@/infra/whatsapp/options";
import { registerPairing } from "@/infra/whatsapp/pairing";

export function createWhatsAppClient(historySink?: WaHistorySyncSink) {
  const sqlite = createSqliteStore({
    path: config.paths.sessionDb,
    pragmas: {
      cache_size: -32000,
      mmap_size: 268_435_456,
      wal_autocheckpoint: 1000,
      temp_store: "MEMORY",
    },
    batchSizes,
    cacheTtlMs,
    slowOperationThresholdMs: 150,
  });

  const store = createStore({
    backends: { sqlite },
    providers: storeProviders,
    cacheProviders,
    cacheLayer,
    memory: { cacheTtlMs },
    logger,
  });

  const client = new WaClient(
    {
      ...clientOptions,
      ...(historySink && { history: { ...clientOptions.history, sink: historySink } }),
      store,
      sessionId: config.sessionId,
    },
    logger,
  );

  registerPairing(client);

  return { client, store };
}
