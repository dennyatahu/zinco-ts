import type { WaCacheDomain } from "zapo-js";

import { fromKeys, mapValues } from "@/shared/object";
import { minutesToMs } from "@/shared/time";

type LayeredDomain = "session" | "identity" | "senderKey" | "privacyToken";

interface LayerSpec {
  readonly ttlMinutes: number;
  readonly limit: number;
}

const cacheDomains = [
  "retry",
  "groupMetadata",
  "chatMetadata",
  "deviceList",
  "messageSecret",
] as const satisfies readonly WaCacheDomain[];

const ttlMinutes = {
  retry: 1,
  groupMetadata: 5,
  chatMetadata: 30,
  deviceList: 5,
  messageSecret: 30,
} satisfies Record<(typeof cacheDomains)[number], number>;

const layerSpecs = {
  session: { ttlMinutes: 5, limit: 2_000 },
  identity: { ttlMinutes: 10, limit: 5_000 },
  senderKey: { ttlMinutes: 10, limit: 2_000 },
  privacyToken: { ttlMinutes: 30, limit: 5_000 },
} satisfies Record<LayeredDomain, LayerSpec>;

export const cacheProviders = fromKeys(cacheDomains, "sqlite" as const);

export const cacheTtlMs = {
  retryMs: minutesToMs(ttlMinutes.retry),
  groupMetadataMs: minutesToMs(ttlMinutes.groupMetadata),
  chatMetadataMs: minutesToMs(ttlMinutes.chatMetadata),
  deviceListMs: minutesToMs(ttlMinutes.deviceList),
  messageSecretMs: minutesToMs(ttlMinutes.messageSecret),
} as const;

export const cacheLayer = {
  session: true,
  identity: true,
  senderKey: true,
  privacyToken: true,
  limits: mapValues(layerSpecs, ({ limit }) => limit),
  ttlMs: {
    sessionMs: minutesToMs(layerSpecs.session.ttlMinutes),
    identityMs: minutesToMs(layerSpecs.identity.ttlMinutes),
    senderKeyMs: minutesToMs(layerSpecs.senderKey.ttlMinutes),
    privacyTokenMs: minutesToMs(layerSpecs.privacyToken.ttlMinutes),
  },
} as const;
