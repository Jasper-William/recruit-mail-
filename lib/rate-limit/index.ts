/**
 * In-process sliding-window limiter for AI generation and sensitive APIs.
 * NOTE: on Vercel each instance has its own memory, so this is a first line
 * of defence only; provider-side limits and DB counters remain authoritative
 * for sending. See docs/RISKS.md.
 */
const buckets = new Map<string, number[]>();

export function checkRateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    buckets.set(key, hits);
    return false;
  }
  hits.push(now);
  buckets.set(key, hits);
  return true;
}
