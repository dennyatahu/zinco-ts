import { database } from "@/infra/database";
import type { ContactRow } from "@/modules/contacts/types";

type Binding = string | number | null;

const statements = {
  byPn: database.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_pn = ?"),
  byLid: database.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_lid = ?"),
  remove: database.query<null, [number]>("DELETE FROM contacts WHERE id = ?"),
  save: database.query<null, Binding[]>(
    "UPDATE contacts SET jid_pn = ?, jid_lid = ?, push_name = ?, username = ?, update_at = ? WHERE id = ?",
  ),
  saveLid: database.query<null, Binding[]>(
    "UPDATE contacts SET jid_lid = ?, update_at = ? WHERE id = ?",
  ),
  insert: database.query<null, Binding[]>(
    "INSERT INTO contacts (push_name, username, jid_pn, jid_lid, update_at) VALUES (?, ?, ?, ?, ?)",
  ),
};

export const findByPn = (pn: string): ContactRow | null => statements.byPn.get(pn);

export const findByLid = (lid: string): ContactRow | null => statements.byLid.get(lid);

export const insertContact = (row: Omit<ContactRow, "id">): ContactRow => {
  const { lastInsertRowid } = statements.insert.run(
    row.push_name,
    row.username,
    row.jid_pn,
    row.jid_lid,
    row.update_at,
  );

  return { id: Number(lastInsertRowid), ...row };
};

export const saveContact = (row: ContactRow): void => {
  statements.save.run(row.jid_pn, row.jid_lid, row.push_name, row.username, row.update_at, row.id);
};

export const saveContactLid = (id: number, lid: string, updatedAt: number): void => {
  statements.saveLid.run(lid, updatedAt, id);
};

export const mergeContacts = (
  first: ContactRow,
  second: ContactRow,
  updatedAt: number,
  lid?: string,
): ContactRow => {
  const keep = first.id < second.id ? first : second;
  const drop = keep === first ? second : first;

  const merged: ContactRow = {
    id: keep.id,
    jid_pn: keep.jid_pn ?? drop.jid_pn,
    jid_lid: lid ?? keep.jid_lid ?? drop.jid_lid,
    push_name: keep.push_name ?? drop.push_name,
    username: keep.username ?? drop.username,
    update_at: updatedAt,
  };

  statements.remove.run(drop.id);
  saveContact(merged);

  return merged;
};
