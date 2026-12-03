import type { WaClientOptions } from "zapo-js";

export const clientOptions = {
  deviceBrowser: "chrome",
  markOnlineOnConnect: false,
  recoverFromClientTooOld: true,
  iqTimeoutMs: 30_000,
  keepAliveIntervalMs: 25_000,
  deadSocketTimeoutMs: 60_000,
  mediaTimeoutMs: 120_000,
  appStateSyncTimeoutMs: 60_000,
  messageAckTimeoutMs: 30_000,
  messageMaxAttempts: 3,
  messageRetryDelayMs: 1_000,
  connectTimeoutMs: 20_000,
  reconnectIntervalMs: 3_000,
  maxReconnectAttempts: 20,
  writeBehind: {
    maxPendingKeys: 2000,
    maxWriteConcurrency: 4,
    flushTimeoutMs: 2_000,
  },
  history: {
    enabled: true,
    requireFullSync: true,
    groupBundles: false,
  },
  chatEvents: {
    emitSnapshotMutations: true,
  },
  addons: {
    autoDecrypt: true,
    persistAllSecrets: true,
  },
  media: {
    generateThumbnail: true,
    normalizeVoiceNote: true,
  },
} as const satisfies Omit<WaClientOptions, "store" | "sessionId">;
