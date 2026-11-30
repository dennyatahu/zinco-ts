import { isLidJid, toUserJid } from "zapo-js";

import { db } from "@/database";

export interface ContactRecord {
  readonly id: number;
  readonly jidPn?: string;
  readonly jidLid?: string;
  readonly pushName?: string;
  readonly username?: string;
}

export interface ContactInput {
  readonly jidPn?: string;
  readonly jidLid?: string;
  readonly pushName?: string;
  readonly username?: string;
}

interface ContactRow {
  readonly id: number;
  readonly push_name: string | null;
  readonly username: string | null;
  readonly jid_pn: string | null;
  readonly jid_lid: string | null;
  readonly username_checked_at: number | null;
  readonly created_at: number;
  readonly updated_at: number;
}

type Value = string | null;

const clean = (value: string | undefined): Value => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const cleanUsername = (value: string | undefined): Value => clean(value?.trim().replace(/^@/, ""));

const toRecord = (row: ContactRow): ContactRecord => ({
  id: row.id,
  jidPn: row.jid_pn ?? undefined,
  jidLid: row.jid_lid ?? undefined,
  pushName: row.push_name ?? undefined,
  username: row.username ?? undefined,
});

const byPn = db.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_pn = ?");
const byLid = db.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_lid = ?");
const all = db.query<ContactRow, []>("SELECT * FROM contacts ORDER BY id");
const incomplete = db.query<ContactRow, []>(
  "SELECT * FROM contacts WHERE push_name IS NULL OR username IS NULL ORDER BY id",
);
const unchecked = db.query<ContactRow, [number]>(
  `SELECT * FROM contacts
   WHERE username IS NULL AND (username_checked_at IS NULL OR username_checked_at < ?)
   ORDER BY id`,
);
const clearUsername = db.query<unknown, [number, string, string]>(
  `UPDATE contacts SET username = NULL, updated_at = ?
   WHERE username IS NOT NULL AND (jid_pn = ? OR jid_lid = ?)`,
);
const markChecked = db.query<unknown, [number, number]>(
  "UPDATE contacts SET username_checked_at = ? WHERE id = ?",
);
const remove = db.query<unknown, [number]>("DELETE FROM contacts WHERE id = ?");
const insert = db.query<ContactRow, [Value, Value, Value, Value, number, number]>(
  `INSERT INTO contacts (push_name, username, jid_pn, jid_lid, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?)
   RETURNING *`,
);
const update = db.query<ContactRow, [Value, Value, Value, Value, number, number]>(
  `UPDATE contacts
   SET push_name = ?, username = ?, jid_pn = ?, jid_lid = ?, updated_at = ?
   WHERE id = ?
   RETURNING *`,
);

const merge = (input: ContactInput): ContactRow => {
  const pn = clean(input.jidPn);
  const lid = clean(input.jidLid);
  const pushName = clean(input.pushName);
  const username = cleanUsername(input.username);
  const now = Date.now();

  const matches = new Map<number, ContactRow>();
  const matchPn = pn ? byPn.get(pn) : null;
  const matchLid = lid ? byLid.get(lid) : null;

  if (matchPn) matches.set(matchPn.id, matchPn);
  if (matchLid) matches.set(matchLid.id, matchLid);

  const [keep, other] = [...matches.values()].sort((a, b) => a.id - b.id);

  if (!keep) return insert.get(pushName, username, pn, lid, now, now)!;

  if (other) remove.run(other.id);

  const next = {
    pushName: pushName ?? keep.push_name ?? other?.push_name ?? null,
    username: username ?? keep.username ?? other?.username ?? null,
    pn: pn ?? keep.jid_pn ?? other?.jid_pn ?? null,
    lid: lid ?? keep.jid_lid ?? other?.jid_lid ?? null,
  };

  if (
    !other &&
    next.pushName === keep.push_name &&
    next.username === keep.username &&
    next.pn === keep.jid_pn &&
    next.lid === keep.jid_lid
  ) {
    return keep;
  }

  return update.get(next.pushName, next.username, next.pn, next.lid, now, keep.id)!;
};

const hasJid = (input: ContactInput): boolean => Boolean(clean(input.jidPn) || clean(input.jidLid));

const write = db.transaction(merge);

const markCheckedMany = db.transaction((ids: readonly number[], at: number): void => {
  for (const id of ids) markChecked.run(at, id);
});

const writeMany = db.transaction((inputs: readonly ContactInput[]): number => {
  let total = 0;

  for (const input of inputs) {
    if (!hasJid(input)) continue;
    merge(input);
    total += 1;
  }

  return total;
});

export const contactStore = {
  upsert: (input: ContactInput): ContactRecord | null =>
    hasJid(input) ? toRecord(write(input)) : null,
  upsertMany: (inputs: readonly ContactInput[]): number => writeMany(inputs),
  findAll: (): ContactRecord[] => all.all().map(toRecord),
  findIncomplete: (): ContactRecord[] => incomplete.all().map(toRecord),
  findUsernameUnchecked: (before: number): ContactRecord[] => unchecked.all(before).map(toRecord),
  markUsernameChecked: (ids: readonly number[], at: number): void => markCheckedMany(ids, at),
  clearUsername: (jid: string): void => {
    const base = toUserJid(jid);
    clearUsername.run(Date.now(), base, base);
  },
  getByJid: (jid: string): ContactRecord | null => {
    const base = toUserJid(jid);
    const row = isLidJid(base) ? byLid.get(base) : byPn.get(base);
    return row ? toRecord(row) : null;
  },
};
