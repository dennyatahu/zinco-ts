import type { WaSqliteBatchSizeSelection } from "@zapo-js/store-sqlite";
import type { WaCacheDomain, WaClientOptions, WaStoreDomain } from "zapo-js";

import { createHistorySink } from "@/features/contacts/history";

type CacheLayerDomain = "session" | "identity" | "senderKey" | "privacyToken";

interface CachedDomainOptions {
  readonly ttlMinutes: number;
  readonly limit: number;
}

export const batchSizes = {
  deviceList: 900,
  signalPreKey: 900,
  signalHasSession: 300,
} satisfies WaSqliteBatchSizeSelection;

const domains = [
  "auth",
  "signal",
  "preKey",
  "session",
  "identity",
  "senderKey",
  "appState",
  "privacyToken",
  "messages",
  "threads",
  "contacts",
] as const satisfies readonly WaStoreDomain[];

const cacheDomains = [
  "retry",
  "groupMetadata",
  "chatMetadata",
  "deviceList",
  "messageSecret",
] as const satisfies readonly WaCacheDomain[];

const cacheTtlMinutes = {
  retry: 1,
  groupMetadata: 5,
  chatMetadata: 30,
  deviceList: 5,
  messageSecret: 30,
} satisfies Record<(typeof cacheDomains)[number], number>;

const cachedDomains = {
  session: { ttlMinutes: 5, limit: 2_000 },
  identity: { ttlMinutes: 10, limit: 5_000 },
  senderKey: { ttlMinutes: 10, limit: 2_000 },
  privacyToken: { ttlMinutes: 30, limit: 5_000 },
} satisfies Record<CacheLayerDomain, CachedDomainOptions>;

const toMs = (minutes: number): number => minutes * 60_000;

const mapRecord = <K extends string, V, R>(
  record: Record<K, V>,
  map: (key: K, value: V) => R,
): Record<K, R> =>
  Object.fromEntries(
    (Object.entries(record) as [K, V][]).map(([key, value]) => [key, map(key, value)]),
  ) as Record<K, R>;

export const cacheTtlMs = {
  retryMs: toMs(cacheTtlMinutes.retry),
  groupMetadataMs: toMs(cacheTtlMinutes.groupMetadata),
  chatMetadataMs: toMs(cacheTtlMinutes.chatMetadata),
  deviceListMs: toMs(cacheTtlMinutes.deviceList),
  messageSecretMs: toMs(cacheTtlMinutes.messageSecret),
} as const;

export const providers = {
  ...Object.fromEntries(domains.map((domain) => [domain, "sqlite"] as const)),
  contacts: "sqlite",
} as Record<(typeof domains)[number], "sqlite" | "none">;

export const cacheProviders = Object.fromEntries(
  cacheDomains.map((domain) => [domain, "sqlite"] as const),
) as Record<(typeof cacheDomains)[number], "sqlite">;

export const cacheLayer = {
  session: true,
  identity: true,
  senderKey: true,
  privacyToken: true,
  limits: mapRecord(cachedDomains, (_, { limit }) => limit),
  ttlMs: {
    sessionMs: toMs(cachedDomains.session.ttlMinutes),
    identityMs: toMs(cachedDomains.identity.ttlMinutes),
    senderKeyMs: toMs(cachedDomains.senderKey.ttlMinutes),
    privacyTokenMs: toMs(cachedDomains.privacyToken.ttlMinutes),
  },
} as const;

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
    sink: createHistorySink(),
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
