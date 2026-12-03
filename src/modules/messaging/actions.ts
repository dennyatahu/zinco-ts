import type {
  WaClient,
  WaIncomingMessageEvent,
  WaMessageKey,
  WaMessagePublishResult,
  WaSendMessageContent,
  WaSendMessageOptions,
} from "zapo-js";

import type { MessageActions } from "@/modules/messaging/types";

interface Target {
  readonly key: WaMessageKey;
}

const sendReply = (
  client: WaClient,
  target: Target,
  content: WaSendMessageContent,
  options?: WaSendMessageOptions,
): Promise<WaMessagePublishResult> =>
  client.message.send(target.key.remoteJid, content, {
    ...options,
    quote: target as WaIncomingMessageEvent,
  });

const sendReaction = (
  client: WaClient,
  target: Target,
  emoji: string,
): Promise<WaMessagePublishResult> =>
  client.message.send(target.key.remoteJid, {
    type: "reaction",
    target: target.key,
    emoji,
  });

export const withActions = <T extends Target>(target: T, client: WaClient): T & MessageActions =>
  Object.assign(target, {
    reply: (content: WaSendMessageContent, options?: WaSendMessageOptions) =>
      sendReply(client, target, content, options),
    react: (emoji: string) => sendReaction(client, target, emoji),
  });
