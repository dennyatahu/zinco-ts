import { withTransaction } from "@/infra/database";
import { resolveSenderIdentity } from "@/modules/contacts/identity";
import {
  findByLid,
  findByPn,
  insertContact,
  mergeContacts,
  saveContact,
  saveContactLid,
} from "@/modules/contacts/repository";
import type { Contact, ContactRow, ContactSource } from "@/modules/contacts/types";
import { BoundedCache } from "@/shared/bounded-cache";
import { toBareJid } from "@/shared/jid";
import { nowInSeconds } from "@/shared/time";

interface CachedContact {
  readonly contact: Contact;
  readonly pushName: string | undefined;
  readonly username: string | undefined;
}

const cache = new BoundedCache<string, CachedContact>(5_000);

const toContact = (row: ContactRow): Contact => ({
  id: row.id,
  pushName: row.push_name ?? undefined,
  username: row.username ?? undefined,
  pn: row.jid_pn ?? undefined,
  lid: row.jid_lid ?? undefined,
  updatedAt: row.update_at,
});

const evict = (...rows: readonly ContactRow[]): void => {
  for (const row of rows) {
    cache.delete(row.jid_pn);
    cache.delete(row.jid_lid);
  }
};

export function syncLidChange(oldLidJid: string, newLidJid: string): void {
  const oldLid = toBareJid(oldLidJid);
  const newLid = toBareJid(newLidJid);
  if (!oldLid || !newLid || oldLid === newLid) return;

  withTransaction(() => {
    const row = findByLid(oldLid);
    if (!row) return;

    const now = nowInSeconds();
    const other = findByLid(newLid);

    if (other && other.id !== row.id) {
      mergeContacts(row, other, now, newLid);
      evict(row, other);
      return;
    }

    saveContactLid(row.id, newLid, now);
    evict(row);
  });

  cache.delete(oldLid);
  cache.delete(newLid);
}

export function resolveContact(source: ContactSource): Contact {
  const identity = resolveSenderIdentity(source);
  const pushName = source.pushName || undefined;
  const username = source.key.senderUsername || undefined;
  const primaryKey = identity.pn ?? identity.lid;

  if (!primaryKey) {
    return {
      id: 0,
      pushName,
      username,
      pn: undefined,
      lid: undefined,
      updatedAt: nowInSeconds(),
    };
  }

  const cached = cache.get(primaryKey);
  if (cached && cached.pushName === pushName && cached.username === username) {
    return cached.contact;
  }

  const contact = withTransaction(() => {
    const now = nowInSeconds();
    const pnRow = identity.pn ? findByPn(identity.pn) : null;
    const lidRow = identity.lid ? findByLid(identity.lid) : null;

    let row: ContactRow | null;

    if (pnRow && lidRow && pnRow.id !== lidRow.id) {
      row = mergeContacts(pnRow, lidRow, now);
      evict(pnRow, lidRow);
    } else {
      row = pnRow ?? lidRow;
    }

    if (!row) {
      return toContact(
        insertContact({
          push_name: pushName ?? null,
          username: username ?? null,
          jid_pn: identity.pn ?? null,
          jid_lid: identity.lid ?? null,
          update_at: now,
        }),
      );
    }

    const next: ContactRow = {
      id: row.id,
      jid_pn: row.jid_pn ?? identity.pn ?? null,
      jid_lid: row.jid_lid ?? identity.lid ?? null,
      push_name: pushName ?? row.push_name,
      username: username ?? row.username,
      update_at: now,
    };

    const changed =
      next.jid_pn !== row.jid_pn ||
      next.jid_lid !== row.jid_lid ||
      next.push_name !== row.push_name ||
      next.username !== row.username;

    if (!changed) return toContact(row);

    saveContact(next);
    return toContact(next);
  });

  const entry: CachedContact = { contact, pushName, username };

  if (identity.pn) cache.set(identity.pn, entry);
  if (identity.lid) cache.set(identity.lid, entry);

  return contact;
}
