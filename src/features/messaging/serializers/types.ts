import type { Proto, WaIncomingMessageEvent, WaMessagePublishResult } from "zapo-js";

export type DeviceType = "android" | "ios" | "web" | "desktop" | "unknown";

export type MessageType = keyof Proto.IMessage | undefined;

export interface SerializedContact {
  readonly id: number;
  readonly pn?: string;
  readonly lid?: string;
  readonly pushName?: string;
  readonly username?: string;
  readonly displayName?: string;
}

export interface SerializedQuoted {
  readonly id: string;
  readonly participant: string;
  readonly fromMe: boolean;
  readonly message: Proto.IMessage;
  readonly type: MessageType;
  readonly reply: (text: string) => Promise<WaMessagePublishResult>;
  readonly react: (emoji: string) => Promise<WaMessagePublishResult>;
  readonly contact: SerializedContact;
  readonly device: DeviceType;
}

export type SerializedMessage = WaIncomingMessageEvent & {
  readonly type: MessageType;
  readonly q: SerializedQuoted | null;
  readonly reply: (text: string) => Promise<WaMessagePublishResult>;
  readonly react: (emoji: string) => Promise<WaMessagePublishResult>;
  readonly contact: SerializedContact;
  readonly device: DeviceType;
};
