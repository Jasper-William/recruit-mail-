import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  anomalyAlerts,
  campaignRecipientCounts,
  mailboxHealth,
  parseExportKind,
} from "@/lib/admin/operations";
import { buildCsv } from "@/lib/admin/analytics";

const read = (p: string) => readFileSync(p, "utf8");
const NOW = new Date("2026-12-14T02:00:00Z");

describe("admin operations (batch 3)", () => {
  it("aggregates recipient counts per campaign, ignoring unknown statuses", () => {
    const counts = campaignRecipientCounts([
      { campaign_id: "a", status: "ACCEPTED" },
      { campaign_id: "a", status: "FAILED" },
      { campaign_id: "a", status: "UNKNOWN" },
      { campaign_id: "a", status: "QUEUED" },
      { campaign_id: "a", status: "BOGUS" },
      { campaign_id: "b", status: "CANCELLED" },
    ]);
    expect(counts.get("a")).toEqual({
      PENDING: 0, QUEUED: 1, PROCESSING: 0, ACCEPTED: 1,
      FAILED: 1, UNKNOWN: 1, CANCELLED: 0,
    });
    expect(counts.get("b")?.CANCELLED).toBe(1);
    expect(campaignRecipientCounts([]).size).toBe(0);
  });

  it("mailbox health flags broken, expiring gmail, and unconnected active users", () => {
    const profiles = [
      { id: "1", email: "a@x.com", status: "ACTIVE" },
      { id: "2", email: "b@x.com", status: "ACTIVE" },
      { id: "3", email: "c@x.com", status: "ACTIVE" },
      { id: "4", email: "d@x.com", status: "INVITED" },
      { id: "5", email: "e@x.com", status: "ACTIVE" },
    ];
    const boxes = [
      { user_id: "1", provider: "GMAIL", email_address: "a@gmail.com", connection_status: "REAUTH_REQUIRED", created_at: "2026-12-13T02:00:00Z", last_verified_at: null },
      // 6 days old gmail: expiring warning
      { user_id: "2", provider: "GMAIL", email_address: "b@gmail.com", connection_status: "CONNECTED", created_at: "2026-12-08T02:00:00Z", last_verified_at: null },
      // old SMTP: no OAuth expiry, never flagged
      { user_id: "5", provider: "SMTP", email_address: "e@corp.com", connection_status: "CONNECTED", created_at: "2026-01-01T02:00:00Z", last_verified_at: null },
    ];
    const health = mailboxHealth(profiles, boxes, NOW);
    expect(health.map((h) => [h.userEmail, h.level])).toEqual([
      ["a@x.com", "expired"],
      ["b@x.com", "expiring"],
      ["c@x.com", "unconnected"],
    ]);
    expect(health[1].note).toContain("推断");
  });

  it("anomaly alerts only fire on real signals", () => {
    expect(anomalyAlerts({ failedToday: 0, failedYesterday: 0, unknownCount: 0, reauthCount: 0 })).toEqual([]);
    const alerts = anomalyAlerts({ failedToday: 10, failedYesterday: 2, unknownCount: 3, reauthCount: 1 });
    expect(alerts).toHaveLength(3);
    expect(alerts[0].text).toContain("UNKNOWN");
    expect(alerts[1].text).toContain("明显高于昨日");
    const mild = anomalyAlerts({ failedToday: 2, failedYesterday: 5, unknownCount: 0, reauthCount: 0 });
    expect(mild).toEqual([{ level: "info", text: "今日发送失败 2 次（昨日 5 次）" }]);
  });

  it("export kind whitelist and csv formula injection safety", () => {
    expect(parseExportKind("users")).toBe("users");
    expect(parseExportKind("history")).toBe("history");
    expect(parseExportKind("audit")).toBe("audit");
    expect(parseExportKind("credentials")).toBeNull();
    expect(parseExportKind(null)).toBeNull();
    const csv = buildCsv(["邮箱"], [["=HYPERLINK(\"x\")"], ["a@b.com"]]);
    expect(csv).toContain("'=HYPERLINK");
  });

  it("queue admin API preserves semantics and audits", () => {
    const route = read("app/api/admin/queue/[id]/route.ts");
    expect(route).toContain("requireAdmin");
    expect(route).toContain('.in("status", ["PENDING", "QUEUED"])');
    expect(route).toContain('.eq("status", "FAILED")');
    expect(route).not.toContain('.eq("status", "UNKNOWN")');
    expect(route).toContain("ADMIN_CAMPAIGN_CANCELLED");
    expect(route).toContain("ADMIN_CAMPAIGN_RETRIED");
  });

  it("export API is admin-only, audited, and never selects bodies or credentials", () => {
    const route = read("app/api/admin/export/route.ts");
    expect(route).toContain("requireAdmin");
    expect(route).toContain("ADMIN_DATA_EXPORTED");
    expect(route).not.toContain("encrypted_payload");
    expect(route).not.toContain("email_credentials");
    expect(route).not.toMatch(/select\("[^"]*\bbody\b/);
  });

  it("queue and exports pages are admin-guarded with nav entries", () => {
    expect(read("app/admin/queue/page.tsx")).toContain("requirePageAdmin");
    expect(read("app/admin/exports/page.tsx")).toContain("requirePageAdmin");
    const nav = read("app/admin/AdminNav.tsx");
    expect(nav).toContain("/admin/queue");
    expect(nav).toContain("/admin/exports");
    const overview = read("app/admin/page.tsx");
    expect(overview).toContain("邮箱健康巡检");
    expect(overview).toContain("异常提醒");
    expect(overview).toContain("没有独立登录记录表");
  });
});
