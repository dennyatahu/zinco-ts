import { proto } from "zapo-js";

import { database, withTransaction } from "@/infra/database";
import type {
  DefaultMedia,
  LinkFields,
  MediaEntry,
  MediaKind,
  MenuProfile,
  SavedImage,
} from "@/modules/menu/types";

interface ProfileRow {
  readonly url: string;
  readonly title: string;
  readonly description: string;
}

interface MediaRow {
  readonly kind: MediaKind;
  readonly image: Uint8Array;
  readonly message: Uint8Array | null;
}

const statements = {
  selectProfile: database.query<ProfileRow, []>(
    "SELECT url, title, description FROM menu_profile WHERE id = 1",
  ),
  upsertProfile: database.query<null, [string, string, string]>(
    `
      INSERT INTO menu_profile (id, url, title, description) VALUES (1, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        url = excluded.url,
        title = excluded.title,
        description = excluded.description,
        update_at = unixepoch()
    `,
  ),
  selectActive: database.query<MediaRow, []>("SELECT kind, image, message FROM menu_active_media"),
  upsertActive: database.query<null, [MediaKind, Uint8Array, Uint8Array]>(
    `
      INSERT INTO menu_active_media (kind, image, message) VALUES (?, ?, ?)
      ON CONFLICT(kind) DO UPDATE SET
        image = excluded.image,
        message = excluded.message,
        update_at = unixepoch()
    `,
  ),
  deleteActive: database.query<null, [MediaKind]>("DELETE FROM menu_active_media WHERE kind = ?"),
  selectDefaults: database.query<MediaRow, []>(
    "SELECT kind, image, message FROM menu_default_media",
  ),
  upsertDefault: database.query<null, [MediaKind, Uint8Array, Uint8Array | null]>(
    `
      INSERT INTO menu_default_media (kind, image, message) VALUES (?, ?, ?)
      ON CONFLICT(kind) DO UPDATE SET
        image = excluded.image,
        message = excluded.message,
        update_at = unixepoch()
    `,
  ),
  selectSaved: database.query<SavedImage, [MediaKind]>(
    "SELECT name, image FROM menu_saved_media WHERE kind = ? ORDER BY id",
  ),
  deleteSaved: database.query<null, [MediaKind]>("DELETE FROM menu_saved_media WHERE kind = ?"),
  insertSaved: database.query<null, [MediaKind, string, Uint8Array]>(
    "INSERT INTO menu_saved_media (kind, name, image) VALUES (?, ?, ?)",
  ),
};

const encodeFields = (fields: LinkFields): Uint8Array =>
  new Uint8Array(proto.Message.ExtendedTextMessage.encode(fields).finish());

const decodeFields = (value: Uint8Array | null): LinkFields | undefined => {
  if (!value) return undefined;

  try {
    return proto.Message.ExtendedTextMessage.decode(new Uint8Array(value));
  } catch {
    return undefined;
  }
};

const toBytes = (value: Uint8Array): Uint8Array => new Uint8Array(value);

export const menuStorage = {
  readProfile: (): MenuProfile | undefined => statements.selectProfile.get() ?? undefined,

  saveProfile: ({ url, title, description }: MenuProfile): void => {
    statements.upsertProfile.run(url, title, description);
  },

  readActive: (): Partial<Record<MediaKind, MediaEntry>> => {
    const entries: Partial<Record<MediaKind, MediaEntry>> = {};

    for (const { kind, image, message } of statements.selectActive.all()) {
      const fields = decodeFields(message);
      if (fields) entries[kind] = { image: toBytes(image), fields };
    }

    return entries;
  },

  saveActive: (kind: MediaKind, entry: MediaEntry | undefined): void => {
    if (!entry) {
      statements.deleteActive.run(kind);
      return;
    }

    statements.upsertActive.run(kind, entry.image, encodeFields(entry.fields));
  },

  readDefaults: (): Partial<Record<MediaKind, DefaultMedia>> => {
    const entries: Partial<Record<MediaKind, DefaultMedia>> = {};

    for (const { kind, image, message } of statements.selectDefaults.all()) {
      entries[kind] = { image: toBytes(image), fields: decodeFields(message) };
    }

    return entries;
  },

  saveDefault: (kind: MediaKind, entry: DefaultMedia): void => {
    statements.upsertDefault.run(
      kind,
      entry.image,
      entry.fields ? encodeFields(entry.fields) : null,
    );
  },

  readSaved: (kind: MediaKind): SavedImage[] =>
    statements.selectSaved.all(kind).map(({ name, image }) => ({ name, image: toBytes(image) })),

  saveSaved: (kind: MediaKind, list: readonly SavedImage[]): void => {
    withTransaction(() => {
      statements.deleteSaved.run(kind);
      for (const { name, image } of list) statements.insertSaved.run(kind, name, image);
    });
  },
};
