import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  auditActionLabel,
  buildCsv,
  csvCell,
  dailyTrend,
  dayBounds,
  failureDistribution,
  parseHistoryFilters,
  shanghaiDayKey,
} from "@/lib/admin/analytics";

describe("admin analytics", () => {
  it("buckets trend by Shanghai day and zero-fills", () => {
    const now = new Date("2026-12-14T04:00:00Z"); // 12:00 Shanghai
    expect(shanghaiDayKey("2026-12-13T17:00:00Z")).toBe("2026-12-14");
    const trend = dailyTrend(
      ["2026-12-14T01:00:00Z", "2026-12-13T17:00:00Z", "2026-12-08T02:00:00Z"],
      ["2026-12-14T02:00:00Z"],
      7,
      now,
    );
    expect(trend).toHaveLength(7);
    expect(trend[6]).toMatchObject({ day: "2026-12-14", sent: 2, ai: 1 });
    expect(trend[0].sent).toBe(1);
    expect(trend[1].sent).toBe(0);
  });

  it("computes failure distribution with percents", () => {
    const { total, slices } = failureDistribution(["A", "A", "B", null]);
    expect(total).toBe(4);
    expect(slices[0]).toEqual({ code: "A", count: 2, percent: 50 });
    expect(slices.map((s) => s.code)).toContain("UNKNOWN_CODE");
    expect(failureDistribution([])).toEqual({ total: 0, slices: [] });
  });

  it("escapes CSV and neutralises formula injection", () => {
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    const csv = buildCsv(["主题"], [["你好,世界"]]);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain('"你好,世界"');
  });

  it("whitelist-parses history filters", () => {
    const f = parseHistoryFilters({
      userId: "not-a-uuid",
      status: "DROP TABLE",
      search: "a%b_c",
      dateFrom: "2026-12-01",
      dateTo: "bad",
      page: "-3",
    });
    expect(f).toEqual({
      userId: "",
      status: "",
      search: "abc",
      dateFrom: "2026-12-01",
      dateTo: "",
      page: 1,
    });
    const ok = parseHistoryFilters({
      userId: "11111111-1111-4111-8111-111111111111",
      status: "FAILED",
      page: "2",
    });
    expect(ok.status).toBe("FAILED");
    expect(ok.page).toBe(2);
  });

  it("converts Shanghai date filters to UTC bounds", () => {
    const b = dayBounds("2026-12-14", "2026-12-14");
    expect(b.from).toBe("2026-12-13T16:00:00.000Z");
    expect(b.to).toBe("2026-12-14T16:00:00.000Z");
  });

  it("labels audit actions in Chinese with fallback", () => {
    expect(auditActionLabel("USER_INVITED")).toBe("邀请用户");
    expect(auditActionLabel("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });

  it("admin batch-1 pages are admin-guarded and never select bodies/credentials", () => {
    const files = [
      "app/admin/history/page.tsx",
      "app/admin/audit/page.tsx",
      "app/admin/users/[id]/page.tsx",
      "app/api/admin/history/export/route.ts",
    ];
    for (const file of files) {
      const src = readFileSync(file, "utf8");
      expect(src).toMatch(/requirePageAdmin|requireAdmin/);
      expect(src).not.toMatch(/email_credentials|body_snapshot|refresh_token/);
    }
  });
});
