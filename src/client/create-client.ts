import { createSqliteStore } from "@zapo-js/store-sqlite";
import { createStore, WaClient, type WaHistorySyncSink } from "zapo-js";

import { config } from "@config";
import { registerAuth } from "@/client/pairing";
import {
  batchSizes,
  cacheLayer,
  cacheProviders,
  cacheTtlMs,
  clientOptions,
  providers,
} from "@/client/settings";
import { logger } from "@/logger";

export function createClient(historySink?: WaHistorySyncSink) {
  const sqlite = createSqliteStore({
    path: config.paths.session,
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
    providers,
    cacheProviders,
    cacheLayer,
    memory: { cacheTtlMs },
    logger,
  });

  const client = new WaClient(
    {
      ...clientOptions,
      ...(historySink
        ? { history: { ...clientOptions.history, sink: historySink } }
        : {}),
      store,
      sessionId: config.sessionId,
    },
    logger,
  );

  registerAuth(client);

  return { client, store };
}
