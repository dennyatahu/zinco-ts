import type { WaSqliteBatchSizeSelection } from "@zapo-js/store-sqlite";
import type { WaStoreDomain } from "zapo-js";

import { fromKeys } from "@/shared/object";

const storeDomains = [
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

export const batchSizes = {
  deviceList: 900,
  signalPreKey: 900,
  signalHasSession: 300,
} satisfies WaSqliteBatchSizeSelection;

export const storeProviders = fromKeys(storeDomains, "sqlite" as const);
