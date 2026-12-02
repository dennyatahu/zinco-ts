export const BASE_DELAY_MS = 2_000;
export const FAST_DELAY_MS = 1_500;
export const MAX_DELAY_MS = 60_000;
export const STABLE_AFTER_MS = 30_000;
export const MAX_FAILURES = 15;

export const CLEAR_TIMEOUT_MS = 5_000;
export const CLEAR_SETTLE_MS = 500;

export const STOP_REASONS = new Set<string>(["stream_error_replaced", "failure_bad_user_agent"]);
