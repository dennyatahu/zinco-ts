import { db, getSetting, setSetting, transaction } from "@/database";
import { pluginManager } from "@/managers";

export interface PrefixConfig {
  readonly isActive: boolean;
  readonly prefixList: readonly string[];
}

export interface PrefixResolution {
  readonly ok: boolean;
  readonly prefix: string | undefined;
  readonly string: string | undefined;
}

export interface PrefixResult {
  readonly ok: boolean;
  readonly message: string;
}

const defaultPrefix = ".";

export class PrefixManager {
  #isActive = false;
  #prefixList: string[] = [defaultPrefix];

  init(): void {
    this.#isActive = getSetting("prefix_mode") === "1";

    const rows = db
      .query<{ value: string }, []>("SELECT value FROM prefixes ORDER BY position")
      .all();

    this.#prefixList = rows.length ? rows.map((row) => row.value) : [defaultPrefix];
    if (!rows.length) this.#persist();
  }

  getConfig(): PrefixConfig {
    return { isActive: this.#isActive, prefixList: [...this.#prefixList] };
  }

  resolve(input: string | undefined): PrefixResolution {
    if (!this.#isActive) {
      return { ok: true, prefix: undefined, string: input };
    }

    if (input) {
      const prefixes = [...this.#prefixList].sort((a, b) => b.length - a.length);

      for (const prefix of prefixes) {
        if (!input.startsWith(prefix)) continue;

        const rest = input.slice(prefix.length).trimStart();
        return {
          ok: true,
          prefix,
          string: rest || undefined,
        };
      }
    }

    return { ok: false, prefix: undefined, string: input };
  }

  enablePrefix(): PrefixResult {
    if (this.#isActive) return { ok: false, message: "Prefix is already on." };

    this.#isActive = true;
    setSetting("prefix_mode", "1");
    return { ok: true, message: "Prefix is on." };
  }

  disablePrefix(): PrefixResult {
    if (!this.#isActive) return { ok: false, message: "Prefix is already off." };

    this.#isActive = false;
    setSetting("prefix_mode", "0");
    return { ok: true, message: "Prefix is off." };
  }

  addPrefix(value: string | undefined): PrefixResult {
    const prefix = value?.trim();
    if (!prefix) return { ok: false, message: "Prefix can't be empty." };

    if (pluginManager.get(prefix)?.props.options.bypassPrefix) {
      return { ok: false, message: `Prefix "${prefix}" is used by a command.` };
    }

    if (this.#prefixList.includes(prefix)) {
      return { ok: false, message: `Prefix "${prefix}" already exists.` };
    }

    this.#prefixList.push(prefix);
    this.#persist();
    return { ok: true, message: `Prefix "${prefix}" has been added.` };
  }

  deletePrefix(value: string | undefined): PrefixResult {
    const input = value?.trim();
    if (!input) return { ok: false, message: "Prefix can't be empty." };

    const textIndex = this.#prefixList.indexOf(input);
    let index = textIndex;

    if (index === -1) {
      if (!/^\d+$/.test(input)) {
        if (/\d/.test(input)) {
          return { ok: false, message: "Invalid prefix index." };
        }

        return { ok: false, message: `Prefix "${input}" not found.` };
      }

      index = Number(input) - 1;
      if (index < 0 || index >= this.#prefixList.length) {
        return { ok: false, message: "Prefix index out of range." };
      }
    }

    if (this.#prefixList.length === 1) {
      return { ok: false, message: "Can't delete the last prefix." };
    }

    const [removed] = this.#prefixList.splice(index, 1);
    this.#persist();
    return { ok: true, message: `Prefix "${removed}" has been deleted.` };
  }

  #persist(): void {
    transaction(() => {
      db.run("DELETE FROM prefixes");

      const insert = db.query(
        "INSERT INTO prefixes (position, value) VALUES (?, ?)",
      );

      this.#prefixList.forEach((value, position) => insert.run(position, value));
    });
  }
}

export const prefixManager = new PrefixManager();
