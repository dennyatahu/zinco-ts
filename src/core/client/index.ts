import { createSqliteStore } from "@zapo-js/store-sqlite";
import { createStore, WaClient } from "zapo-js";

import { config } from "@/core/config";
import { registerAuth } from "@/core/client/auth";
import {
  batchSizes,
  cacheLayer,
  cacheProviders,
  cacheTtlMs,
  clientOptions,
  providers,
} from "@/core/client/options";
import { logger } from "@/shared/logger";

export function createClient() {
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
      store,
      sessionId: config.sessionId,
    },
    logger,
  );

  registerAuth(client);

  return { client, store };
}
