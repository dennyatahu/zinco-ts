import type { WaClient } from "zapo-js";

import type { Message, QuotedMessage } from "@/modules/messaging";

export interface PluginContext {
  readonly client: WaClient;
  readonly jid: string;
  readonly m: Message;
  readonly q: QuotedMessage | undefined;
  readonly prefix: string | undefined;
  readonly text: string | undefined;
}

export interface PluginDefinition {
  readonly name: string;
  readonly commands: readonly string[];
  readonly category: string;
  readonly bypassPrefix?: boolean;
  readonly ownerOnly?: boolean;
  readonly run: (context: PluginContext) => unknown;
}

export interface RegisteredPlugin extends PluginDefinition {
  readonly path: string;
}

export interface PluginLoadFailure {
  readonly path: string;
  readonly message: string;
}
