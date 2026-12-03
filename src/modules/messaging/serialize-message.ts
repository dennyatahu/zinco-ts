import type { Proto, WaClient, WaIncomingMessageEvent, WaIncomingMessageKey } from "zapo-js";

import { resolveContact } from "@/modules/contacts";
import { withActions } from "@/modules/messaging/actions";
import { detectDevice } from "@/modules/messaging/detect-device";
import { parseContent } from "@/modules/messaging/parse-content";
import type { Message, MessageActions, QuotedMessage } from "@/modules/messaging/types";
import { parseDeviceId, toBareJid } from "@/shared/jid";

function buildQuotedMessage(
  message: Message,
  contextInfo: Proto.IContextInfo,
  quoted: Proto.IMessage,
  client: WaClient,
): QuotedMessage {
  const { type, text } = parseContent(quoted);
  const placeholderKey = contextInfo.placeholderKey ?? undefined;
  const participantJid = contextInfo.participant ?? placeholderKey?.participant ?? undefined;
  const participant = toBareJid(participantJid);
  const stanzaId = contextInfo.stanzaId ?? undefined;

  const key: WaIncomingMessageKey = {
    ...message.key,
    id: stanzaId ?? placeholderKey?.id ?? "",
    fromMe: placeholderKey?.fromMe ?? false,
    participant,
    senderDevice: parseDeviceId(participantJid ?? message.key.remoteJid),
    participantAlt: undefined,
    senderUsername: undefined,
    serverId: undefined,
  };

  const { isGroup, remoteJid, remoteJidAlt } = message.key;

  const contact = resolveContact({
    key: {
      fromMe: key.fromMe,
      isGroup,
      participant,
      remoteJid: isGroup ? remoteJid : (participant ?? remoteJid),
      remoteJidAlt: isGroup || participant ? undefined : remoteJidAlt,
    },
    pushName: undefined,
  });

  return withActions(
    {
      key,
      message: quoted,
      type,
      text,
      device: detectDevice(stanzaId ?? ""),
      contact,
    } satisfies Omit<QuotedMessage, keyof MessageActions>,
    client,
  );
}

export function serializeMessage(event: WaIncomingMessageEvent, client: WaClient): Message {
  const { contextInfo, ...content } = parseContent(event.message);

  const message = withActions(
    {
      ...event,
      ...content,
      device: detectDevice(event.key.id),
      contact: resolveContact(event),
    },
    client,
  ) as Message;

  const quoted = contextInfo?.quotedMessage;
  if (contextInfo && quoted) {
    message.q = buildQuotedMessage(message, contextInfo, quoted, client);
  }

  return message;
}
