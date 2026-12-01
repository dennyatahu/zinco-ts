import { existsSync } from "node:fs";

import { Database } from "bun:sqlite";
import { isLidJid, isUserJid } from "zapo-js";

import { config } from "@/core/config";
import { contactStore, normalizeJid, type ContactInput } from "@/features/contacts/store";
import { logger } from "@/shared/logger";

interface ZapoContactRow {
  readonly jid: string;
  readonly display_name: string | null;
  readonly push_name: string | null;
  readonly lid: string | null;
  readonly phone_number: string | null;
  readonly username: string | null;
}

export function backfillFromZapoStore(): number {
  if (!existsSync(config.paths.session)) return 0;

  const db = new Database(config.paths.session, { readonly: true });

  try {
    const rows = db
      .query<ZapoContactRow, [string]>(
        `SELECT jid, display_name, push_name, lid, phone_number, username
         FROM mailbox_contacts WHERE session_id = ?`,
      )
      .all(config.sessionId);

    const inputs: ContactInput[] = [];

    for (const row of rows) {
      const jid = normalizeJid(row.jid);
      const jidPn = normalizeJid(row.phone_number) ?? (jid && isUserJid(jid) ? jid : null);
      const jidLid = normalizeJid(row.lid) ?? (jid && isLidJid(jid) ? jid : null);

      if (!jidPn && !jidLid) continue;

      inputs.push({
        jidPn,
        jidLid,
        pushName: row.push_name ?? undefined,
        username: row.username ?? undefined,
        displayName: row.display_name ?? undefined,
        source: "zapo_backfill",
        at: Date.now(),
      });
    }

    return contactStore.upsertMany(inputs);
  } catch (error) {
    logger.warn("Zapo contact backfill failed", { error });
    return 0;
  } finally {
    db.close();
  }
}
