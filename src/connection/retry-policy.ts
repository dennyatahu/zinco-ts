import { STOP_REASONS } from "@/connection/constants";
import type { CloseEvent, Decision } from "@/connection/types";

export const decide = (event: CloseEvent): Decision => {
  if (event.isLogout) return "logout";
  if (event.reason === "client_disconnected") return "ignore";
  if (STOP_REASONS.has(event.reason)) return "stop";
  if (event.reason === "stream_error_force_login") return "retry-fast";
  return "retry";
};
