import { getSetting, setSetting } from "@/database";

export interface SelfResult {
  readonly ok: boolean;
  readonly message: string;
}

export class SelfManager {
  #isOn = true;

  init(): void {
    this.#isOn = getSetting("self_mode") !== "0";
  }

  get isOn(): boolean {
    return this.#isOn;
  }

  enable(): SelfResult {
    if (this.#isOn) return { ok: false, message: "Self mode is already on." };

    this.#isOn = true;
    setSetting("self_mode", "1");
    return { ok: true, message: "Self mode is on." };
  }

  disable(): SelfResult {
    if (!this.#isOn) return { ok: false, message: "Self mode is already off." };

    this.#isOn = false;
    setSetting("self_mode", "0");
    return { ok: true, message: "Self mode is off." };
  }
}

export const selfManager = new SelfManager();
