import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { retryDelayMs } from "@/lib/email/queue/backoff";

describe("queue retry backoff (P0-04)", () => {
  it("grows exponentially and is capped", () => {
    expect(retryDelayMs(1)).toBe(30_000);
    expect(retryDelayMs(2)).toBe(60_000);
    expect(retryDelayMs(3)).toBe(120_000);
    expect(retryDelayMs(20)).toBe(15 * 60_000);
  });

  it("rate limiting waits longer", () => {
    expect(retryDelayMs(1, "PROVIDER_RATE_LIMITED")).toBe(120_000);
    expect(retryDelayMs(2, "PROVIDER_RATE_LIMITED")).toBe(240_000);
  });
});

describe("queue/history structure (P0-04/P0-05)", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("migration adds lease, backoff and one-history-row-per-recipient", () => {
    const sql = read("supabase/migrations/0002_queue_lease_history.sql");
    expect(sql).toContain("lease_expires_at");
    expect(sql).toContain("next_attempt_at");
    expect(sql).toContain("WORKER_LEASE_EXPIRED");
    expect(sql).toContain("email_messages_recipient_unique");
    expect(sql).toContain("for update skip locked");
  });

  it("worker records history for terminal outcomes and never imports DeepSeek", () => {
    const process = read("lib/email/queue/process.ts");
    expect(process).toContain("recordRecipientHistory");
    expect(process).toContain('onConflict: "recipient_id"');
    expect(process.toLowerCase()).not.toContain("deepseek");
  });

  it("retry-failed only requeues FAILED rows", () => {
    const route = read("app/api/campaigns/[id]/retry-failed/route.ts");
    expect(route).toContain('.eq("status", "FAILED")');
    expect(route).not.toContain('"UNKNOWN")');
  });
});
