import {
  isGroupJid,
  isLidJid,
  isUserJid,
  toUserJid,
  type WaClient,
  type WaIncomingMessageKey,
} from "zapo-js";

import { contactStore } from "@/features/contacts/store";
import type { SerializedContact } from "@/features/messaging/serializers/types";

interface ContactProfile {
  readonly pushName?: string;
  readonly username?: string;
  readonly displayName?: string;
  readonly at?: number;
}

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
  profile: ContactProfile = {},
): SerializedContact => {
  const base = toUserJid(jid);
  const altBase = alt ? toUserJid(alt) : undefined;
  const lid = isLidJid(base) ? base : altBase && isLidJid(altBase) ? altBase : undefined;
  const pn = isUserJid(base) ? base : altBase && isUserJid(altBase) ? altBase : undefined;

  const record = contactStore.upsert({
    jidPn: pn,
    jidLid: lid,
    pushName: profile.pushName,
    username: profile.username,
    displayName: profile.displayName,
    source: "message",
    at: profile.at,
  });

  return {
    id: record?.id ?? 0,
    pn: record?.jidPn ?? pn,
    lid: record?.jidLid ?? lid,
    pushName: record?.pushName ?? profile.pushName,
    username: record?.username ?? profile.username,
    displayName: record?.displayName ?? profile.displayName,
  };
};

export const contactFromKey = (
  key: WaIncomingMessageKey,
  pushName: string | undefined,
  at?: number,
): SerializedContact => {
  const inGroup = key.isGroup || isGroupJid(key.remoteJid) || key.isBroadcast;
  const ownDirect = key.fromMe && !inGroup;

  return buildContact(
    inGroup ? (key.participant ?? key.remoteJid) : key.remoteJid,
    inGroup ? key.participantAlt : key.remoteJidAlt,
    {
      pushName: ownDirect ? undefined : pushName,
      username: ownDirect ? key.recipientUsername : key.senderUsername,
      at,
    },
  );
};
