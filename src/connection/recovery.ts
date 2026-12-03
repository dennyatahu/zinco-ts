import { fatalCloseReasons } from "@/connection/constants";
import type { ConnectionClosedEvent, RecoveryAction } from "@/connection/types";

export const decideRecovery = (event: ConnectionClosedEvent): RecoveryAction => {
  if (event.isLogout) return "logout";
  if (event.reason === "client_disconnected") return "ignore";
  if (fatalCloseReasons.has(event.reason)) return "stop";
  if (event.reason === "stream_error_force_login") return "retry-fast";
  return "retry";
};
