export { backfillFromZapoStore } from "./backfill";
export { closeContactsDatabase, db } from "./database";
export { createFetchers } from "./fetchers";
export { createHistorySink } from "./history";
export { classify, contactStore, normalizeJid } from "./store";
export type { ContactInput, ContactRecord } from "./store";
export { registerContactSync } from "./sync";
