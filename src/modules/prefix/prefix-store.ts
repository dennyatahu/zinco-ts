import { database, settings, withTransaction } from "@/infra/database";
import { pluginRegistry } from "@/modules/plugins";
import type { ActionResult } from "@/shared/types";

export interface PrefixSnapshot {
  readonly enabled: boolean;
  readonly prefixes: readonly string[];
}

export interface PrefixMatch {
  readonly matched: boolean;
  readonly prefix: string | undefined;
  readonly body: string | undefined;
}

const SETTING_KEY = "prefix_mode";
const DEFAULT_PREFIX = ".";
const emptyPrefix: ActionResult = { ok: false, message: "Prefix can't be empty." };

const statements = {
  select: database.query<{ value: string }, []>("SELECT value FROM prefixes ORDER BY position"),
  clear: database.query<null, []>("DELETE FROM prefixes"),
  insert: database.query<null, [number, string]>(
    "INSERT INTO prefixes (position, value) VALUES (?, ?)",
  ),
};

export class PrefixStore {
  #enabled = false;
  #prefixes: string[] = [DEFAULT_PREFIX];
  #longestFirst: readonly string[] = this.#prefixes;

  load(): void {
    this.#enabled = settings.get(SETTING_KEY) === "1";

    const rows = statements.select.all();

    this.#prefixes = rows.length ? rows.map((row) => row.value) : [DEFAULT_PREFIX];
    this.#reindex();

    if (!rows.length) this.#save();
  }

  snapshot(): PrefixSnapshot {
    return { enabled: this.#enabled, prefixes: [...this.#prefixes] };
  }

  match(input: string | undefined): PrefixMatch {
    if (!this.#enabled) return { matched: true, prefix: undefined, body: input };

    if (input) {
      for (const prefix of this.#longestFirst) {
        if (!input.startsWith(prefix)) continue;

        return {
          matched: true,
          prefix,
          body: input.slice(prefix.length).trimStart() || undefined,
        };
      }
    }

    return { matched: false, prefix: undefined, body: input };
  }

  enable(): ActionResult {
    if (this.#enabled) return { ok: false, message: "Prefix is already on." };

    this.#enabled = true;
    settings.set(SETTING_KEY, "1");
    return { ok: true, message: "Prefix is on." };
  }

  disable(): ActionResult {
    if (!this.#enabled) return { ok: false, message: "Prefix is already off." };

    this.#enabled = false;
    settings.set(SETTING_KEY, "0");
    return { ok: true, message: "Prefix is off." };
  }

  add(value: string | undefined): ActionResult {
    const prefix = value?.trim();
    if (!prefix) return emptyPrefix;

    if (pluginRegistry.find(prefix)?.bypassPrefix) {
      return { ok: false, message: `Prefix "${prefix}" is used by a command.` };
    }

    if (this.#prefixes.includes(prefix)) {
      return { ok: false, message: `Prefix "${prefix}" already exists.` };
    }

    this.#prefixes.push(prefix);
    this.#reindex();
    this.#save();
    return { ok: true, message: `Prefix "${prefix}" has been added.` };
  }

  remove(value: string | undefined): ActionResult {
    const input = value?.trim();
    if (!input) return emptyPrefix;

    let index = this.#prefixes.indexOf(input);

    if (index === -1) {
      if (!/^\d+$/.test(input)) {
        return {
          ok: false,
          message: /\d/.test(input) ? "Invalid prefix index." : `Prefix "${input}" not found.`,
        };
      }

      index = Number(input) - 1;

      if (index < 0 || index >= this.#prefixes.length) {
        return { ok: false, message: "Prefix index out of range." };
      }
    }

    if (this.#prefixes.length === 1) {
      return { ok: false, message: "Can't delete the last prefix." };
    }

    const [removed] = this.#prefixes.splice(index, 1);
    this.#reindex();
    this.#save();
    return { ok: true, message: `Prefix "${removed}" has been deleted.` };
  }

  #reindex(): void {
    this.#longestFirst = this.#prefixes.toSorted((a, b) => b.length - a.length);
  }

  #save(): void {
    withTransaction(() => {
      statements.clear.run();
      this.#prefixes.forEach((value, position) => statements.insert.run(position, value));
    });
  }
}

export const prefixStore = new PrefixStore();
