import type { Proto } from "zapo-js";

import type { MEDIA_KINDS } from "@/modules/menu/constants";

export type MediaKind = (typeof MEDIA_KINDS)[number];

export type TextField = "url" | "title" | "description";

export type LinkFields = Proto.Message.IExtendedTextMessage;

export interface MediaEntry {
  readonly image: Uint8Array;
  readonly fields: LinkFields;
}

export interface DefaultMedia {
  readonly image: Uint8Array;
  readonly fields: LinkFields | undefined;
}

export interface SavedImage {
  readonly name: string;
  readonly image: Uint8Array;
}

export interface MenuProfile {
  readonly url: string;
  readonly title: string;
  readonly description: string;
}

export interface MenuGroup {
  readonly category: string;
  readonly commands: readonly string[];
}

export interface MediaRef {
  readonly name?: string;
  readonly index?: number;
}
