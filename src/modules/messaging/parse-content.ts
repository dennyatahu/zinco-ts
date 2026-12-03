import { getContentType, unwrapMessage, type Proto } from "zapo-js";

import type { ContentType } from "@/modules/messaging/types";

export interface ParsedContent {
  readonly type: ContentType | undefined;
  readonly text: string | undefined;
  readonly contextInfo: Proto.IContextInfo | undefined;
}

interface TextualPayload {
  readonly text?: string | null;
  readonly caption?: string | null;
  readonly contextInfo?: Proto.IContextInfo | null;
}

const isPayload = (value: unknown): value is TextualPayload =>
  typeof value === "object" && value !== null;

export const parseContent = (raw: Proto.IMessage | null | undefined): ParsedContent => {
  const message = raw ? unwrapMessage(raw) : undefined;
  const type = getContentType(message);
  const body = type ? message?.[type] : undefined;
  const payload = isPayload(body) ? body : undefined;

  return {
    type,
    text: payload?.text ?? message?.conversation ?? payload?.caption ?? undefined,
    contextInfo: payload?.contextInfo ?? undefined,
  };
};
