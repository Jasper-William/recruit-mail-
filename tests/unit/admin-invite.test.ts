import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("admin invite flow", () => {
  it("invite uses NEXT_PUBLIC_APP_URL + /auth/callback and creates INVITED profile", () => {
    const route = read("app/api/admin/users/route.ts");
    expect(route).toContain("inviteUserByEmail");
    expect(route).toContain("`${env.appUrl()}/auth/callback`");
    expect(route).toContain('status: "INVITED"');
    expect(route).toContain("requireAdmin()");
    expect(route).toContain('"USER_CREATED"');
  });

  it("resend invite is admin-only, INVITED-only, audited and rate-limited", () => {
    const route = read("app/api/admin/users/resend-invite/route.ts");
    expect(route).toContain("requireAdmin()");
    expect(route).toContain('target.status !== "INVITED"');
    expect(route).toContain("inviteUserByEmail(target.email");
    expect(route).toContain("`${env.appUrl()}/auth/callback`");
    expect(route).toContain('"USER_INVITE_RESENT"');
    expect(route).toContain("checkRateLimit");
  });


  it("resend falls back to generateLink + admin mailbox on email_exists, link never logged", () => {
    const route = read("app/api/admin/users/resend-invite/route.ts");
    expect(route).toContain('inviteError.code !== "email_exists"');
    expect(route).toContain("generateLink({");
    expect(route).toContain('type: "magiclink"');
    expect(route).toContain("providerForAccount(account)");
    expect(route).toContain('.eq("connection_status", "CONNECTED")');
    expect(route).toContain("buildInviteEmail(inviteLink, env.appUrl())");
    expect(route).toContain("linkData?.properties?.hashed_token");
    expect(route).toContain("/auth/confirm?token_hash=");
    expect(route).toContain("&type=magiclink");
    expect(route).toContain("html: invite.html");
    expect(route).toContain("NO_SENDER_MAILBOX");
    expect(route).toContain("请先在「连接邮箱」中连接一个可用发件邮箱");
    expect(route).toContain("INVITE_LINK_FAILED");
    expect(route).toContain("INVITE_SEND_FAILED");
    expect(route).toContain('method: "admin_mailbox_generate_link"');
    expect(route).not.toContain("console.");
    // action link only in email body, not in audit/response
    const auditLines = route.split("\n").filter((l) => l.includes("writeAudit") || l.includes("return ok"));
    expect(auditLines.join("\n")).not.toContain("actionLink");
    expect(auditLines.join("\n")).not.toContain("inviteLink");
    expect(auditLines.join("\n")).not.toContain("hashedToken");
  });

  it("admin UI shows INVITED state with resend, disable and restore actions", () => {
    const ui = read("app/admin/users/AdminUsersClient.tsx");
    expect(ui).toContain("已邀请（待激活）");
    expect(ui).toContain("重发邀请");
    expect(ui).toContain("/api/admin/users/resend-invite");
    expect(ui).toContain("停用");
    expect(ui).toContain("恢复");
    expect(ui).toContain("创建并邀请");
  });

  it("invitee activation path: callback -> set password -> activate", () => {
    expect(read("app/auth/callback/route.ts")).toContain("/auth/set-password");
    expect(read("app/auth/set-password/SetPasswordForm.tsx")).toContain("/api/auth/activate");
    const activate = read("app/api/auth/activate/route.ts");
    expect(activate).toContain('.eq("status", "INVITED")');
    expect(activate).toContain("USER_ACTIVATED");
  });
});
