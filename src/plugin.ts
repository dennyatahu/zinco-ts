import type { WaClient } from "zapo-js";

import type {
  SerializedMessage,
  SerializedQuotedMessage,
} from "@/serializers/types";

export interface PluginOptions {
  readonly bypassPrefix?: boolean;
  readonly ownerOnly?: boolean;
}

export interface PluginProps {
  readonly name: string;
  readonly commands: readonly string[];
  readonly category: string;
  readonly options: PluginOptions;
}

export interface PluginContext {
  readonly client: WaClient;
  readonly jid: string;
  readonly m: SerializedMessage;
  readonly q: SerializedQuotedMessage | undefined;
  readonly prefix: string | undefined;
  readonly text: string | undefined;
}

export interface PluginInstance {
  readonly props: PluginProps;
  readonly fn: (ctx: PluginContext) => unknown | Promise<unknown>;
}

export const Plugin = (plugin: PluginInstance): PluginInstance => plugin;
