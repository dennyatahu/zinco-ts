import {
  getContentType,
  getContextInfo,
  isGroupJid,
  unwrapMessage,
  type WaClient,
  type WaIncomingMessageEvent,
} from "zapo-js";

import { buildContact } from "@/serializers/contact";
import { detectDevice } from "@/serializers/device";
import { serializeQuoted } from "@/serializers/quoted";
import type { SerializedMessage, SerializedQuoted } from "@/serializers/types";

export function serializeMessage(
  event: WaIncomingMessageEvent,
  client: WaClient,
): SerializedMessage {
  const jid = event.key.remoteJid;
  const isGroup = event.key.isGroup || isGroupJid(jid);
  const message = event.message ? unwrapMessage(event.message) : undefined;
  const contextInfo = message ? getContextInfo(message) : null;
  const quotedMessage = contextInfo?.quotedMessage ?? undefined;

  const senderJid = isGroup ? (event.key.participant ?? jid) : jid;
  const senderAlt = isGroup ? event.key.participantAlt : event.key.remoteJidAlt;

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
    get contact() {
      return buildContact(senderJid, senderAlt, event.pushName);
    },
    get type() {
      return getContentType(message);
    },
    get device() {
      return detectDevice(event.key.id);
    },
  };
}
