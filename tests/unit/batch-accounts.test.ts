import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  PRESET_CONSULTANTS,
  capitalizeName,
  deriveBatchAccount,
  prepareBatchAccounts,
} from "@/lib/v2/batch-accounts";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");

describe("batch consultant account creation", () => {
  it("preset roster is the 13 consultants incl. Tracy", () => {
    expect([...PRESET_CONSULTANTS]).toEqual([
      "Amy", "Jack", "Susan", "Ella", "Lily", "Walter", "Roya",
      "Jane", "Ivy", "Robin", "Ethan", "May", "Tracy",
    ]);
  });

  it("derives lowercase username and Name+LinkHR password", () => {
    expect(deriveBatchAccount({ name: "Amy", role: "USER" })).toEqual({
      displayName: "Amy", username: "amy", initialPassword: "AmyLinkHR", role: "USER",
    });
    expect(deriveBatchAccount({ name: "  tRACY ", role: "ADMIN" })).toEqual({
      displayName: "Tracy", username: "tracy", initialPassword: "TracyLinkHR", role: "ADMIN",
    });
    expect(capitalizeName("ELLA")).toBe("Ella");
  });

  it("rejects invalid names and skips in-batch duplicates without aborting", () => {
    const { accounts, rejected } = prepareBatchAccounts([
      { name: "Amy", role: "USER" },
      { name: "amy", role: "USER" },
      { name: "阿梅", role: "USER" },
      { name: "Al", role: "USER" },
      { name: "Jack9", role: "USER" },
      { name: "Jack", role: "ADMIN" },
    ]);
    expect(accounts.map((a) => a.username)).toEqual(["amy", "jack"]);
    expect(accounts[1].role).toBe("ADMIN");
    expect(rejected).toHaveLength(4);
    expect(rejected[0].reason).toContain("重复");
  });

  it("batch API: admin guard, rate limit, skip existing, no password in audit, no forced change", () => {
    const src = read("app/api/admin/accounts/batch/route.ts");
    expect(src).toContain("requireAdmin()");
    expect(src).toContain("checkRateLimit(`batch-accounts:");
    expect(src).toContain("账号已存在，已跳过");
    expect(src).toContain("mustChangePassword: false");
    expect(src).toContain("prepareBatchAccounts");
    // Password derived server-side only; audit lines never carry it.
    for (const line of src.split("\n").filter((l) => l.includes("writeAudit")))
      expect(line).not.toContain("initialPassword");
    expect(src).not.toContain("console.log");
    // Helper defaults to forced change for single creation, batch opts out.
    const helper = read("lib/v2/create-account.ts");
    expect(helper).toContain("must_change_password: params.mustChangePassword ?? true");
  });

  it("admin UI has preset batch section with predictable-password suggestion, no forced-change claim", () => {
    const client = read("app/admin/users/AdminUsersClient.tsx");
    expect(client).toContain("批量创建顾问账号");
    expect(client).toContain("一键批量创建");
    expect(client).toContain('"/api/admin/accounts/batch"');
    expect(client).toContain("AmyLinkHR");
    expect(client).toContain("建议对方登录后在个人设置里改成自己的密码");
    for (const name of PRESET_CONSULTANTS) expect(client).toContain(`"${name}"`);
    const batchSection = client.slice(client.indexOf("批量创建顾问账号"), client.indexOf("邮箱邀请（旧方式）"));
    expect(batchSection).not.toContain("强制改密");
  });
});
