import type { WaClient, WaStore } from "zapo-js";

import { contactFromKey } from "@/serializers/contact";
import { serializeMessage } from "@/serializers";
import { contactStore } from "@/store/contacts";
import { classify, createFetchers } from "@/store/fetchers";
import { logger } from "@/utils/logger";

const ENRICH_DEBOUNCE_MS = 10_000;

export function registerContactSync(client: WaClient, store: WaStore): void {
  const fetchers = createFetchers(client, store);

  let completed = false;
  let starting = false;
  let enrichTimer: ReturnType<typeof setTimeout> | null = null;

  const safe = (name: string, run: () => void): void => {
    try {
      run();
    } catch (error) {
      logger.error(`Failed to store contact from ${name}`, { error });
    }
  };

  const start = async (): Promise<void> => {
    if (completed || starting) return;

    starting = true;

    try {
      await fetchers.syncSelf();
      completed = await fetchers.syncGroups();
      await fetchers.enrichFromStore();
      await fetchers.refreshMissingUsernames();
    } catch (error) {
      logger.error("Contact synchronization failed", { error });
    } finally {
      starting = false;
    }
  };

  const scheduleEnrich = (): void => {
    if (enrichTimer) clearTimeout(enrichTimer);

    enrichTimer = setTimeout(() => {
      enrichTimer = null;
      void fetchers.enrichFromStore();
    }, ENRICH_DEBOUNCE_MS);
  };

  client.on("connection", (event) => {
    if (event.status === "open") void start();
  });

  client.on("message", (event) => safe("message", () => void serializeMessage(event, client)));

  client.on("message_protocol", (event) =>
    safe("protocol message", () => void contactFromKey(event.key, event.pushName)),
  );

  client.on("message_unavailable", (event) =>
    safe("unavailable message", () => void contactFromKey(event.key, event.pushName)),
  );

  client.on("message_addon", (event) =>
    safe("addon", () => void contactFromKey(event.key, undefined)),
  );

  client.on("receipt", (event) =>
    safe("receipt", () => {
      if (!event.participantJid || !event.participantUsername) return;

      contactStore.upsert({
        ...classify(event.participantJid),
        username: event.participantUsername,
      });
    }),
  );

  client.on("group", (event) =>
    safe("group event", () => {
      for (const participant of event.participants ?? []) {
        contactStore.upsert({
          ...classify(participant.jid, participant.lidJid, participant.phoneJid),
          username: participant.username,
        });
      }

      for (const request of event.membershipRequests ?? []) {
        contactStore.upsert({
          ...classify(request.jid, request.phoneJid),
          username: request.username,
        });
      }
    }),
  );

  client.on("mex_notification", (event) =>
    safe("username notification", () => {
      if (event.kind === "username_set") {
        contactStore.upsert({ ...classify(event.lidJid), username: event.username });
      } else if (event.kind === "username_delete") {
        contactStore.clearUsername(event.lidJid);
      } else if (event.kind === "username_update_hint") {
        void fetchers.refreshAllUsernames();
      }
    }),
  );

  client.on("own_username", () => void fetchers.syncSelf());

  client.on("history_sync_chunk", scheduleEnrich);
}
