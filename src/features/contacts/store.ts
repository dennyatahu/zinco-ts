import { isLidJid, isUserJid, parsePhoneJid, toUserJid } from "zapo-js";

import { db } from "@/features/contacts/database";

export interface ContactRecord {
  readonly id: number;
  readonly jidPn?: string;
  readonly jidLid?: string;
  readonly pushName?: string;
  readonly username?: string;
  readonly displayName?: string;
  readonly usernameCheckedAt?: number;
  readonly source?: string;
  readonly sourceUpdatedAt?: number;
}

export interface ContactInput {
  readonly jidPn?: string | null;
  readonly jidLid?: string | null;
  readonly pushName?: string | null;
  readonly username?: string | null;
  readonly displayName?: string | null;
  readonly source?: string;
  readonly at?: number;
}

interface ContactRow {
  readonly id: number;
  readonly push_name: string | null;
  readonly username: string | null;
  readonly display_name: string | null;
  readonly jid_pn: string | null;
  readonly jid_lid: string | null;
  readonly username_checked_at: number | null;
  readonly source: string | null;
  readonly source_updated_at: number | null;
  readonly created_at: number;
  readonly updated_at: number;
}

type Value = string | null;

export const normalizeJid = (value: string | null | undefined): string | null => {
  const trimmed = value?.trim();
  if (!trimmed) return null;

  const jid = toUserJid(trimmed, { canonicalizeSignalServer: true });
  return /^\d+$/.test(jid) ? parsePhoneJid(jid) : jid;
};

const cleanText = (value: string | null | undefined): Value => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

const cleanUsername = (value: string | null | undefined): Value =>
  cleanText(value?.trim().replace(/^@/, ""));

const keepOrClean = (incoming: string | null | undefined, previous: Value, username = false): Value =>
  incoming === undefined ? previous : username ? cleanUsername(incoming) : cleanText(incoming);

const toRecord = (row: ContactRow): ContactRecord => ({
  id: row.id,
  jidPn: row.jid_pn ?? undefined,
  jidLid: row.jid_lid ?? undefined,
  pushName: row.push_name ?? undefined,
  username: row.username ?? undefined,
  displayName: row.display_name ?? undefined,
  usernameCheckedAt: row.username_checked_at ?? undefined,
  source: row.source ?? undefined,
  sourceUpdatedAt: row.source_updated_at ?? undefined,
});

const byPn = db.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_pn = ?");
const byLid = db.query<ContactRow, [string]>("SELECT * FROM contacts WHERE jid_lid = ?");
const byAny = db.query<ContactRow, [string, string]>(
  "SELECT * FROM contacts WHERE jid_pn = ? OR jid_lid = ? LIMIT 1",
);
const all = db.query<ContactRow, []>("SELECT * FROM contacts ORDER BY id");
const total = db.query<{ count: number }, []>("SELECT COUNT(*) AS count FROM contacts");
const unchecked = db.query<ContactRow, [number]>(
  `SELECT * FROM contacts
   WHERE username IS NULL AND (username_checked_at IS NULL OR username_checked_at < ?)
   ORDER BY id`,
);
const clearUsernameStatement = db.query<unknown, [number, string, string]>(
  `UPDATE contacts SET username = NULL, username_checked_at = NULL, updated_at = ?
   WHERE username IS NOT NULL AND (jid_pn = ? OR jid_lid = ?)`,
);
const markChecked = db.query<unknown, [number, number]>(
  "UPDATE contacts SET username_checked_at = ? WHERE id = ?",
);
const remove = db.query<unknown, [number]>("DELETE FROM contacts WHERE id = ?");
const insert = db.query<
  ContactRow,
  [Value, Value, Value, Value, Value, number | null, string | null, number, number, number]
>(
  `INSERT INTO contacts
    (push_name, username, display_name, jid_pn, jid_lid, username_checked_at,
     source, source_updated_at, created_at, updated_at)
   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
   RETURNING *`,
);
const update = db.query<
  ContactRow,
  [Value, Value, Value, Value, Value, number | null, string | null, number, number, number, number]
>(
  `UPDATE contacts
    SET push_name = ?, username = ?, display_name = ?, jid_pn = ?, jid_lid = ?,
        username_checked_at = ?, source = ?, source_updated_at = ?, created_at = ?, updated_at = ?
   WHERE id = ?
   RETURNING *`,
);

