import {
  getContentType,
  unwrapMessage,
  type Proto,
  type WaClient,
  type WaMessageKey,
} from "zapo-js";

import { buildContact, isOwnJid } from "@/features/messaging/serializers/contact";
import { detectDevice } from "@/features/messaging/serializers/device";
import type { SerializedQuoted } from "@/features/messaging/serializers/types";

interface QuotedInput {
  readonly client: WaClient;
  readonly jid: string;
  readonly isGroup: boolean;
  readonly id: string;
  readonly participant: string;
  readonly message: Proto.IMessage;
}

export function serializeQuoted({
  client,
  jid,
  isGroup,
  id,
  participant,
  message,
}: QuotedInput): SerializedQuoted {
  const contact = buildContact(participant, undefined);
  const fromMe = isOwnJid(client, participant);

  const key: WaMessageKey = {
    remoteJid: jid,
    id,
    fromMe,
    ...(isGroup ? { participant } : {}),
  };

  return {
    id,
    participant,
    fromMe,
    message,
    reply: (text) =>
      client.message.send(jid, text, {
        quote: { id, participant, remoteJid: jid, message },
      }),
    react: (emoji) =>
      client.message.send(jid, {
        type: "reaction",
        emoji,
        target: key,
      }),
    get contact() {
      return contact;
    },
    get type() {
      return getContentType(unwrapMessage(message));
    },
    get device() {
      return detectDevice(id);
    },
  };
}
