import type { WaClient } from "zapo-js";

import { contactFromKey } from "@/features/messaging/serializers/contact";
import { serializeMessage } from "@/features/messaging/serializers";
import { backfillFromZapoStore } from "@/features/contacts/backfill";
import { classify, contactStore } from "@/features/contacts/store";
import { createFetchers } from "@/features/contacts/fetchers";
import { logger } from "@/shared/logger";

const REFRESH_INTERVAL_MS = 30 * 60 * 1_000;

interface ContactActionLike {
  readonly pnJid?: string | null;
  readonly lidJid?: string | null;
  readonly fullName?: string | null;
  readonly firstName?: string | null;
  readonly username?: string | null;
}

export function registerContactSync(client: WaClient): void {
  const fetchers = createFetchers(client);
  let starting = false;
  let backfilled = false;

  const safe = (name: string, run: () => void): void => {
    try {
      run();
    } catch (error) {
      logger.error(`Failed to store contact from ${name}`, { error });
    }
  };

  const start = async (): Promise<void> => {
    if (starting) return;
    starting = true;

    try {
      if (!backfilled) {
        backfilled = true;
        backfillFromZapoStore();
      }
      await fetchers.syncSelf();
      await fetchers.syncGroups();
      await fetchers.refreshMissingUsernames();
    } catch (error) {
      logger.error("Contact synchronization failed", { error });
    } finally {
      starting = false;
    }
  };

  client.on("connection", (event) => {
    if (event.status === "open") void start();
  });

  const refreshTimer = setInterval(() => {
    void fetchers.refreshMissingUsernames();
  }, REFRESH_INTERVAL_MS);
  refreshTimer.unref?.();

  client.on("message", (event) => safe("message", () => void serializeMessage(event, client)));

  client.on("message_protocol", (event) =>
    safe("protocol message", () =>
      void contactFromKey(
        event.key,
        event.pushName,
        event.timestampSeconds ? event.timestampSeconds * 1_000 : undefined,
      ),
    ),
  );

  client.on("message_unavailable", (event) =>
    safe("unavailable message", () =>
      void contactFromKey(
        event.key,
        event.pushName,
        event.timestampSeconds ? event.timestampSeconds * 1_000 : undefined,
      ),
    ),
  );

  client.on("message_addon", (event) =>
    safe("addon", () => void contactFromKey(event.key, undefined)),
  );

  client.on("message_send", (event) =>
    safe("outgoing message", () => {
      contactStore.upsert({ ...classify(event.to), source: "send" });
    }),
  );

  client.on("receipt", (event) =>
    safe("receipt", () => {
      if (event.fromSelfDevice || !event.participantJid) return;

      contactStore.upsert({
        ...classify(event.participantJid, event.recipientJid),
        username: event.participantUsername,
        source: "receipt",
      });
    }),
  );

  client.on("group", (event) =>
    safe("group event", () => {
      contactStore.upsert({ ...classify(event.authorJid), source: "group_author" });

      for (const participant of event.participants ?? []) {
        contactStore.upsert({
          ...classify(participant.jid, participant.lidJid, participant.phoneJid),
          displayName: participant.displayName,
          username: participant.username,
          source: "group_event",
        });
      }

      for (const request of event.membershipRequests ?? []) {
        contactStore.upsert({
          ...classify(request.jid, request.phoneJid),
          username: request.username,
          source: "membership_request",
        });
      }
    }),
  );

  client.on("call", (event) =>
    safe("call", () => {
      contactStore.upsert({
        ...classify(event.callCreatorJid, event.callerPnJid, event.senderLidJid),
        pushName: event.callerPushName,
        username: event.callerUsername,
        source: "call",
      });

      for (const participant of event.groupInfo ?? []) {
        contactStore.upsert({
          ...classify(participant.jid, participant.userPnJid),
          displayName: participant.guestName,
          username: participant.username,
          source: "call_group",
        });
      }
    }),
  );

  client.on("mutation", (event) =>
    safe("app-state mutation", () => {
      if (event.operation !== "set") return;
      if (event.schema !== "Contact" && event.schema !== "LidContact" && event.schema !== "OutContact") {
        return;
      }

      const actionEvent = event as unknown as {
        contactAction?: ContactActionLike;
        lidContactAction?: ContactActionLike;
        outContactAction?: ContactActionLike;
      };
      const action =
        actionEvent.contactAction ?? actionEvent.lidContactAction ?? actionEvent.outContactAction;
      if (!action) return;

      contactStore.upsert({
        ...classify(action.pnJid, action.lidJid),
        displayName: action.fullName || action.firstName || undefined,
        username: action.username ?? undefined,
        source: "app_state",
      });
    }),
  );

  client.on("debug_notification", (event) =>
    safe("identity change", () => {
      const details = event.details as
        | { kind?: string; displayName?: string; lid?: string }
        | undefined;
      if (details?.kind !== "identity_change") return;

      contactStore.upsert({
        ...classify(event.chatJid, details.lid),
        displayName: details.displayName,
        source: "identity",
      });
    }),
  );

  client.on("mex_notification", (event) =>
    safe("mex notification", () => {
      if (event.kind === "username_set") {
        contactStore.upsert({
          ...classify(event.lidJid),
          username: event.username,
          source: "mex_username_set",
        });
        return;
      }

      if (event.kind === "username_delete") {
        contactStore.upsert({
          ...classify(event.lidJid),
          username: null,
          displayName: event.displayName ?? undefined,
          source: "mex_username_delete",
        });
        return;
      }

      if (event.kind === "username_update_hint") {
        void fetchers.refreshAllUsernames();
        return;
      }

      if (event.kind === "lid_change") {
        contactStore.rekeyLid(event.oldLidJid, event.newLidJid);
        return;
      }

      if (event.kind === "own_username_sync") {
        void fetchers.syncSelf(event.username);
      }
    }),
  );

  client.on("own_username", () => void fetchers.syncSelf());

  client.on("blocklist", (event) =>
    safe("blocklist", () => {
      for (const entry of event.entries) {
        contactStore.upsert({
          ...classify(entry.jid),
          username: entry.username,
          source: "blocklist",
        });
      }
    }),
  );
}
