import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const client = readFileSync("app/admin/users/AdminUsersClient.tsx", "utf8");
const accountsApi = readFileSync("app/api/admin/accounts/route.ts", "utf8");
const usersApi = readFileSync("app/api/admin/users/route.ts", "utf8");

describe("admin username account creation UI", () => {
  it("posts username/displayName/role to the V2 accounts API", () => {
    expect(client).toContain('apiFetch<CreatedAccount>("/api/admin/accounts"');
    expect(client).toContain("创建用户名账号");
    expect(client).toContain('aria-label="用户名"');
    expect(client).toContain('aria-label="显示名"');
    expect(client).toContain('aria-label="账号角色"');
    expect(client).toContain('<option value="ADMIN">管理员</option>');
  });

  it("shows the initial password once with copy and a save warning", () => {
    expect(client).toContain("初始密码只显示这一次，关闭后不再显示");
    expect(client).toContain("navigator.clipboard.writeText(created.initialPassword)");
    expect(client).toContain("复制初始密码");
    expect(client).toContain("关闭后初始密码将不再显示，确定已经保存了吗？");
    // Closing clears the only copy held in state.
    expect(client).toContain("setCreated(null)");
    // Password is never persisted client-side.
    expect(client).not.toContain("localStorage");
    expect(client).not.toContain("sessionStorage");
  });

  it("keeps email invite as the labelled legacy path", () => {
    expect(client).toContain("邮箱邀请（旧方式）");
    expect(client).toContain("创建并邀请");
    expect(client.indexOf("创建用户名账号")).toBeLessThan(client.indexOf("邮箱邀请（旧方式）"));
  });

  it("server still returns the password once and never audits it", () => {
    expect(accountsApi).toContain("initialPassword");
    expect(accountsApi).toContain('writeAudit(adminUser.id, "V2_ACCOUNT_CREATED"');
    const auditLine = accountsApi.split("\n").find((l) => l.includes("V2_ACCOUNT_CREATED")) ?? "";
    expect(auditLine).not.toContain("initialPassword");
    expect(accountsApi).toContain("requireAdmin()");
  });

  it("user list exposes username with a pre-0007 fallback", () => {
    expect(usersApi).toContain("id,email,username,role,status,display_name,created_at");
    expect(usersApi).toContain("id,email,role,status,display_name,created_at");
    expect(client).toContain("u.username || u.email");
  });
});