const merge = (input: ContactInput): ContactRow => {
  const pn = normalizeJid(input.jidPn);
  const lid = normalizeJid(input.jidLid);
  const at = input.at ?? Date.now();

  const matches = new Map<number, ContactRow>();
  const matchPn = pn ? byPn.get(pn) : null;
  const matchLid = lid ? byLid.get(lid) : null;
  if (matchPn) matches.set(matchPn.id, matchPn);
  if (matchLid) matches.set(matchLid.id, matchLid);

  const [keep, other] = [...matches.values()].sort((a, b) => a.id - b.id);

  if (!keep) {
    return insert.get(
      cleanText(input.pushName),
      cleanUsername(input.username),
      cleanText(input.displayName),
      pn,
      lid,
      null,
      input.source ?? null,
      at,
      at,
      at,
    )!;
  }

  const stale = keep.source_updated_at !== null && at < keep.source_updated_at;
  const previousPushName = keep.push_name ?? other?.push_name ?? null;
  const previousUsername = keep.username ?? other?.username ?? null;
  const previousDisplayName = keep.display_name ?? other?.display_name ?? null;

  const nextPushName = stale ? keep.push_name : keepOrClean(input.pushName, previousPushName);
  const nextUsername = stale ? keep.username : keepOrClean(input.username, previousUsername, true);
  const nextDisplayName = stale
    ? keep.display_name
    : keepOrClean(input.displayName, previousDisplayName);
  const nextPn = pn ?? keep.jid_pn ?? other?.jid_pn ?? null;
  const nextLid = lid ?? keep.jid_lid ?? other?.jid_lid ?? null;
  const usernameCleared = !stale && input.username === null;
  const previousChecked = Math.max(keep.username_checked_at ?? 0, other?.username_checked_at ?? 0);
  const nextChecked = usernameCleared ? null : previousChecked > 0 ? previousChecked : null;
  const nextSource = stale ? keep.source : (input.source ?? keep.source ?? other?.source ?? null);
  const nextSourceAt = stale
    ? keep.source_updated_at
    : Math.max(at, keep.source_updated_at ?? 0, other?.source_updated_at ?? 0);
  const nextCreated = Math.min(keep.created_at, other?.created_at ?? keep.created_at);

  if (
    !other &&
    nextPushName === keep.push_name &&
    nextUsername === keep.username &&
    nextDisplayName === keep.display_name &&
    nextPn === keep.jid_pn &&
    nextLid === keep.jid_lid &&
    nextChecked === keep.username_checked_at &&
    nextSource === keep.source &&
    nextSourceAt === keep.source_updated_at &&
    nextCreated === keep.created_at
  ) {
    return keep;
  }

  if (other) remove.run(other.id);

  return update.get(
    nextPushName,
    nextUsername,
    nextDisplayName,
    nextPn,
    nextLid,
    nextChecked,
    nextSource,
    nextSourceAt,
    nextCreated,
    Date.now(),
    keep.id,
  )!;
};

const hasJid = (input: ContactInput): boolean =>
  Boolean(normalizeJid(input.jidPn) || normalizeJid(input.jidLid));

const coalesce = (inputs: readonly ContactInput[]): ContactInput[] => {
  const merged: ContactInput[] = [];

  for (const input of inputs) {
    const pn = normalizeJid(input.jidPn);
    const lid = normalizeJid(input.jidLid);
    const index = merged.findIndex((existing) => {
      const existingPn = normalizeJid(existing.jidPn);
      const existingLid = normalizeJid(existing.jidLid);
      return (pn !== null && existingPn === pn) || (lid !== null && existingLid === lid);
    });

    if (index === -1) {
      merged.push(input);
      continue;
    }

    const existing = merged[index]!;
    merged[index] = {
      jidPn: pn ?? existing.jidPn,
      jidLid: lid ?? existing.jidLid,
      pushName: input.pushName ?? existing.pushName,
      username: input.username ?? existing.username,
      displayName: input.displayName ?? existing.displayName,
      source: input.source ?? existing.source,
      at: Math.max(input.at ?? 0, existing.at ?? 0) || undefined,
    };
  }

  return merged;
};

const write = db.transaction(merge);
const writeMany = db.transaction((inputs: readonly ContactInput[]): number => {
  let total = 0;
  for (const input of coalesce(inputs)) {
    if (!hasJid(input)) continue;
    merge(input);
    total += 1;
  }
  return total;
});
const markCheckedMany = db.transaction((ids: readonly number[], at: number): void => {
  for (const id of ids) markChecked.run(at, id);
});

export const contactStore = {
  upsert: (input: ContactInput): ContactRecord | null =>
    hasJid(input) ? toRecord(write(input)) : null,
  upsertMany: (inputs: readonly ContactInput[]): number => writeMany(inputs),
  count: (): number => total.get()!.count,
  findAll: (): ContactRecord[] => all.all().map(toRecord),
  findUsernameUnchecked: (before: number): ContactRecord[] =>
    unchecked.all(before).map(toRecord),
  markUsernameChecked: (ids: readonly number[], at: number): void => markCheckedMany(ids, at),
  clearUsername: (jid: string): void => {
    const base = normalizeJid(jid);
    if (!base) return;
    const row = byAny.get(base, base);
    if (row) clearUsernameStatement.run(Date.now(), row.jid_pn ?? "", row.jid_lid ?? "");
  },
  rekeyLid: (oldLid: string, newLid: string): void => {
    const old = normalizeJid(oldLid);
    const next = normalizeJid(newLid);
    if (!old || !next || old === next) return;

    const row = byAny.get(old, old);
    if (!row) return;

    write({
      jidPn: row.jid_pn ?? undefined,
      jidLid: next,
      pushName: row.push_name ?? undefined,
      username: row.username ?? undefined,
      displayName: row.display_name ?? undefined,
      source: "lid_change",
      at: Date.now(),
    });
  },
  getByJid: (jid: string): ContactRecord | null => {
    const base = normalizeJid(jid);
    if (!base) return null;
    const row = byAny.get(base, base);
    return row ? toRecord(row) : null;
  },
};

export const classify = (
  ...jids: (string | null | undefined)[]
): Pick<ContactInput, "jidPn" | "jidLid"> => {
  let jidPn: string | undefined;
  let jidLid: string | undefined;

  for (const jid of jids) {
    const base = normalizeJid(jid);
    if (!base) continue;

    if (isLidJid(base)) jidLid ??= base;
    else if (isUserJid(base)) jidPn ??= base;
  }

  return { jidPn, jidLid };
};
