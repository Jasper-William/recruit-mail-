import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path: string) => readFileSync(path, "utf8");

describe("bulk queue recovery (stuck PROCESSING campaign)", () => {
  it("start drains synchronously with a budget instead of after()", () => {
    const route = read("app/api/campaigns/[id]/start/route.ts");
    expect(route).toContain("drainQueueSafely(25_000, 20)");
    expect(route).not.toContain("after(");
  });

  it("repeat start and campaign GET self-heal in-flight campaigns", () => {
    const start = read("app/api/campaigns/[id]/start/route.ts");
    const get = read("app/api/campaigns/[id]/route.ts");
    expect(start).toContain('["QUEUED", "PROCESSING"].includes(campaign.status)');
    expect(get).toContain("drainQueueSafely(15_000, 20)");
    expect(get).toContain("refreshCampaign(id)");
  });

  it("drain failures log only an error code, never recipient data", () => {
    const process = read("lib/email/queue/process.ts");
    expect(process).toContain('console.error("queue_drain_failed", code)');
    expect(process).not.toMatch(/queue_drain_failed.*recipient/);
  });

  it("bulk page restores the last campaign after refresh", () => {
    const client = read("app/bulk-send/BulkSendClient.tsx");
    expect(client).toContain('localStorage.getItem("recruit-mail:last-campaign")');
    expect(client).toContain('localStorage.setItem("recruit-mail:last-campaign", created.campaignId)');
    expect(client).toContain("apiFetch<CampaignStatus>(`/api/campaigns/${lastId}`)");
  });
});
