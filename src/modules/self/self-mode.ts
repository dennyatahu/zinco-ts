import { settings } from "@/infra/database";
import type { ActionResult } from "@/shared/types";

const SETTING_KEY = "self_mode";

export class SelfMode {
  #enabled = true;

  get enabled(): boolean {
    return this.#enabled;
  }

  load(): void {
    this.#enabled = settings.get(SETTING_KEY) !== "0";
  }

  enable(): ActionResult {
    if (this.#enabled) return { ok: false, message: "Self mode is already on." };

    this.#enabled = true;
    settings.set(SETTING_KEY, "1");
    return { ok: true, message: "Self mode is on." };
  }

  disable(): ActionResult {
    if (!this.#enabled) return { ok: false, message: "Self mode is already off." };

    this.#enabled = false;
    settings.set(SETTING_KEY, "0");
    return { ok: true, message: "Self mode is off." };
  }
}

export const selfMode = new SelfMode();
