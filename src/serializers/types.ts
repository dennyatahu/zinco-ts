import type {
  Proto,
  WaIncomingMessageEvent,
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

export interface SerializedMessage extends WaIncomingMessageEvent, MessageBindings {
  type: MessageType | undefined;
  text: string | undefined;
  device: DeviceType;
  q?: SerializedQuotedMessage;
}

export interface SerializedQuotedMessage extends MessageBindings {
  key: WaMessageKey;
  message: Proto.IMessage;
  type: MessageType | undefined;
  text: string | undefined;
  device: DeviceType;
}
