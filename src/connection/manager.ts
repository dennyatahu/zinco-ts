import type { WaClient } from "zapo-js";

import { logger } from "@/logger";

import {
  BASE_DELAY_MS,
  FAST_DELAY_MS,
  MAX_DELAY_MS,
  MAX_FAILURES,
  STABLE_AFTER_MS,
} from "@/connection/constants";
import { decide } from "@/connection/retry-policy";
import type { CloseEvent, Connection, ConnectionOptions } from "@/connection/types";
import { waitForSessionCleared } from "@/connection/session";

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
      logger.error("failed to connect", { error });
      schedule(false);
    }
  };

  const schedule = (fast: boolean): void => {
    if (stopped || retryTimer) return;

    failures += 1;

    if (failures > MAX_FAILURES) {
      logger.error("too many failed reconnect attempts, exiting", {
        failures,
      });
      stopped = true;
      void options.exit(1);
      return;
    }

    const base = fast ? FAST_DELAY_MS : Math.min(BASE_DELAY_MS * 2 ** (failures - 1), MAX_DELAY_MS);
    const delay = Math.round(base * (0.8 + Math.random() * 0.4));

    logger.warn("reconnecting", { attempt: failures, delayMs: delay });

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

    logger.warn("connection closed", {
      reason: event.reason,
      code: event.code,
      isLogout: event.isLogout,
    });

    if (decision === "stop") {
      logger.error("connection cannot be recovered automatically", {
        reason: event.reason,
      });
      stopped = true;
      clearRetry();
      void options.exit(1);
      return;
    }

    if (decision === "logout") {
      logger.warn("device logged out, session cleared. start the bot again to pair");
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

    logger.info("connection open", {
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
