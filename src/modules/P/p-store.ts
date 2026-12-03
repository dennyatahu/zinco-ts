import { database, settings, withTransaction } from "@/infra/database";
import { pluginRegistry } from "@/modules/plugins";
import type { ActionResult } from "@/shared/types";

export interface PSnapshot {
  readonly enabled: boolean;
  readonly Ps: readonly string[];
}

export interface PMatch {
  readonly matched: boolean;
  readonly P: string | undefined;
  readonly body: string | undefined;
}

const SETTING_KEY = "prefix_mode";
const DEFAULT_P = ".";
const emptyP: ActionResult = { ok: false, message: "Prefix can't be empty." };

const statements = {
  select: database.query<{ value: string }, []>("SELECT value FROM prefixes ORDER BY position"),
  clear: database.query<null, []>("DELETE FROM prefixes"),
  insert: database.query<null, [number, string]>(
    "INSERT INTO prefixes (position, value) VALUES (?, ?)",
  ),
};

export class PStore {
  #enabled = false;
  #Ps: string[] = [DEFAULT_P];
  #longestFirst: readonly string[] = this.#Ps;

  load(): void {
    this.#enabled = settings.get(SETTING_KEY) === "1";

    const rows = statements.select.all();

    this.#Ps = rows.length ? rows.map((row) => row.value) : [DEFAULT_P];
    this.#reindex();

    if (!rows.length) this.#save();
  }

  snapshot(): PSnapshot {
    return { enabled: this.#enabled, Ps: [...this.#Ps] };
  }

  match(input: string | undefined): PMatch {
    if (!this.#enabled) return { matched: true, P: undefined, body: input };

    if (input) {
      for (const P of this.#longestFirst) {
        if (!input.startsWith(P)) continue;

        return {
          matched: true,
          P,
          body: input.slice(P.length).trimStart() || undefined,
        };
      }
    }

    return { matched: false, P: undefined, body: input };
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
    const P = value?.trim();
    if (!P) return emptyP;

    if (pluginRegistry.find(P)?.bypassP) {
      return { ok: false, message: `Prefix "${P}" is used by a command.` };
    }

    if (this.#Ps.includes(P)) {
      return { ok: false, message: `Prefix "${P}" already exists.` };
    }

    this.#Ps.push(P);
    this.#reindex();
    this.#save();
    return { ok: true, message: `Prefix "${P}" has been added.` };
  }

  remove(value: string | undefined): ActionResult {
    const input = value?.trim();
    if (!input) return emptyP;

    let index = this.#Ps.indexOf(input);

    if (index === -1) {
      if (!/^\d+$/.test(input)) {
        return {
          ok: false,
          message: /\d/.test(input) ? "Invalid prefix index." : `Prefix "${input}" not found.`,
        };
      }

      index = Number(input) - 1;

      if (index < 0 || index >= this.#Ps.length) {
        return { ok: false, message: "Prefix index out of range." };
      }
    }

    if (this.#Ps.length === 1) {
      return { ok: false, message: "Can't delete the last prefix." };
    }

    const [removed] = this.#Ps.splice(index, 1);
    this.#reindex();
    this.#save();
    return { ok: true, message: `Prefix "${removed}" has been deleted.` };
  }

  #reindex(): void {
    this.#longestFirst = this.#Ps.toSorted((a, b) => b.length - a.length);
  }

  #save(): void {
    withTransaction(() => {
      statements.clear.run();
      this.#Ps.forEach((value, position) => statements.insert.run(position, value));
    });
  }
}

export const pStore = new PStore();
