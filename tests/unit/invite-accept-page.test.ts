import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(p, "utf8");

describe("formal invite accept page", () => {
  const page = read("app/auth/set-password/page.tsx");
  const form = read("app/auth/set-password/SetPasswordForm.tsx");

  it("only INVITED stays; email comes from server profile", () => {
    expect(page).toContain("getSessionProfile");
    expect(page).toContain("profile.email");
    expect(page).toContain('redirect("/")');
    expect(page).toContain('redirect("/login?disabled=1")');
    expect(page).toContain('redirect("/auth/invite-invalid")');
    expect(page).not.toContain("searchParams");
  });

  it("shows brand, invited email, product intro and three steps", () => {
    expect(form).toContain("你被邀请加入 Recruit Mail");
    expect(form).toContain("被邀请邮箱");
    expect(form).toContain("批量发送");
    expect(form).toContain("AI 生成个性化草稿");
    expect(form).toContain("设置密码");
    expect(form).toContain("连接发件邮箱");
    expect(form).toContain("开始使用");
    expect(form).toContain("/api/logo-mark");
    expect(form).toContain("欢迎加入 Link-HR 工作台 V1.1！");
  });

  it("keeps password rules, server activation and success state", () => {
    expect(form).toContain("密码至少需要 10 个字符");
    expect(form).toContain("/api/auth/activate");
    expect(form).toContain("激活成功");
    expect(form).toContain("接受邀请并激活账号");
  });
});

describe("invite-invalid handling", () => {
  const callback = read("app/auth/callback/route.ts");
  const invalid = read("app/auth/invite-invalid/page.tsx");

  it("callback routes bad links to the formal invalid page", () => {
    expect(callback.match(/\/auth\/invite-invalid/g)?.length).toBe(3);
    expect(callback).toContain('"/auth/set-password"');
    expect(callback).toContain('"/login?disabled=1"');
    expect(callback).not.toContain("console.");
  });

  it("invalid page explains resend and links to login without leaking", () => {
    expect(invalid).toContain("邀请链接无效或已过期");
    expect(invalid).toContain("重新发送邀请");
    expect(invalid).toContain('href="/login"');
    expect(invalid).toContain("不开放公开注册");
  });
});

describe("invite email template docs", () => {
  it("documents Chinese template and custom SMTP as not verified", () => {
    const tpl = read("docs/EMAIL_TEMPLATES.md");
    expect(tpl).toContain("{{ .ConfirmationURL }}");
    expect(tpl).toContain("欢迎加入 Link-HR 工作台 V1.1");
    expect(tpl).toContain("祝您工作顺利");
    expect(tpl).toContain("Josiah · Calloway");
    expect(tpl).toContain("未来，已送达。");
    expect(tpl).toContain("批量触达。AI 起草。您来发送。");
    expect(tpl).toContain(">开始使用</a>");
    expect(tpl).not.toContain("<script");
    expect(tpl).not.toContain("<link");
    expect(tpl).toContain("api/logo");
    expect(tpl).toContain("NOT VERIFIED");
    const dep = read("docs/DEPLOYMENT.md");
    expect(dep).toContain("Custom SMTP for auth email");
    expect(dep).toContain("sender name `Recruit Mail`");
  });
});
