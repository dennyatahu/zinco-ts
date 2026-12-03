import type { Proto, WaClient, WaSendMessageContent } from "zapo-js";

import { config } from "@config";
import { logger } from "@/infra/logger";
import {
  DEFAULT_MEDIA_URLS,
  DEFAULT_MENU_URL,
  MAX_NAME_LENGTH,
  MEDIA_KINDS,
} from "@/modules/menu/constants";
import { MenuError } from "@/modules/menu/errors";
import { buildFields, resolveImage } from "@/modules/menu/image";
import {
  allMenu,
  categoryMenu,
  emptyMenu,
  mainMenu,
  savedList,
  unknownCategory,
} from "@/modules/menu/layout";
import { menuStorage } from "@/modules/menu/storage";
import type {
  DefaultMedia,
  LinkFields,
  MediaEntry,
  MediaKind,
  MediaRef,
  MenuGroup,
  MenuProfile,
  SavedImage,
  TextField,
} from "@/modules/menu/types";
import { pluginRegistry } from "@/modules/plugins";

const LABELS: Record<MediaKind, string> = { thumbnail: "Thumbnail", favicon: "Favicon" };

const TEXT_LABELS: Record<TextField, string> = {
  url: "URL",
  title: "Title",
  description: "Description",
};

const THUMBNAIL_KEYS = [
  "jpegThumbnail",
  "thumbnailDirectPath",
  "thumbnailEncSha256",
  "thumbnailSha256",
  "mediaKey",
  "mediaKeyTimestamp",
  "thumbnailWidth",
  "thumbnailHeight",
] as const satisfies readonly (keyof LinkFields)[];

const FAVICON_KEYS = ["faviconMmsMetadata"] as const satisfies readonly (keyof LinkFields)[];

const SOURCE_REQUIRED = "Provide an image link, a saved name or number, or reply to an image.";

const sameBytes = (a: Uint8Array, b: Uint8Array): boolean => Buffer.compare(a, b) === 0;

const pickFields = (fields: LinkFields | undefined, keys: readonly (keyof LinkFields)[]) =>
  Object.fromEntries(keys.flatMap((key) => (fields?.[key] != null ? [[key, fields[key]]] : [])));

const keysOf = (kind: MediaKind) => (kind === "thumbnail" ? THUMBNAIL_KEYS : FAVICON_KEYS);

const emptySaved = (): Record<MediaKind, SavedImage[]> => ({ thumbnail: [], favicon: [] });

