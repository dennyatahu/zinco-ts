export const reconnectPolicy = {
  baseDelayMs: 2_000,
  fastDelayMs: 1_500,
  maxDelayMs: 60_000,
  stableAfterMs: 30_000,
  maxFailures: 15,
} as const;

export const sessionClearPolicy = {
  timeoutMs: 5_000,
  settleMs: 500,
  pollMs: 100,
} as const;

export const fatalCloseReasons: ReadonlySet<string> = new Set([
  "stream_error_replaced",
  "failure_bad_user_agent",
]);
