import { isLidJid, type WaHistorySyncItem, type WaHistorySyncSink } from "zapo-js";

import { classify, contactStore, normalizeJid } from "@/features/contacts/store";

const MAX_SEEN = 50_000;

export function createHistorySink(): WaHistorySyncSink {
  const seen = new Set<string>();

  const once = (item: WaHistorySyncItem, key: string): boolean => {
    const id = `${item.kind}:${key}`;
    if (seen.has(id)) return false;

    seen.add(id);
    if (seen.size > MAX_SEEN) seen.clear();
    return true;
  };

  return {
    item(item, chunk) {
      const mark = (key: string): boolean => once(item, `${chunk.id}:${key}`);

      switch (item.kind) {
        case "pushnames": {
          const pushname = item.value;
          const jidPn = normalizeJid(pushname.id);
          if (!jidPn || !pushname.pushname || !mark(jidPn)) return;

          contactStore.upsert({
            jidPn,
            pushName: pushname.pushname,
            source: "history_pushname",
            at: Date.now(),
          });
          return;
        }

        case "phoneNumberToLidMappings": {
          const mapping = item.value;
          const jidPn = normalizeJid(mapping.pnJid);
          const jidLid = normalizeJid(mapping.lidJid);
          if ((!jidPn && !jidLid) || !mark(`${jidPn ?? ""}:${jidLid ?? ""}`)) return;

          contactStore.upsert({
            jidPn,
            jidLid,
            source: "history_mapping",
            at: Date.now(),
          });
          return;
        }

        case "inlineContacts": {
          const contact = item.value;
          const jidPn = normalizeJid(contact.pnJid);
          const jidLid = normalizeJid(contact.lidJid);
          if ((!jidPn && !jidLid) || !mark(`${jidPn ?? ""}:${jidLid ?? ""}`)) return;

          contactStore.upsert({
            jidPn,
            jidLid,
            displayName: contact.fullName || contact.firstName || undefined,
            username: contact.username ?? undefined,
            source: "history_inline",
            at: Date.now(),
          });
          return;
        }

        case "conversations": {
          const conversation = item.value;
          const identified =
            classify(
              conversation.id,
              conversation.pnJid,
              conversation.lidJid,
              conversation.accountLid,
            );
          const key = identified.jidPn ?? identified.jidLid;
          if (!key || !mark(key)) return;

          const jidLid =
            identified.jidLid ??
            (conversation.id && isLidJid(conversation.id) ? normalizeJid(conversation.id) : null) ??
            undefined;

          contactStore.upsert({
            jidPn: identified.jidPn,
            jidLid,
            displayName: conversation.displayName ?? undefined,
            username: conversation.username ?? undefined,
            source: "history_conversation",
            at: Date.now(),
          });
          return;
        }

        default:
          return;
      }
    },
  };
}
