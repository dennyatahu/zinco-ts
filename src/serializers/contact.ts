import type { WaIncomingMessageEvent } from "zapo-js";

import { config } from "@config";
import { db, transaction } from "@/database";
import type { SerializedContact } from "@/serializers/types";

interface ContactRow {
  readonly id: number;
  readonly push_name: string | null;
  readonly username: string | null;
  readonly jid_pn: string | null;
  readonly jid_lid: string | null;
  readonly update_at: number;
}

interface Identity {
  readonly pn: string | undefined;
  readonly lid: string | undefined;
}

interface CacheEntry {
  readonly contact: SerializedContact;
  readonly pushName: string | undefined;
  readonly username: string | undefined;
}

interface ContactEvent {
  readonly key: {
    readonly fromMe?: boolean;
    readonly isGroup: boolean;
    readonly participant?: string | null;
    readonly participantAlt?: string | null;
    readonly remoteJid: string;
    readonly remoteJidAlt?: string | null;
    readonly senderUsername?: string | null;
  };
  readonly pushName?: string | null;
}

const cache = new Map<string, CacheEntry>();

const byPn = db.query<ContactRow, [string]>(
  "SELECT * FROM contacts WHERE jid_pn = ?",
);
const byLid = db.query<ContactRow, [string]>(
  "SELECT * FROM contacts WHERE jid_lid = ?",
);

function stripDevice(jid: string | null | undefined): string | undefined {
  if (!jid) return undefined;

  const at = jid.indexOf("@");
  const user = (at === -1 ? jid : jid.slice(0, at)).split(":")[0] ?? "";
  const tail = at === -1 ? "" : jid.slice(at);

  return (user + tail) || undefined;
}

function classify(jids: readonly (string | null | undefined)[]): Identity {
  const identity: { pn: string | undefined; lid: string | undefined } = {
    pn: undefined,
    lid: undefined,
  };

  for (const jid of jids) {
    const clean = stripDevice(jid);
    if (!clean) continue;

    if (clean.endsWith("@s.whatsapp.net")) {
      identity.pn ??= clean;
    } else if (clean.endsWith("@lid")) {
      identity.lid ??= clean;
    }
  }

  return identity;
}

function senderIdentity(event: ContactEvent): Identity {
  const { key } = event;

  if (key.fromMe) {
    return classify([`${config.botPn}@s.whatsapp.net`]);
  }

  if (key.isGroup) {
    return classify([key.participant, key.participantAlt]);
  }

  return classify([key.remoteJid, key.remoteJidAlt]);
}

export function syncLidChange(oldLidJid: string, newLidJid: string): void {
  const oldLid = stripDevice(oldLidJid);
  const newLid = stripDevice(newLidJid);
  if (!oldLid || !newLid || oldLid === newLid) return;

  transaction(() => {
    const row = byLid.get(oldLid);
    if (!row) return;

    const now = Math.floor(Date.now() / 1000);
    const other = byLid.get(newLid);

    if (other && other.id !== row.id) {
      const keep = row.id < other.id ? row : other;
      const drop = row.id < other.id ? other : row;

      db.run("DELETE FROM contacts WHERE id = ?", [drop.id]);
      db.run(
        `
          UPDATE contacts
          SET jid_pn = ?, jid_lid = ?, push_name = ?, username = ?, update_at = ?
          WHERE id = ?
        `,
        [
          keep.jid_pn ?? drop.jid_pn,
          newLid,
          keep.push_name ?? drop.push_name,
          keep.username ?? drop.username,
          now,
          keep.id,
        ],
      );

      if (drop.jid_pn) cache.delete(drop.jid_pn);
      return;
    }

    db.run(
      "UPDATE contacts SET jid_lid = ?, update_at = ? WHERE id = ?",
      [newLid, now, row.id],
    );
  });

  cache.delete(oldLid);
  cache.delete(newLid);
}

function toContact(row: ContactRow): SerializedContact {
  return {
    id: row.id,
    pushName: row.push_name ?? undefined,
    username: row.username ?? undefined,
    pn: row.jid_pn ?? undefined,
    lid: row.jid_lid ?? undefined,
    update_at: row.update_at,
  };
}

export function resolveContact(event: ContactEvent): SerializedContact {
  const identity = senderIdentity(event);
  const pushName = event.pushName || undefined;
  const username = event.key.senderUsername || undefined;
  const keys = [identity.pn, identity.lid].filter(
    (jid): jid is string => jid !== undefined,
  );

  const primary = keys[0];
  if (!primary) {
    return {
      id: 0,
      pushName,
      username,
      pn: undefined,
      lid: undefined,
      update_at: Math.floor(Date.now() / 1000),
    };
  }

  const cached = cache.get(primary);
  if (cached && cached.pushName === pushName && cached.username === username) {
    return cached.contact;
  }

  const contact = transaction(() => {
    const now = Math.floor(Date.now() / 1000);
    const pnRow = identity.pn ? byPn.get(identity.pn) : null;
    const lidRow = identity.lid ? byLid.get(identity.lid) : null;

    let row = pnRow ?? lidRow;
    let merged = false;

    if (pnRow && lidRow && pnRow.id !== lidRow.id) {
      const keep = pnRow.id < lidRow.id ? pnRow : lidRow;
      const drop = pnRow.id < lidRow.id ? lidRow : pnRow;
      const jidPn = keep.jid_pn ?? drop.jid_pn;
      const jidLid = keep.jid_lid ?? drop.jid_lid;
      const name = keep.push_name ?? drop.push_name;
      const handle = keep.username ?? drop.username;

      db.run("DELETE FROM contacts WHERE id = ?", [drop.id]);
      db.run(
        `
          UPDATE contacts
          SET jid_pn = ?, jid_lid = ?, push_name = ?, username = ?, update_at = ?
          WHERE id = ?
        `,
        [jidPn, jidLid, name, handle, now, keep.id],
      );

      row = {
        id: keep.id,
        jid_pn: jidPn,
        jid_lid: jidLid,
        push_name: name,
        username: handle,
        update_at: now,
      };
      merged = true;
    }

    if (!row) {
      const result = db.run(
        `
          INSERT INTO contacts (push_name, username, jid_pn, jid_lid, update_at)
          VALUES (?, ?, ?, ?, ?)
        `,
        [pushName ?? null, username ?? null, identity.pn ?? null, identity.lid ?? null, now],
      );

      return {
        id: Number(result.lastInsertRowid),
        pushName,
        username,
        pn: identity.pn,
        lid: identity.lid,
        update_at: now,
      };
    }

    const jidPn = row.jid_pn ?? identity.pn;
    const jidLid = row.jid_lid ?? identity.lid;
    const name = pushName ?? row.push_name;
    const handle = username ?? row.username;

    if (
      merged ||
      jidPn !== row.jid_pn ||
      jidLid !== row.jid_lid ||
      name !== row.push_name ||
      handle !== row.username
    ) {
      db.run(
        `
          UPDATE contacts
          SET jid_pn = ?, jid_lid = ?, push_name = ?, username = ?, update_at = ?
          WHERE id = ?
        `,
        [jidPn ?? null, jidLid ?? null, name, handle, now, row.id],
      );

      return {
        id: row.id,
        pushName: name ?? undefined,
        username: handle ?? undefined,
        pn: jidPn ?? undefined,
        lid: jidLid ?? undefined,
        update_at: now,
      };
    }

    return toContact(row);
  });

  for (const key of keys) {
    cache.set(key, { contact, pushName, username });
  }

  return contact;
}
