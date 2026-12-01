import type { WaClient } from "zapo-js";

import { classify, contactStore, normalizeJid } from "@/features/contacts/store";
import { logger } from "@/shared/logger";

type Groups = Awaited<ReturnType<WaClient["group"]["queryAllGroups"]>>;

const USERNAME_CHUNK_SIZE = 50;
const USERNAME_CHUNK_DELAY_MS = 1_000;
const USERNAME_RECHECK_MS = 7 * 24 * 60 * 60 * 1_000;
const FULL_REFRESH_INTERVAL_MS = 30 * 60 * 1_000;

const collectGroupContacts = (groups: Groups) => {
  const unique = new Map<string, Parameters<typeof contactStore.upsert>[0]>();

  const add = (input: Parameters<typeof contactStore.upsert>[0]): void => {
    const key = input.jidPn ?? input.jidLid;

    if (!key) return;

    const previous = unique.get(key);

    unique.set(key, {
      jidPn: input.jidPn ?? previous?.jidPn,
      jidLid: input.jidLid ?? previous?.jidLid,
      username: input.username ?? previous?.username,
      displayName: input.displayName ?? previous?.displayName,
      source: input.source ?? previous?.source,
      at: input.at ?? previous?.at,
    });
  };

  for (const group of groups) {
    add({
      ...classify(group.owner, group.ownerPhoneNumber),
      username: group.ownerUsername,
      source: "group_owner",
    });

    for (const participant of group.participants) {
      add({
        ...classify(participant.jid, participant.lid, participant.phoneNumber),
        username: participant.username,
        displayName: participant.displayName,
        source: "group",
      });
    }
  }

  return [...unique.values()];
};

export function createFetchers(client: WaClient) {
  let groupsRunning = false;
  let usernamesRunning = false;
  let pendingRefresh = false;
  let pendingAll = false;
  let lastFullRefresh = 0;

  const syncSelf = async (ownUsername?: string | null): Promise<void> => {
    const credentials = client.getCredentials();
    if (!credentials) return;

    let username = ownUsername;

    if (username === undefined) {
      try {
        username = (await client.profile.getOwnUsername()).username;
      } catch (error) {
        logger.warn("Failed to fetch own username", { error });
      }
    }

    contactStore.upsert({
      ...classify(credentials.meJid, credentials.meLid),
      pushName: credentials.meDisplayName ?? credentials.pushName,
      username,
      source: "self",
      at: Date.now(),
    });
  };

  const syncGroups = async (): Promise<boolean> => {
    if (groupsRunning) return false;

    groupsRunning = true;

    try {
      const groups = await client.group.queryAllGroups();
      contactStore.upsertMany(collectGroupContacts(groups));
      return true;
    } catch (error) {
      logger.error("Failed to synchronize group contacts", { error });
      return false;
    } finally {
      groupsRunning = false;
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

        logger.debug("Username batch response", {
          requested: chunk.length,
          answered: results.length,
          sample: results.slice(0, 2).map((result) => result.username),
        });

        const answered = new Set<string>();

        for (const result of results) {
          const jid = normalizeJid(result.jid);
          if (!jid) continue;

          answered.add(jid);

          contactStore.upsert({
            ...classify(jid),
            username: result.username,
            source: "username_fetch",
            at: Date.now(),
          });

          if (result.username) found += 1;
        }

        const checkedIds = chunk
          .filter((record) => {
            const jid = normalizeJid(record.jid);
            return jid !== null && answered.has(jid);
          })
          .map((record) => record.id);

        if (checkedIds.length > 0) contactStore.markUsernameChecked(checkedIds, Date.now());
      } catch (error) {
        logger.warn("Failed to fetch usernames", { error });
        break;
      }

      await Bun.sleep(USERNAME_CHUNK_DELAY_MS);
    }

    return found;
  };

  const toTargets = () =>
    contactStore
      .findUsernameUnchecked(Date.now() - USERNAME_RECHECK_MS)
      .flatMap((record) => {
        const jid = record.jidLid ?? record.jidPn;
        return jid ? [{ id: record.id, jid }] : [];
      });

  const runRefresh = async (all: boolean): Promise<void> => {
    if (usernamesRunning) {
      if (all) pendingAll = true;
      else pendingRefresh = true;
      return;
    }

    usernamesRunning = true;

    try {
      const targets = all
        ? contactStore.findAll().flatMap((record) => {
            const jid = record.jidLid ?? record.jidPn;
            return jid ? [{ id: record.id, jid }] : [];
          })
        : toTargets();

      await fetchUsernames(targets);
    } finally {
      usernamesRunning = false;

      if (pendingAll || pendingRefresh) {
        const again = pendingAll;
        pendingAll = false;
        pendingRefresh = false;
        queueMicrotask(() => void runRefresh(again));
      }
    }
  };

  const refreshMissingUsernames = async (): Promise<void> => runRefresh(false);

  const refreshAllUsernames = async (): Promise<void> => {
    if (Date.now() - lastFullRefresh < FULL_REFRESH_INTERVAL_MS) {
      pendingAll = true;
      return;
    }

    lastFullRefresh = Date.now();
    await runRefresh(true);
  };

  return {
    syncSelf,
    syncGroups,
    refreshMissingUsernames,
    refreshAllUsernames,
  };
}
