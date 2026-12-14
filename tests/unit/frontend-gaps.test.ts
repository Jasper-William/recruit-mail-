import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { changePasswordRedirectFor } from "@/lib/auth/status";
import { aiSendHrefForCandidate } from "@/lib/v2/candidates";

const read = (f: string) => readFileSync(path.join(process.cwd(), f), "utf8");

describe("candidate detail -> AI draft prefill", () => {
  it("carries recipient email and name as searchParams", () => {
    const href = aiSendHrefForCandidate({ email: "zhang san+test@example.com", name: "张三" });
    const url = new URL(href, "http://localhost");
    expect(url.pathname).toBe("/ai-send");
    expect(url.searchParams.get("candidateEmail")).toBe("zhang san+test@example.com");
    expect(url.searchParams.get("candidateName")).toBe("张三");
  });
  it("omits empty values", () => {
    expect(aiSendHrefForCandidate({ email: "a@example.com", name: "  " }))
      .toBe("/ai-send?candidateEmail=a%40example.com");
    expect(aiSendHrefForCandidate({ email: null, name: null })).toBe("/ai-send");
  });
  it("detail page passes name and AI page reads searchParams into the form", () => {
    expect(read("app/candidates/[id]/CandidateDetailClient.tsx"))
      .toContain("aiSendHrefForCandidate({ email, name })");
    expect(read("app/candidates/[id]/page.tsx")).toContain("name={c.full_name}");
    const aiPage = read("app/ai-send/page.tsx");
    expect(aiPage).toContain("candidateEmail");
    expect(aiPage).toContain("candidateName");
    const aiClient = read("app/ai-send/AiSendClient.tsx");
    expect(aiClient).toContain("useState(initialCandidateEmail)");
    expect(aiClient).toContain("useState(initialCandidateName)");
  });
});

describe("change-password guard", () => {
  it("only ACTIVE must_change_password accounts may stay", () => {
    expect(changePasswordRedirectFor(null)).toBe("/login");
    expect(changePasswordRedirectFor({ status: "DISABLED", must_change_password: true }))
      .toBe("/login?disabled=1");
    expect(changePasswordRedirectFor({ status: "INVITED", must_change_password: false }))
      .toBe("/auth/set-password");
    expect(changePasswordRedirectFor({ status: "ACTIVE", must_change_password: false }))
      .toBe("/settings#change-password");
    expect(changePasswordRedirectFor({ status: "ACTIVE", must_change_password: true })).toBeNull();
  });
  it("page uses the guard and API rejects non-must-change with 403", () => {
    expect(read("app/auth/change-password/page.tsx")).toContain("changePasswordRedirectFor(profile)");
    const api = read("app/api/auth/change-password/route.ts");
    expect(api).toContain("if (!user.must_change_password)");
    expect(api).toContain('ApiError(403, "PASSWORD_CHANGE_NOT_REQUIRED"');
    expect(read("app/settings/SettingsClient.tsx")).toContain('id="change-password"');
  });
});

describe("login disabled notice", () => {
  it("?disabled=1 reaches the form and renders the notice", () => {
    expect(read("app/login/page.tsx")).toContain('disabled === "1"');
    const form = read("app/login/LoginForm.tsx");
    expect(form).toContain("disabledNotice");
    expect(form).toContain("账号已被停用，请联系管理员处理后再登录。");
  });
});

describe("candidate fields", () => {
  it("add form collects phone/location/summary", () => {
    const client = read("app/candidates/CandidatesClient.tsx");
    for (const field of ["phone", "location", "summary"]) {
      expect(client).toContain(`form.${field}`);
    }
    expect(client).toContain('aria-label="候选人电话"');
    expect(client).toContain('aria-label="候选人城市"');
    expect(client).toContain('aria-label="候选人简介"');
  });
  it("detail edits summary/title/company via PATCH", () => {
    const detail = read("app/candidates/[id]/CandidateDetailClient.tsx");
    expect(detail).toContain("currentTitle: title.trim() || null");
    expect(detail).toContain("currentCompany: company.trim() || null");
    expect(detail).toContain("summary: summaryText.trim() || null");
    expect(detail).toContain("保存候选人信息");
  });
});

describe("history date filter", () => {
  it("date inputs feed dateFrom/dateTo params", () => {
    const history = read("app/history/HistoryClient.tsx");
    expect(history).toContain('type="date"');
    expect(history).toContain('params.set("dateFrom"');
    expect(history).toContain('params.set("dateTo"');
    expect(history).toContain("清除日期");
    expect(history).toContain("开始日期不能晚于结束日期");
  });
});

describe("AI mailbox load failure", () => {
  it("shows the load error instead of claiming no mailbox", () => {
    const ai = read("app/ai-send/AiSendClient.tsx");
    expect(ai).not.toContain(".catch(() => {})");
    expect(ai).toContain("setAccountsError");
    expect(ai).toContain("发件邮箱加载失败");
    expect(ai).toContain("这不代表邮箱未连接");
    // Error branch is checked before the empty-accounts branch.
    expect(ai.indexOf("accountsError ?")).toBeLessThan(ai.indexOf("暂无可用邮箱"));
  });
});

describe("settings mailbox link and reconnect", () => {
  it("settings links to mailbox management", () => {
    const settings = read("app/settings/SettingsClient.tsx");
    expect(settings).toContain('<Link href="/email-accounts"');
    expect(settings).toContain("去管理");
  });
  it("expired mailbox rows offer reconnect via Gmail; Outlook stays developing", () => {
    const accounts = read("app/email-accounts/EmailAccountsClient.tsx");
    expect(accounts).toContain("重新连接");
    expect(accounts).toContain('a.connection_status !== "CONNECTED"');
    expect(accounts).toContain('startOAuth("google")');
    expect(accounts).toContain("功能正在开发中...");
    expect(accounts).toContain("连接 Outlook");
  });
});
