import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  checkDailyBulkLimit,
  mergeSettings,
  sanitizeSettingValue,
  shanghaiDayStartIso,
} from "@/lib/admin/settings";

const read = (p: string) => readFileSync(p, "utf8");

describe("admin settings (batch 2)", () => {
  it("merges DB rows over env defaults and ignores invalid values", () => {
    const defaults = { bulkDailyLimitPerUser: 500, aiHourlyLimitPerUser: 30 };
    expect(mergeSettings([], defaults)).toEqual(defaults);
    expect(mergeSettings(null, defaults)).toEqual(defaults);
    expect(
      mergeSettings(
        [
          { key: "bulk_daily_limit_per_user", value: 200 },
          { key: "ai_hourly_limit_per_user", value: "50" },
          { key: "unknown", value: 1 },
        ],
        defaults,
      ),
    ).toEqual({ bulkDailyLimitPerUser: 200, aiHourlyLimitPerUser: 50 });
    expect(
      mergeSettings(
        [
          { key: "bulk_daily_limit_per_user", value: -5 },
          { key: "ai_hourly_limit_per_user", value: 1.5 },
        ],
        defaults,
      ),
    ).toEqual(defaults);
  });

  it("sanitizes setting values within bounds", () => {
    expect(sanitizeSettingValue("bulkDailyLimitPerUser", 100)).toBe(100);
    expect(sanitizeSettingValue("bulkDailyLimitPerUser", 0)).toBeNull();
    expect(sanitizeSettingValue("aiHourlyLimitPerUser", 999999)).toBeNull();
    expect(sanitizeSettingValue("aiHourlyLimitPerUser", "abc")).toBeNull();
  });

  it("daily bulk limit decision", () => {
    expect(checkDailyBulkLimit(0, 500, 500)).toEqual({ allowed: true, remaining: 500 });
    expect(checkDailyBulkLimit(450, 51, 500)).toEqual({ allowed: false, remaining: 50 });
    expect(checkDailyBulkLimit(600, 1, 500)).toEqual({ allowed: false, remaining: 0 });
  });

  it("shanghai day start", () => {
    // 2026-12-14 10:00 CST = 02:00 UTC; day start = 2026-12-13T16:00:00Z
    expect(shanghaiDayStartIso(new Date("2026-12-14T02:00:00Z"))).toBe(
      "2026-12-13T16:00:00.000Z",
    );
  });

  it("settings read falls back when migration 0006 not applied", () => {
    const lib = read("lib/admin/settings.ts");
    expect(lib).toContain('source: "env"');
    expect(lib).toContain("tableReady: false");
    const migration = read("supabase/migrations/0006_admin_settings_announcements.sql");
    expect(migration).toContain("app_settings");
    expect(migration).toContain("announcements");
    expect(migration).toContain("enable row level security");
    expect(migration).toContain("revoke all on public.app_settings from anon, authenticated");
    expect(migration).toContain("grant all on public.announcements to service_role");
  });

  it("limits enforced in bulk create and AI generate", () => {
    expect(read("app/api/campaigns/route.ts")).toContain("DAILY_BULK_LIMIT");
    expect(read("app/api/campaigns/route.ts")).toContain("getAppSettings");
    expect(read("app/api/ai/generate-email/route.ts")).toContain("aiHourlyLimitPerUser");
  });

  it("admin batch-2 APIs are admin-only and audited", () => {
    for (const p of [
      "app/api/admin/settings/route.ts",
      "app/api/admin/suppression/route.ts",
      "app/api/admin/announcements/route.ts",
      "app/api/admin/users/bulk-invite/route.ts",
    ]) {
      expect(read(p), p).toContain("requireAdmin");
      expect(read(p), p).toContain("writeAudit");
    }
    expect(read("app/api/admin/users/bulk-invite/route.ts")).toContain("checkRateLimit");
  });

  it("outlook click shows developing notice without navigation or raw error", () => {
    const client = read("app/email-accounts/EmailAccountsClient.tsx");
    expect(client).toContain("功能正在开发中...");
    expect(client).not.toContain('startOAuth("microsoft")');
    const start = read("app/api/email-accounts/oauth/microsoft/route.ts");
    expect(start).toContain("outlook_developing");
    expect(start).not.toContain("configMissing");
  });
});
