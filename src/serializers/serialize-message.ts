 import {
  getContentType,
  unwrapMessage,
  type Proto,
  type WaClient,
  type WaIncomingMessageEvent,
  type WaMessageKey,
  type WaMessagePublishResult,
  type WaSendMessageContent,
  type WaSendMessageOptions,
} from "zapo-js";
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
    { ...event, ...fields, device: detectDevice(event.key.id) },
    client,
  ) as SerializedMessage;

  const quoted = contextInfo?.quotedMessage;
  if (!quoted) return m;

  const { type, text } = parse(quoted);
  const key: WaMessageKey = {
    remoteJid: m.key.remoteJid,
    participant: contextInfo.participant ?? undefined,
    id: contextInfo.stanzaId ?? "",
    fromMe: false,
  };

  m.q = bind(
    {
      key,
      message: quoted,
      type,
      text,
      device: detectDevice(contextInfo.stanzaId ?? ""),
    } satisfies Omit<SerializedQuotedMessage, keyof MessageBindings>,
    client,
  );

  return m;
}
