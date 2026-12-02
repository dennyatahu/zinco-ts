import type { WaClient, WaIncomingMessageEvent } from "zapo-js";

import { config } from "@config";
import { logger } from "@/logger";
import { pluginManager, prefixManager, selfManager } from "@/managers";
import { syncLidChange } from "@/serializers/contact";
import { serializeMessage } from "@/serializers/serialize-message";
import { splitString } from "@/utils";

async function dispatch(event: WaIncomingMessageEvent, client: WaClient): Promise<void> {
  try {
    if (event.offline) return;
    if (event.key.isBroadcast || event.key.isNewsletter) return;
    if (!event.message) return;

    const m = serializeMessage(event, client);
    if (!m.text) return;

    const ownerPn = m.contact.pn?.split("@")[0];
    const isOwner = ownerPn !== undefined && config.owner.includes(ownerPn);
    if (selfManager.isOn && !isOwner) return;

    const resolved = prefixManager.resolve(m.text);
    const prefix = resolved.ok ? resolved.prefix : undefined;
    const body = resolved.ok ? resolved.string : m.text;
    if (body === undefined) return;

    const { first, rest } = splitString(body);
    const plugin = first ? pluginManager.get(first) : undefined;
    if (!plugin) return;

    if (!resolved.ok && !plugin.props.options.bypassPrefix) return;
    if (plugin.props.options.ownerOnly && !isOwner) return;

    await plugin.fn({
      client,
      jid: m.key.remoteJid,
      m,
      q: m.q,
      prefix,
      text: rest,
    });
  } catch (error) {
    logger.error("Message dispatch failed", { error });
  }
}

export function registerDispatcher(client: WaClient): void {
  client.on("message", (event) => {
    void dispatch(event, client);
  });

  client.on("mex_notification", (event) => {
    if (event.kind !== "lid_change") return;

    try {
      syncLidChange(event.oldLidJid, event.newLidJid);
    } catch (error) {
      logger.error("LID change sync failed", { error });
    }
  });
}
