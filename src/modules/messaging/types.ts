import type {
  Proto,
  WaIncomingMessageEvent,
  WaIncomingMessageKey,
  WaMessagePublishResult,
  WaSendMessageContent,
  WaSendMessageOptions,
} from "zapo-js";

import type { Contact } from "@/modules/contacts";

export type DeviceType = "ios" | "web" | "desktop" | "android" | "unknown";

export type ContentType = keyof Proto.IMessage;

export type ReplyFn = (
  content: WaSendMessageContent,
  options?: WaSendMessageOptions,
) => Promise<WaMessagePublishResult>;

export type ReactFn = (emoji: string) => Promise<WaMessagePublishResult>;

export interface MessageActions {
  reply: ReplyFn;
  react: ReactFn;
}

export interface Message extends WaIncomingMessageEvent, MessageActions {
  type: ContentType | undefined;
  text: string | undefined;
  device: DeviceType;
  contact: Contact;
  q?: QuotedMessage;
}

export interface QuotedMessage extends MessageActions {
  key: WaIncomingMessageKey;
  message: Proto.IMessage;
  type: ContentType | undefined;
  text: string | undefined;
  device: DeviceType;
  contact: Contact;
}
