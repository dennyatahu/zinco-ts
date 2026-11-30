import { isLidJid, toUserJid, type WaClient } from "zapo-js";

import type { SerializedContact } from "@/serializers/types";

export const isOwnJid = (client: WaClient, jid: string): boolean => {
  const credentials = client.getCredentials();
  const base = toUserJid(jid);

  return (
    base === (credentials?.meJid ? toUserJid(credentials.meJid) : undefined) ||
    base === (credentials?.meLid ? toUserJid(credentials.meLid) : undefined)
  );
};

export const buildContact = (
  jid: string,
  alt: string | undefined,
  pushName: string | undefined,
): SerializedContact => {
  const base = toUserJid(jid);
  const altBase = alt ? toUserJid(alt) : undefined;
  const lid = isLidJid(base) ? base : altBase && isLidJid(altBase) ? altBase : undefined;
  const pn = !isLidJid(base) ? base : altBase && !isLidJid(altBase) ? altBase : undefined;

  return { jid: base, pn, lid, pushName };
};
