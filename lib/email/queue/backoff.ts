/**
 * Retry delay for bulk recipients. Exponential backoff, capped, with a
 * longer floor for provider rate limiting (429). attempt is 1-based
 * (the attempt that just failed).
 */
export function retryDelayMs(attempt: number, errorCode?: string): number {
  const base = errorCode === "PROVIDER_RATE_LIMITED" ? 120_000 : 30_000;
  const delay = base * 2 ** Math.max(0, attempt - 1);
  return Math.min(delay, 15 * 60_000);
}

export function nextAttemptAt(attempt: number, errorCode?: string, now = new Date()): string {
  return new Date(now.getTime() + retryDelayMs(attempt, errorCode)).toISOString();
}
