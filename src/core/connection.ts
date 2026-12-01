import type { WaClient, WaConnectionEvent } from "zapo-js";

import { logger } from "@/shared/logger";

type CloseEvent = Extract<WaConnectionEvent, { status: "close" }>;

type Decision = "ignore" | "retry" | "retry-fast" | "logout" | "stop";

export const RESTART_EXIT_CODE = 75;

const BASE_DELAY_MS = 2_000;
const FAST_DELAY_MS = 1_500;
const MAX_DELAY_MS = 60_000;
const STABLE_AFTER_MS = 30_000;
const MAX_FAILURES = 15;
const CLEAR_TIMEOUT_MS = 5_000;
const CLEAR_SETTLE_MS = 500;

const STOP_REASONS = new Set<string>(["stream_error_replaced", "failure_bad_user_agent"]);

export interface ConnectionOptions {
  readonly exit: (code: number) => Promise<void>;
}

export interface Connection {
  readonly start: () => Promise<void>;
  readonly stop: () => void;
}

const waitForSessionCleared = async (client: WaClient): Promise<void> => {
  const deadline = Date.now() + CLEAR_TIMEOUT_MS;

  while (client.getCredentials() && Date.now() < deadline) {
    await Bun.sleep(100);
  }

  await Bun.sleep(CLEAR_SETTLE_MS);
};

const decide = (event: CloseEvent): Decision => {
  if (event.isLogout) return "logout";
  if (event.reason === "client_disconnected") return "ignore";
  if (STOP_REASONS.has(event.reason)) return "stop";
  if (event.reason === "stream_error_force_login") return "retry-fast";
  return "retry";
};

export function createConnection(client: WaClient, options: ConnectionOptions): Connection {
  let stopped = false;
  let failures = 0;
  let retryTimer: ReturnType<typeof setTimeout> | null = null;
  let stableTimer: ReturnType<typeof setTimeout> | null = null;

  const clearRetry = (): void => {
    if (!retryTimer) return;
    clearTimeout(retryTimer);
    retryTimer = null;
  };

  const clearStable = (): void => {
    if (!stableTimer) return;
    clearTimeout(stableTimer);
    stableTimer = null;
  };

  const connect = async (): Promise<void> => {
    if (stopped) return;
    if (client.getState().connected) return;

    try {
      await client.connect();
    } catch (error) {
      logger.error("Failed to connect", { error });
      schedule(false);
    }
  };

  const schedule = (fast: boolean): void => {
    if (stopped || retryTimer) return;

    failures += 1;

    if (failures > MAX_FAILURES) {
      logger.error("Too many failed reconnect attempts, restarting process", {
        failures,
      });
      stopped = true;
      void options.exit(RESTART_EXIT_CODE);
      return;
    }

    const base = fast ? FAST_DELAY_MS : Math.min(BASE_DELAY_MS * 2 ** (failures - 1), MAX_DELAY_MS);
    const delay = Math.round(base * (0.8 + Math.random() * 0.4));

    logger.warn("Reconnecting", { attempt: failures, delayMs: delay });

    retryTimer = setTimeout(() => {
      retryTimer = null;
      void connect();
    }, delay);
  };

  const handleClose = (event: CloseEvent): void => {
    clearStable();

    if (stopped) return;

    const decision = decide(event);

    if (decision === "ignore") return;

    logger.warn("Connection closed", {
      reason: event.reason,
      code: event.code,
      isLogout: event.isLogout,
    });

    if (decision === "stop") {
      logger.error("Connection cannot be recovered automatically", {
        reason: event.reason,
      });
      stopped = true;
      clearRetry();
      void options.exit(1);
      return;
    }

    if (decision === "logout") {
      logger.warn("Device logged out, session cleared. Start the bot again to pair");
      stopped = true;
      clearRetry();
      void (async () => {
        await waitForSessionCleared(client);
        await options.exit(0);
      })();
      return;
    }

    schedule(decision === "retry-fast");
  };

  client.on("connection", (event) => {
    if (event.status === "close") {
      handleClose(event);
      return;
    }

    clearRetry();
    clearStable();

    logger.info("Connection open", {
      reason: event.reason,
      isNewLogin: event.isNewLogin,
    });

    stableTimer = setTimeout(() => {
      stableTimer = null;
      failures = 0;
    }, STABLE_AFTER_MS);
  });

  return {
    start: connect,
    stop: () => {
      stopped = true;
      clearRetry();
      clearStable();
    },
  };
}
