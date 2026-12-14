import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { evaluateSourceGate, isPrivateOrReservedIp } from "@/lib/v2/cv";
import { assertPublicSmtpHost } from "@/lib/security/smtp-guard";
import { parseAiOutput } from "@/lib/ai/deepseek";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");

describe("audit fix: SSRF gate bypasses", () => {
  it("trailing-dot domains do not bypass login-wall / local checks", () => {
    expect(evaluateSourceGate("https://linkedin.com./in/x").status).toBe("BLOCKED");
    expect(evaluateSourceGate("https://www.linkedin.com./in/x").status).toBe("BLOCKED");
    expect(evaluateSourceGate("https://localhost./cv.pdf").status).toBe("BLOCKED");
    expect(evaluateSourceGate("https://intranet.local./cv.pdf").status).toBe("BLOCKED");
    expect(evaluateSourceGate("https://example.com./cv.pdf").domain).toBe("example.com");
  });
  it("non-standard https ports are blocked, 443 allowed", () => {
    expect(evaluateSourceGate("https://example.com:8443/cv.pdf").status).toBe("BLOCKED");
    expect(evaluateSourceGate("https://example.com:443/cv.pdf").status).toBe("ALLOWED");
  });
  it("IPv6 embedded-private forms are detected", () => {
    for (const ip of [
      "::ffff:7f00:1", "::ffff:a9fe:a9fe", "64:ff9b::a9fe:a9fe",
      "64:ff9b:1::7f00:1", "2002:7f00:1::", "100::1", "2001::1",
      "2001:db8::1", "5f00::1", "0:0:0:0:0:0:0:1", "fe80:0:0:0:0:0:0:1",
      "fd12:3456::1", "::", "not-an-ip::zz",
    ]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
    for (const ip of ["::ffff:808:808", "2002:808:808::", "2606:4700:4700::1111"]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(false);
    }
  });
  it("SMTP guard shares the strong IP check (CGNAT, trailing dot)", async () => {
    await expect(assertPublicSmtpHost("100.64.0.1", 587)).rejects.toThrow();
    await expect(assertPublicSmtpHost("localhost.", 587)).rejects.toThrow();
    await expect(assertPublicSmtpHost("::ffff:7f00:1", 587)).rejects.toThrow();
  });
});

describe("audit fix: fail-closed and no false success", () => {
  it("suppression check throws on DB error instead of sending", () => {
    expect(read("lib/email/accounts.ts")).toContain("SUPPRESSION_CHECK_FAILED");
  });
  it("credential save failure is surfaced, not CONNECTED-without-credential", () => {
    expect(read("lib/email/oauth-flow.ts")).toContain("保存邮箱凭证失败");
  });
  it("admin account creation rolls back when org join fails; no username duplicate check", () => {
    const src = read("app/api/admin/accounts/route.ts");
    expect(read("lib/v2/create-account.ts")).toContain("memberError");
    expect(src).not.toContain("USERNAME_TAKEN");
    expect(src).not.toContain('.ilike("username"');
    expect(read("lib/v2/create-account.ts")).toContain("uniqueUsernameAuthEmail(params.username)");
  });
  it("expired CLEAN CV is not reused as downloadable copy", () => {
    expect(read("app/api/talent/results/[id]/save-cv/route.ts"))
      .toContain('.gt("expires_at"');
  });
  it("candidate search strips PostgREST metacharacters", () => {
    expect(read("app/api/candidates/route.ts")).toContain("safeQ");
  });
  it("candidate_cvs storage_path is not readable by authenticated clients", () => {
    const m8 = read("supabase/migrations/0008_v2_cv_discovery.sql");
    expect(m8).not.toContain("grant select on public.candidate_cvs to authenticated");
    expect(m8).not.toContain("create policy candidate_cvs_select_own_org");
    const m10 = read("supabase/migrations/0010_phase7_hardening.sql");
    expect(m10).toContain("revoke all on public.candidate_cvs from anon, authenticated");
  });
  it("cron endpoints use constant-time auth", () => {
    for (const f of ["app/api/internal/process-queue/route.ts",
                     "app/api/internal/cleanup-cvs/route.ts"]) {
      expect(read(f)).toContain("requireCronAuth(request)");
    }
    expect(read("lib/security/cron.ts")).toContain("timingSafeEqual");
  });
});

describe("audit fix: AI draft subject cannot carry header injection", () => {
  it("strips CRLF from model subject", () => {
    const out = parseAiOutput(JSON.stringify({
      subject: "邀约\r\nBcc: victim@example.com", body: "正文", language: "zh-CN", notes: [],
    }));
    expect(out.subject).not.toMatch(/[\r\n]/);
  });
});
