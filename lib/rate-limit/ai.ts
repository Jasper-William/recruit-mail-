import { supabaseAdmin } from "@/lib/db/supabase";
import { checkRateLimit } from "./index";

export type AiRateLimitSource = "database" | "memory-fallback";

export interface AiRateLimitResult {
  allowed: boolean;
  source: AiRateLimitSource;
}

/** Minimal client shape so the fallback logic is unit-testable. */
export interface AiRateLimitClient {
  rpc(
    fn: "claim_ai_generation",
    args: { p_user_id: string; p_limit: number },
  ): PromiseLike<{ data: unknown; error: unknown }>;
}

/**
 * Claim one AI generation slot for a user (per-hour limit).
 *
 * Primary path is the DB counter added by migration 0004, which is
 * authoritative across serverless instances. IMPORTANT: until that
 * migration has been run on the real database (or if the query fails
 * for any reason) this safely falls back to the in-process limiter
 * instead of breaking AI generation.
 */
export async function claimAiGeneration(
  userId: string,
  limitPerHour: number,
  client?: AiRateLimitClient,
): Promise<AiRateLimitResult> {
  const limit = Number.isFinite(limitPerHour) && limitPerHour > 0 ? Math.floor(limitPerHour) : 30;
  try {
    const db = client ?? (supabaseAdmin() as unknown as AiRateLimitClient);
    const { data, error } = await db.rpc("claim_ai_generation", {
      p_user_id: userId,
      p_limit: limit,
    });
    if (error) throw error;
    if (typeof data !== "boolean") throw new Error("unexpected rpc result");
    return { allowed: data, source: "database" };
  } catch {
    // Table/function missing (migration 0004 not yet applied) or DB error:
    // never block generation on the limiter itself.
    return {
      allowed: checkRateLimit(`ai:${userId}`, limit, 60 * 60 * 1000),
      source: "memory-fallback",
    };
  }
}
