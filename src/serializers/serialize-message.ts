 import {
  getContentType,
  unwrapMessage,
  type Proto,
  type WaClient,
  type WaIncomingMessageEvent,
  type WaIncomingMessageKey,
  type WaMessageKey,
  type WaMessagePublishResult,
  type WaSendMessageContent,
  type WaSendMessageOptions,
} from "zapo-js";
import { resolveContact } from "@/serializers/contact";
import { detectDevice } from "@/serializers/detect-device";
import type {
  MessageBindings,
  MessageType,
  SerializedMessage,
  SerializedQuotedMessage,
} from "@/serializers/types";

interface ParsedContent {
  type: MessageType | undefined;
  text: string | undefined;
  contextInfo: Proto.IContextInfo | undefined;
}

interface ContentShape {
  text?: string | null;
  caption?: string | null;
  contextInfo?: Proto.IContextInfo | null;
}

function stripDevice(jid: string | null | undefined): string | undefined {
  if (!jid) return undefined;

  const at = jid.indexOf("@");
  const user = (at === -1 ? jid : jid.slice(0, at)).split(":")[0] ?? "";
  const tail = at === -1 ? "" : jid.slice(at);

  return (user + tail) || undefined;
}

function parseSenderDevice(jid: string | null | undefined): number {
  const user = jid?.split("@")[0] ?? "";
  const index = user.lastIndexOf(":");
  if (index === -1) return 0;

  const device = Number(user.slice(index + 1));
  return Number.isFinite(device) ? device : 0;
}

function isContentShape(value: unknown): value is ContentShape {
  return typeof value === "object" && value !== null;
}

function parse(raw: Proto.IMessage | null | undefined): ParsedContent {
  const message = raw ? unwrapMessage(raw) : undefined;
  const type = getContentType(message);
  const body = type ? message?.[type] : undefined;
  const payload = isContentShape(body) ? body : undefined;
  const text = payload?.text ?? message?.conversation ?? payload?.caption ?? undefined;

  return {
    type,
    text,
    contextInfo: payload?.contextInfo ?? undefined,
  };
}

function reply(
  client: WaClient,
  target: { key: WaMessageKey },
  text: WaSendMessageContent,
  options?: WaSendMessageOptions,
): Promise<WaMessagePublishResult> {
  return client.message.send(target.key.remoteJid, text, {
    ...options,
    quote: target as WaIncomingMessageEvent,
  });
}

function react(
  client: WaClient,
  target: { key: WaMessageKey },
  emoji: string,
): Promise<WaMessagePublishResult> {
  return client.message.send(target.key.remoteJid, {
    type: "reaction",
    target: target.key,
    emoji,
  });
}

function bind<T extends { key: WaMessageKey }>(
  target: T,
  client: WaClient,
): T & MessageBindings {
  return Object.assign(target, {
    reply: (text: WaSendMessageContent, options?: WaSendMessageOptions) =>
      reply(client, target, text, options),
    react: (emoji: string) => react(client, target, emoji),
  });
}

export function serializeMessage(
  event: WaIncomingMessageEvent,
  client: WaClient,
): SerializedMessage {
  const { contextInfo, ...fields } = parse(event?.message);
  const m = bind(
    {
      ...event,
      ...fields,
      device: detectDevice(event.key.id),
      contact: resolveContact(event),
    },
    client,
  ) as SerializedMessage;

  const quoted = contextInfo?.quotedMessage;
  if (!quoted) return m;

  const { type, text } = parse(quoted);
  const placeholderKey = contextInfo.placeholderKey ?? undefined;
  const quotedParticipant = stripDevice(
    contextInfo.participant ?? placeholderKey?.participant ?? undefined,
  );
  const key: WaIncomingMessageKey = {
    ...m.key,
    id: contextInfo.stanzaId ?? placeholderKey?.id ?? "",
    fromMe: placeholderKey?.fromMe ?? false,
    participant: quotedParticipant,
    senderDevice: parseSenderDevice(
      contextInfo.participant ?? placeholderKey?.participant ?? m.key.remoteJid,
    ),
    participantAlt: undefined,
    senderUsername: undefined,
    serverId: undefined,
  };

  const quotedContact = resolveContact({
    key: {
      fromMe: key.fromMe,
      isGroup: m.key.isGroup,
      participant: quotedParticipant,
      remoteJid: m.key.isGroup
        ? m.key.remoteJid
        : (quotedParticipant ?? m.key.remoteJid),
      remoteJidAlt: m.key.isGroup || quotedParticipant ? undefined : m.key.remoteJidAlt,
    },
    pushName: undefined,
  });

  m.q = bind(
    {
      key,
      message: quoted,
      type,
      text,
      device: detectDevice(contextInfo.stanzaId ?? ""),
      contact: quotedContact,
    } satisfies Omit<SerializedQuotedMessage, keyof MessageBindings>,
    client,
  );

  return m;
}
