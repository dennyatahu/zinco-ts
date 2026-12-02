import type {
  Proto,
  WaIncomingMessageEvent,
  WaIncomingMessageKey,
  WaMessageKey,
  WaMessagePublishResult,
  WaSendMessageContent,
  WaSendMessageOptions,
} from "zapo-js";

export type DeviceType = "ios" | "web" | "desktop" | "android" | "unknown";

export type MessageType = keyof Proto.IMessage;

export type ReplyFn = (
  text: WaSendMessageContent,
  options?: WaSendMessageOptions,
) => Promise<WaMessagePublishResult>;

export type ReactFn = (emoji: string) => Promise<WaMessagePublishResult>;

export interface MessageBindings {
  reply: ReplyFn;
  react: ReactFn;
}

export interface SerializedContact {
  id: number;
  pushName: string | undefined;
  username: string | undefined;
  pn: string | undefined;
  lid: string | undefined;
  update_at: number;
}

export interface SerializedMessage extends WaIncomingMessageEvent, MessageBindings {
  type: MessageType | undefined;
  text: string | undefined;
  device: DeviceType;
  contact: SerializedContact;
  q?: SerializedQuotedMessage;
}

export interface SerializedQuotedMessage extends MessageBindings {
  key: WaIncomingMessageKey;
  message: Proto.IMessage;
  type: MessageType | undefined;
  text: string | undefined;
  device: DeviceType;
  contact: SerializedContact;
}
