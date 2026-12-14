import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  mailboxRows,
  queueCounts,
  startOfTodayShanghai,
  summarizeUsers,
  type DashboardMailbox,
  type DashboardProfile,
} from "@/lib/admin/dashboard";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

const profile = (over: Partial<DashboardProfile>): DashboardProfile => ({
  id: "u1",
  email: "a@example.com",
  role: "USER",
  status: "ACTIVE",
  created_at: "2026-12-14T00:00:00.000Z",
  ...over,
});

describe("admin dashboard statistics", () => {
  it("summarizes user statuses from real profile rows", () => {
    const overview = summarizeUsers([
      profile({ id: "1", status: "ACTIVE" }),
      profile({ id: "2", status: "INVITED" }),
      profile({ id: "3", status: "INVITED" }),
      profile({ id: "4", status: "DISABLED" }),
    ]);
    expect(overview).toEqual({ total: 4, invited: 2, disabled: 1, active: 1 });
    expect(summarizeUsers([])).toEqual({ total: 0, invited: 0, disabled: 0, active: 0 });
  });

  it("joins mailbox accounts per user with default sender first", () => {
    const accounts: DashboardMailbox[] = [
      {
        user_id: "1", provider: "SMTP", email_address: "smtp@example.com",
        connection_status: "DISCONNECTED", is_default: false, last_verified_at: null,
      },
      {
        user_id: "1", provider: "GMAIL", email_address: "gmail@example.com",
        connection_status: "CONNECTED", is_default: true, last_verified_at: null,
      },
    ];
    const rows = mailboxRows(
      [profile({ id: "1" }), profile({ id: "2", email: "b@example.com" })],
      accounts,
    );
    expect(rows[0].connected).toBe(true);
    expect(rows[0].defaultAccount?.email_address).toBe("gmail@example.com");
    expect(rows[0].accounts[0].email_address).toBe("gmail@example.com");
    expect(rows[1].accounts).toEqual([]);
    expect(rows[1].connected).toBe(false);
    expect(rows[1].defaultAccount).toBeNull();
  });

  it("normalises queue counts and treats null as zero", () => {
    expect(queueCounts({ QUEUED: 3, UNKNOWN: null })).toEqual({
      QUEUED: 3, PROCESSING: 0, UNKNOWN: 0, FAILED: 0,
    });
  });

  it("computes start of today in Asia/Shanghai", () => {
    // 2026-12-14 01:00 Shanghai = 2026-12-13 17:00 UTC; today starts 16:00 UTC.
    expect(startOfTodayShanghai(new Date("2026-12-13T17:00:00.000Z")))
      .toBe("2026-12-13T16:00:00.000Z");
    // 2026-12-14 23:59 Shanghai still belongs to the same local day.
    expect(startOfTodayShanghai(new Date("2026-12-14T15:59:00.000Z")))
      .toBe("2026-12-13T16:00:00.000Z");
  });
});

describe("admin dashboard page structure", () => {
  it("is admin-only and queries real tables in parallel", () => {
    const page = read("app/admin/page.tsx");
    expect(page).toContain("requirePageAdmin()");
    expect(page).toContain("Promise.all");
    for (const table of ["profiles", "email_accounts", "email_messages", "email_recipients", "ai_generation_events"]) {
      expect(page).toContain(`.from("${table}")`);
    }
    expect(page).toContain('count: "exact"');
    // ACCEPTED is provider-accepted, never presented as delivered.
    expect(page).toContain("不代表已送达");
    expect(page).toContain("不会自动重发");
    for (const section of ["概览", "邮箱连接状态", "邀请状态", "队列状态", "AI 用量", "系统状态"]) {
      expect(page).toContain(section);
    }
    expect(page).toContain('href="/admin/users"');
    expect(page).toContain('href="/history"');
  });

  it("invite actions reuse resend logic and offer copy-link fallback", () => {
    const actions = read("app/admin/InviteActions.tsx");
    expect(actions).toContain("/api/admin/users/resend-invite");
    expect(actions).toContain("/api/admin/users/invite-link");
    expect(actions).toContain("复制邀请链接");
    expect(actions).toContain("navigator.clipboard.writeText");
  });
});

describe("copy invite link API", () => {
  it("is admin-only, INVITED-only, rate-limited and audited without logging the link", () => {
    const route = read("app/api/admin/users/invite-link/route.ts");
    expect(route).toContain("requireAdmin()");
    expect(route).toContain('target.status !== "INVITED"');
    expect(route).toContain("checkRateLimit");
    expect(route).toContain("generateLink({");
    expect(route).toContain('type: "magiclink"');
    expect(route).toContain("/auth/confirm?token_hash=");
    expect(route).toContain('"USER_INVITE_LINK_GENERATED"');
    expect(route).toContain('method: "admin_copy_link"');
    expect(route).not.toContain("console.");
    const auditLines = route.split("\n").filter((l) => l.includes("writeAudit"));
    expect(auditLines.join("\n")).not.toContain("inviteLink");
    expect(auditLines.join("\n")).not.toContain("hashedToken");
  });
});
