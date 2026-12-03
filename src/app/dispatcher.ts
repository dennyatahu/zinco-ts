import type { WaClient, WaIncomingMessageEvent } from "zapo-js";

import { config } from "@config";
import { logger } from "@/infra/logger";
import { syncLidChange } from "@/modules/contacts";
import { serializeMessage } from "@/modules/messaging";
import { pluginRegistry } from "@/modules/plugins";
import { prefixStore } from "@/modules/prefix";
import { selfMode } from "@/modules/self";
import { jidUser } from "@/shared/jid";
import { splitFirstWord } from "@/shared/split-first-word";

async function handleMessage(event: WaIncomingMessageEvent, client: WaClient): Promise<void> {
  try {
    if (event.offline || !event.message) return;
    if (event.key.isBroadcast || event.key.isNewsletter) return;

    const m = serializeMessage(event, client);
    if (!m.text) return;

    const senderPn = m.contact.pn;
    const isOwner = senderPn !== undefined && config.owners.has(jidUser(senderPn));
    if (selfMode.enabled && !isOwner) return;

    const { matched, prefix, body } = prefixStore.match(m.text);
    if (body === undefined) return;

    const { head, tail } = splitFirstWord(body);
    const plugin = head ? pluginRegistry.find(head) : undefined;
    if (!plugin) return;

    if (!matched && !plugin.bypassPrefix) return;
    if (plugin.ownerOnly && !isOwner) return;

    await plugin.run({ client, jid: m.key.remoteJid, m, q: m.q, prefix, text: tail });
  } catch (error) {
    logger.error("message dispatch failed", { error });
  }
}

export function registerDispatcher(client: WaClient): void {
  client.on("message", (event) => {
    void handleMessage(event, client);
  });

  client.on("mex_notification", (event) => {
    if (event.kind !== "lid_change") return;

    try {
      syncLidChange(event.oldLidJid, event.newLidJid);
    } catch (error) {
      logger.error("lid change sync failed", { error });
    }
  });
}