export class MenuManager {
  #profile: MenuProfile = {
    url: DEFAULT_MENU_URL,
    title: config.menu.title,
    description: config.menu.description,
  };
  #active: Partial<Record<MediaKind, MediaEntry>> = {};
  #defaults: Partial<Record<MediaKind, DefaultMedia>> = {};
  #saved = emptySaved();
  #sync: Promise<void> = Promise.resolve();
  #preparing: Promise<void> | undefined;

  load(): void {
    const profile = menuStorage.readProfile();

    if (profile) this.#profile = profile;
    else menuStorage.saveProfile(this.#profile);

    this.#active = menuStorage.readActive();
    this.#defaults = menuStorage.readDefaults();
    this.#saved = {
      thumbnail: menuStorage.readSaved("thumbnail"),
      favicon: menuStorage.readSaved("favicon"),
    };
  }

  syncDefaults(): Promise<void> {
    this.#sync = Promise.all(MEDIA_KINDS.map((kind) => this.#syncDefault(kind))).then(() => {});
    return this.#sync;
  }

  prepare(client: WaClient): Promise<void> {
    this.#preparing ??= this.#prepare(client).finally(() => {
      this.#preparing = undefined;
    });

    return this.#preparing;
  }

  browse(input: string | undefined, prefix: string): string {
    const groups = this.#groups();
    if (!groups.length) return emptyMenu();

    const key = input?.trim().toLowerCase();
    if (!key) return mainMenu(groups, prefix);
    if (key === "all") return allMenu(groups, prefix);

    const group = groups.find(({ category }) => category.toLowerCase() === key);

    return group
      ? categoryMenu(group, prefix)
      : unknownCategory(input?.trim() ?? key, groups, prefix);
  }

  async compose(text: string, client: WaClient): Promise<WaSendMessageContent> {
    const { url, title, description } = this.#profile;
    if (!url) return text;

    await this.prepare(client);

    const thumbnail = pickFields(this.#fieldsOf("thumbnail"), THUMBNAIL_KEYS);
    const favicon = pickFields(this.#fieldsOf("favicon"), FAVICON_KEYS);

    const extendedTextMessage: Proto.Message.IExtendedTextMessage = {
      text: `${url}\n\n${text}`,
      matchedText: url,
      title: title || undefined,
      description: description || undefined,
      ...thumbnail,
      ...favicon,
    };

    return { extendedTextMessage };
  }

  getText(field: TextField): string {
    const value = this.#profile[field];
    if (!value) throw new MenuError(`${TEXT_LABELS[field]} is empty.`);
    return value;
  }

  setText(field: TextField, value: string | undefined): void {
    const text = value?.trim();
    if (!text) {
      throw new MenuError(`${TEXT_LABELS[field]} can't be empty. Use "del" to clear it.`);
    }

    if (field === "url" && !/^https?:\/\//i.test(text)) {
      throw new MenuError("That URL is not valid. It must start with http:// or https://.");
    }

    this.#updateProfile({ [field]: text });
  }

  clearText(field: TextField): void {
    if (!this.#profile[field]) throw new MenuError(`${TEXT_LABELS[field]} is already empty.`);
    this.#updateProfile({ [field]: "" });
  }

  getMedia(kind: MediaKind): Uint8Array {
    const image = (this.#active[kind] ?? this.#defaults[kind])?.image;
    if (!image) throw new MenuError(`No ${LABELS[kind].toLowerCase()} is available.`);
    return image;
  }

  async setMedia(
    client: WaClient,
    kind: MediaKind,
    source: string | Uint8Array | MediaRef | undefined,
  ): Promise<string> {
    const image =
      source === undefined
        ? undefined
        : typeof source === "string" || source instanceof Uint8Array
          ? await resolveImage(kind, source)
          : this.#findSaved(kind, source).image;

    if (!image) throw new MenuError(SOURCE_REQUIRED);

    const fields = await this.#upload(client, kind, image);

    this.#active[kind] = { image, fields };
    menuStorage.saveActive(kind, this.#active[kind]);

    return `${LABELS[kind]} updated.`;
  }

  async saveMedia(
    kind: MediaKind,
    source: string | Uint8Array | undefined,
    name: string | undefined,
  ): Promise<string> {
    if (source === undefined) throw new MenuError(SOURCE_REQUIRED);

    const image = await resolveImage(kind, source);
    const entryName = this.#resolveName(kind, name);

    this.#saved[kind] = [...this.#saved[kind], { name: entryName, image }];
    menuStorage.saveSaved(kind, this.#saved[kind]);

    return `${LABELS[kind]} saved as [${entryName}] (#${this.#saved[kind].length}).`;
  }

  removeMedia(kind: MediaKind, ref: MediaRef): string {
    const entry = this.#findSaved(kind, ref);

    this.#saved[kind] = this.#saved[kind].filter((item) => item !== entry);
    menuStorage.saveSaved(kind, this.#saved[kind]);

    return `${LABELS[kind]} [${entry.name}] deleted.`;
  }

  formatSaved(kinds: readonly MediaKind[] = MEDIA_KINDS): string {
    return savedList(
      kinds.map((kind) => ({
        label: `${LABELS[kind]}s`,
        names: this.#saved[kind].map(({ name }) => name),
      })),
    );
  }

  #fieldsOf(kind: MediaKind): LinkFields | undefined {
    return (this.#active[kind] ?? this.#defaults[kind])?.fields;
  }

  #updateProfile(patch: Partial<MenuProfile>): void {
    this.#profile = { ...this.#profile, ...patch };
    menuStorage.saveProfile(this.#profile);
  }

  async #upload(client: WaClient, kind: MediaKind, image: Uint8Array): Promise<LinkFields> {
    try {
      return await buildFields(client, kind, image);
    } catch (error) {
      if (error instanceof MenuError) throw error;

      logger.error("menu media upload failed", { error, kind });
      throw new MenuError(`Failed to upload the ${LABELS[kind].toLowerCase()}.`);
    }
  }

  async #syncDefault(kind: MediaKind): Promise<void> {
    try {
      const image = await resolveImage(kind, DEFAULT_MEDIA_URLS[kind]);
      const current = this.#defaults[kind];

      if (current && sameBytes(current.image, image)) return;

      const entry: DefaultMedia = { image, fields: undefined };

      this.#defaults[kind] = entry;
      menuStorage.saveDefault(kind, entry);
    } catch (error) {
      logger.warn("default menu media unavailable", { error, kind });
    }
  }

  async #prepare(client: WaClient): Promise<void> {
    await this.#sync;

    await Promise.all(
      MEDIA_KINDS.map(async (kind) => {
        const entry = this.#defaults[kind];
        if (!entry || entry.fields) return;

        try {
          const next: DefaultMedia = {
            image: entry.image,
            fields: await buildFields(client, kind, entry.image),
          };

          if (this.#defaults[kind] !== entry) return;

          this.#defaults[kind] = next;
          menuStorage.saveDefault(kind, next);
        } catch (error) {
          logger.warn("default menu media upload failed", { error, kind });
        }
      }),
    );
  }

  #findSaved(kind: MediaKind, { name, index }: MediaRef): SavedImage {
    const list = this.#saved[kind];
    const label = LABELS[kind].toLowerCase();

    if (index !== undefined) {
      const entry = list[index - 1];

      if (!entry) {
        throw new MenuError(
          `Index ${index} is out of range. The list has ${list.length} ${label}${list.length === 1 ? "" : "s"}.`,
        );
      }

      return entry;
    }

    const key = name?.trim().toLowerCase();
    if (!key) {
      throw new MenuError(`Specify the saved ${label} name or number. Use "saved" to see them.`);
    }

    const entry = list.find((item) => item.name.toLowerCase() === key);
    if (!entry) throw new MenuError(`No saved ${label} named [${name?.trim()}].`);

    return entry;
  }

  #resolveName(kind: MediaKind, value: string | undefined): string {
    const list = this.#saved[kind];
    const exists = (name: string): boolean =>
      list.some((item) => item.name.toLowerCase() === name.toLowerCase());

    if (value === undefined) {
      let number = list.length + 1;
      while (exists(`${kind}-${number}`)) number += 1;
      return `${kind}-${number}`;
    }

    const name = value.trim();

    if (!name) throw new MenuError("The name can't be empty.");
    if (/^https?:\/\//i.test(name)) throw new MenuError("The name can't be a link.");
    if (/^\d+$/.test(name)) throw new MenuError("The name can't be a number only.");
    if (name.length > MAX_NAME_LENGTH) {
      throw new MenuError(`The name is too long (max ${MAX_NAME_LENGTH} characters).`);
    }
    if (exists(name)) throw new MenuError(`The name [${name}] is already used.`);

    return name;
  }

  #groups(): MenuGroup[] {
    const grouped = new Map<string, { category: string; commands: string[] }>();

    for (const { commands, category } of pluginRegistry.plugins) {
      if (!commands.length) continue;

      const key = category.toLowerCase();
      const group = grouped.get(key) ?? { category, commands: [] };

      group.commands.push(...commands);
      grouped.set(key, group);
    }

    return [...grouped.values()]
      .map(({ category, commands }) => ({ category, commands: [...new Set(commands)] }))
      .sort((a, b) => a.category.localeCompare(b.category));
  }
}

export const menuManager = new MenuManager();
