import type { WaConnectionEvent } from "zapo-js";

export type ConnectionClosedEvent = Extract<WaConnectionEvent, { status: "close" }>;

export type RecoveryAction = "ignore" | "retry" | "retry-fast" | "logout" | "stop";

export interface ConnectionOptions {
  readonly exit: (code: number) => Promise<void>;
}

export interface Connection {
  readonly start: () => Promise<void>;
  readonly stop: () => void;
}
