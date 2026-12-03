import type { WaClient } from "zapo-js";

import { reconnectPolicy } from "@/connection/constants";
import { decideRecovery } from "@/connection/recovery";
import type { Connection, ConnectionClosedEvent, ConnectionOptions } from "@/connection/types";
import { waitForSessionClear } from "@/connection/wait-for-session-clear";
import { logger } from "@/infra/logger";

type Timer = ReturnType<typeof setTimeout>;

const cancel = (timer: Timer | undefined): undefined => {
  clearTimeout(timer);
  return undefined;
};

const computeDelay = (failures: number, fast: boolean): number => {
  const base = fast
    ? reconnectPolicy.fastDelayMs
    : Math.min(reconnectPolicy.baseDelayMs * 2 ** (failures - 1), reconnectPolicy.maxDelayMs);

  return Math.round(base * (0.8 + Math.random() * 0.4));
};

export function createConnection(client: WaClient, { exit }: ConnectionOptions): Connection {
  let stopped = false;
  let failures = 0;
  let retryTimer: Timer | undefined;
  let stableTimer: Timer | undefined;

  async function connect(): Promise<void> {
    if (stopped || client.getState().connected) return;

    try {
      await client.connect();
    } catch (error) {
      logger.error("failed to connect", { error });
      scheduleReconnect(false);
    }
  }

  function scheduleReconnect(fast: boolean): void {
    if (stopped || retryTimer) return;

    failures += 1;

    if (failures > reconnectPolicy.maxFailures) {
      logger.error("too many failed reconnect attempts, exiting", { failures });
      stopped = true;
      void exit(1);
      return;
    }

    const delayMs = computeDelay(failures, fast);

    logger.warn("reconnecting", { attempt: failures, delayMs });

    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      void connect();
    }, delayMs);
  }

  function handleClose(event: ConnectionClosedEvent): void {
    stableTimer = cancel(stableTimer);

    if (stopped) return;

    const action = decideRecovery(event);
    if (action === "ignore") return;

    logger.warn("connection closed", {
      reason: event.reason,
      code: event.code,
      isLogout: event.isLogout,
    });

    switch (action) {
      case "stop":
        logger.error("connection cannot be recovered automatically", { reason: event.reason });
        stopped = true;
        retryTimer = cancel(retryTimer);
        void exit(1);
        return;
      case "logout":
        logger.warn("device logged out, session cleared. start the bot again to pair");
        stopped = true;
        retryTimer = cancel(retryTimer);
        void waitForSessionClear(client).then(() => exit(0));
        return;
      default:
        scheduleReconnect(action === "retry-fast");
    }
  }

  client.on("connection", (event) => {
    if (event.status === "close") {
      handleClose(event);
      return;
    }

    retryTimer = cancel(retryTimer);
    stableTimer = cancel(stableTimer);

    logger.info("connection open", {
      reason: event.reason,
      isNewLogin: event.isNewLogin,
    });

    stableTimer = setTimeout(() => {
      stableTimer = undefined;
      failures = 0;
    }, reconnectPolicy.stableAfterMs);
  });

  return {
    start: connect,
    stop: () => {
      stopped = true;
      retryTimer = cancel(retryTimer);
      stableTimer = cancel(stableTimer);
    },
  };
}
