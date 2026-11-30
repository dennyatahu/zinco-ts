import { isLidJid, isUserJid, toUserJid, type WaClient, type WaStore } from "zapo-js";

import { config } from "@/config";
import { contactStore, type ContactInput } from "@/store/contacts";
import { logger } from "@/utils/logger";

type Groups = Awaited<ReturnType<WaClient["group"]["queryAllGroups"]>>;

const USERNAME_CHUNK_SIZE = 50;
const USERNAME_CHUNK_DELAY_MS = 1_000;
const USERNAME_RECHECK_MS = 7 * 24 * 60 * 60 * 1_000;
const FULL_REFRESH_INTERVAL_MS = 30 * 60 * 1_000;

export const classify = (
  ...jids: (string | null | undefined)[]
): Pick<ContactInput, "jidPn" | "jidLid"> => {
  let jidPn: string | undefined;
  let jidLid: string | undefined;

  for (const jid of jids) {
    if (!jid) continue;

    const base = toUserJid(jid);

    if (isLidJid(base)) jidLid ??= base;
    else if (isUserJid(base)) jidPn ??= base;
  }

  return { jidPn, jidLid };
};

const collectGroupContacts = (groups: Groups): ContactInput[] => {
  const unique = new Map<string, ContactInput>();

  const add = (input: ContactInput): void => {
    const key = input.jidPn ?? input.jidLid;

    if (!key) return;

    const previous = unique.get(key);

    unique.set(key, {
      jidPn: input.jidPn ?? previous?.jidPn,
      jidLid: input.jidLid ?? previous?.jidLid,
      username: input.username ?? previous?.username,
    });
  };

  for (const group of groups) {
    add({ ...classify(group.owner, group.ownerPhoneNumber), username: group.ownerUsername });

    for (const participant of group.participants) {
      add({
        ...classify(participant.jid, participant.lid, participant.phoneNumber),
        username: participant.username,
      });
    }
  }

  return [...unique.values()];
};

export function createFetchers(client: WaClient, store: WaStore) {
  let groupsRunning = false;
  let usernamesRunning = false;
  let lastFullRefresh = 0;

  const syncSelf = async (): Promise<void> => {
    const credentials = client.getCredentials();

    if (!credentials) return;

    let username: string | undefined;

    try {
      username = (await client.profile.getOwnUsername()).username ?? undefined;
    } catch (error) {
      logger.warn("Failed to fetch own username", { error });
    }

    contactStore.upsert({
      ...classify(credentials.meJid, credentials.meLid),
      pushName: credentials.pushName,
      username,
    });
  };

  const syncGroups = async (): Promise<boolean> => {
    if (groupsRunning) return false;

    groupsRunning = true;

    try {
      const groups = await client.group.queryAllGroups();
      const total = contactStore.upsertMany(collectGroupContacts(groups));

      logger.info("Group contacts synchronized", { groups: groups.length, contacts: total });
      return true;
    } catch (error) {
      logger.error("Failed to synchronize group contacts", { error });
      return false;
    } finally {
      groupsRunning = false;
    }
  };

  const enrichFromStore = async (): Promise<void> => {
    try {
      const contacts = store.session(config.sessionId).contacts;
      let enriched = 0;

      for (const record of contactStore.findIncomplete()) {
        const jid = record.jidLid ?? record.jidPn;

        if (!jid) continue;

        const stored =
          (await contacts.getByJid(jid)) ??
          (record.jidPn ? await contacts.getByPhoneNumber(record.jidPn) : null);

        if (!stored) continue;
        if (!stored.pushName && !stored.username && !stored.lid && !stored.phoneNumber) continue;

        contactStore.upsert({
          ...classify(record.jidPn, record.jidLid, stored.jid, stored.lid, stored.phoneNumber),
          pushName: stored.pushName,
          username: stored.username,
        });
        enriched += 1;
      }

      logger.info("Contacts enriched from zapo store", { contacts: enriched });
    } catch (error) {
      logger.error("Failed to enrich contacts from zapo store", { error });
    }
  };

  const fetchUsernames = async (
    records: readonly { readonly id: number; readonly jid: string }[],
  ): Promise<number> => {
    let found = 0;

    for (let index = 0; index < records.length; index += USERNAME_CHUNK_SIZE) {
      const chunk = records.slice(index, index + USERNAME_CHUNK_SIZE);

      try {
        const results = await client.profile.getUsernames(chunk.map((record) => record.jid));

        for (const result of results) {
          if (!result.username) continue;

          contactStore.upsert({ ...classify(result.jid), username: result.username });
          found += 1;
        }

        contactStore.markUsernameChecked(
          chunk.map((record) => record.id),
          Date.now(),
        );
      } catch (error) {
        logger.warn("Failed to fetch usernames", { error });
        break;
      }

      await Bun.sleep(USERNAME_CHUNK_DELAY_MS);
    }

    return found;
  };

  const toTargets = (records: ReturnType<typeof contactStore.findAll>) =>
    records.flatMap((record) => {
      const jid = record.jidLid ?? record.jidPn;
      return jid ? [{ id: record.id, jid }] : [];
    });

  const refreshMissingUsernames = async (): Promise<void> => {
    if (usernamesRunning) return;

    usernamesRunning = true;

    try {
      const targets = toTargets(contactStore.findUsernameUnchecked(Date.now() - USERNAME_RECHECK_MS));
      const found = await fetchUsernames(targets);

      logger.info("Usernames refreshed", { checked: targets.length, found });
    } finally {
      usernamesRunning = false;
    }
  };

  const refreshAllUsernames = async (): Promise<void> => {
    if (usernamesRunning || Date.now() - lastFullRefresh < FULL_REFRESH_INTERVAL_MS) return;

    usernamesRunning = true;
    lastFullRefresh = Date.now();

    try {
      const targets = toTargets(contactStore.findAll());
      const found = await fetchUsernames(targets);

      logger.info("All usernames refreshed", { checked: targets.length, found });
    } finally {
      usernamesRunning = false;
    }
  };

  return {
    syncSelf,
    syncGroups,
    enrichFromStore,
    refreshMissingUsernames,
    refreshAllUsernames,
  };
}
