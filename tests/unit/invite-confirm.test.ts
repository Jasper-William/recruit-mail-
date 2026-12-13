import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("invite confirm page (scanner-proof resend link)", () => {
  it("resend route prefers hashed_token confirm link, falls back to action_link", () => {
    const route = read("app/api/admin/users/resend-invite/route.ts");
    expect(route).toContain("const hashedToken = linkData?.properties?.hashed_token");
    expect(route).toContain(
      "`${env.appUrl()}/auth/confirm?token_hash=${encodeURIComponent(hashedToken)}&type=magiclink`",
    );
    expect(route).toContain(": actionLink;");
    expect(route).not.toContain("console.");
  });

  it("confirm page server-renders without verifying the token", () => {
    const page = read("app/auth/confirm/page.tsx");
    expect(page).not.toContain("verifyOtp");
    expect(page).not.toContain("console.");
    expect(page).toContain('"magiclink", "invite", "recovery", "email"');
    expect(page).toContain("ConfirmClient");
  });

  it("verification happens only on button click, then set-password", () => {
    const client = read("app/auth/confirm/ConfirmClient.tsx");
    expect(client).toContain("onClick={onConfirm}");
    expect(client).toContain("supabase.auth.verifyOtp({ token_hash: tokenHash, type })");
    expect(client).toContain('router.push("/auth/set-password")');
    expect(client).not.toContain("useEffect");
    expect(client).not.toContain("console.");
  });

  it("formal copy, loading state and invalid/expired failure state", () => {
    const client = read("app/auth/confirm/ConfirmClient.tsx");
    expect(client).toContain("欢迎加入 Link-HR 工作台 V1.1！");
    expect(client).toContain("开始使用");
    expect(client).toContain("正在验证…");
    expect(client).toContain("邀请链接无效或已过期");
    expect(client).toContain("请联系邀请你的管理员");
    expect(client).toContain("glass");
    const loading = read("app/auth/confirm/loading.tsx");
    expect(loading).toContain("欢迎加入 Link-HR 工作台 V1.1！");
    expect(loading).toContain("animate-pulse");
  });
});
