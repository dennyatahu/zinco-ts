import { basename } from "node:path";
import type { Readable } from "node:stream";

import type { WaSendMessageContent } from "zapo-js";

export type DocMedia = string | Uint8Array | ArrayBuffer | Readable;

export type DocContent = Extract<WaSendMessageContent, { type: "document" }>;

export interface DocOptions {
  readonly fileName?: string;
  readonly mimetype: string;
  readonly caption?: string;
}

const urlP = /^[a-z][a-z\d+.-]*:\/\//i;

const fileNameFromMedia = (media: DocMedia): string | undefined => {
  if (typeof media !== "string") return undefined;

  if (urlP.test(media)) {
    try {
      return basename(new URL(media).pathname) || undefined;
    } catch {
      return undefined;
    }
  }

  return basename(media) || undefined;
};

export const doc = (media: DocMedia, options: DocOptions): DocContent => {
  const fileName = options.fileName ?? fileNameFromMedia(media);

  return {
    type: "document",
    media,
    mimetype: options.mimetype,
    ...(fileName && { fileName }),
    ...(options.caption && { caption: options.caption }),
  };
};
