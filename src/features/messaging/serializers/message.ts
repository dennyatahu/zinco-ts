import {
  getContentType,
  getContextInfo,
  isGroupJid,
  unwrapMessage,
  type WaClient,
  type WaIncomingMessageEvent,
} from "zapo-js";

import { contactFromKey } from "@/features/messaging/serializers/contact";
import { detectDevice } from "@/features/messaging/serializers/device";
import { serializeQuoted } from "@/features/messaging/serializers/quoted";
import type { SerializedMessage, SerializedQuoted } from "@/features/messaging/serializers/types";

export function serializeMessage(
  event: WaIncomingMessageEvent,
  client: WaClient,
): SerializedMessage {
  const jid = event.key.remoteJid;
  const isGroup = event.key.isGroup || isGroupJid(jid);
  const message = event.message ? unwrapMessage(event.message) : undefined;
  const contextInfo = message ? getContextInfo(message) : null;
  const quotedMessage = contextInfo?.quotedMessage ?? undefined;

  const contact = contactFromKey(
    event.key,
    event.pushName,
    event.timestampSeconds ? event.timestampSeconds * 1_000 : undefined,
  );

  let q: SerializedQuoted | null = null;

  if (quotedMessage && contextInfo?.stanzaId) {
    q = serializeQuoted({
      client,
      jid,
      isGroup,
      id: contextInfo.stanzaId,
      participant: contextInfo.participant ?? jid,
      message: quotedMessage,
    });
  }

  return {
    ...event,
    q,
    reply: (text) => client.message.send(jid, text, { quote: event }),
    react: (emoji) =>
      client.message.send(jid, {
        type: "reaction",
        emoji,
        target: event,
      }),
    contact,
    get type() {
      return getContentType(message);
    },
    get device() {
      return detectDevice(event.key.id);
    },
  };
}
