import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { claimAiGeneration, type AiRateLimitClient } from "@/lib/rate-limit/ai";

const okClient = (data: unknown): AiRateLimitClient => ({
  rpc: async () => ({ data, error: null }),
});
const errorClient: AiRateLimitClient = {
  rpc: async () => ({ data: null, error: { message: "function does not exist" } }),
};
const throwingClient: AiRateLimitClient = {
  rpc: async () => {
    throw new Error("network down");
  },
};

describe("claimAiGeneration", () => {
  it("allows when the DB counter claims a slot", async () => {
    const r = await claimAiGeneration("user-db-ok", 30, okClient(true));
    expect(r).toEqual({ allowed: true, source: "database" });
  });
  it("denies (429 path) when the DB counter is at the limit", async () => {
    const r = await claimAiGeneration("user-db-full", 30, okClient(false));
    expect(r).toEqual({ allowed: false, source: "database" });
  });
  it("falls back to memory when migration 0004 is not applied yet", async () => {
    const r = await claimAiGeneration("user-fallback-1", 2, errorClient);
    expect(r).toEqual({ allowed: true, source: "memory-fallback" });
  });
  it("memory fallback still enforces the limit", async () => {
    const user = "user-fallback-limit";
    expect((await claimAiGeneration(user, 2, throwingClient)).allowed).toBe(true);
    expect((await claimAiGeneration(user, 2, throwingClient)).allowed).toBe(true);
    const third = await claimAiGeneration(user, 2, throwingClient);
    expect(third).toEqual({ allowed: false, source: "memory-fallback" });
  });
  it("unexpected rpc payload falls back instead of breaking generation", async () => {
    const r = await claimAiGeneration("user-fallback-weird", 30, okClient("yes"));
    expect(r.source).toBe("memory-fallback");
    expect(r.allowed).toBe(true);
  });
});

describe("migration 0004 structure", () => {
  const sql = readFileSync(
    path.join(process.cwd(), "supabase/migrations/0004_ai_rate_limit.sql"),
    "utf8",
  );
  it("creates the events table with RLS and no client access", () => {
    expect(sql).toMatch(/create table if not exists public\.ai_generation_events/);
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/revoke all on public\.ai_generation_events from anon/);
    expect(sql).toMatch(/revoke all on public\.ai_generation_events from authenticated/);
    expect(sql).not.toMatch(/create policy/i);
  });
  it("claim function is atomic and service-role only", () => {
    expect(sql).toMatch(/pg_advisory_xact_lock/);
    expect(sql).toMatch(/interval '1 hour'/);
    expect(sql).toMatch(/grant execute on function public\.claim_ai_generation\(uuid, integer\) to service_role/);
    expect(sql).toMatch(/revoke all on function public\.claim_ai_generation\(uuid, integer\) from authenticated/);
  });
});
