import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGmailMime, createOutlookProvider } from "@/lib/email/providers/oauth";
import { buildInviteEmail } from "@/lib/email/invite-template";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");
const LINK = "https://example.supabase.co/auth/v1/verify?token=abc&type=magiclink&redirect_to=x";
const APP = "https://recruit.example.com";

afterEach(() => vi.unstubAllGlobals());

describe("invite email template", () => {
  it("builds subject, plain text and formal HTML with logo and button link", () => {
    const invite = buildInviteEmail(LINK, APP);
    expect(invite.subject).toBe("欢迎加入 Link-HR 工作台 V1.1");
    expect(invite.text).toContain("未来，已送达。");
    expect(invite.text).toContain(LINK);
    expect(invite.html).toContain(`src="${APP}/api/logo"`);
    expect(invite.html).toContain("邻客咨询");
    expect(invite.html).toContain("未来，已送达。");
    expect(invite.html).toContain("开始使用");
    expect(invite.html).toContain("祝您工作顺利");
    expect(invite.html).toContain("Josiah · Calloway");
    expect(invite.html).toContain("Link-HR 工作台 · Recruit Mail");
    // link is HTML-escaped in href (& -> &amp;)
    expect(invite.html).toContain('href="https://example.supabase.co/auth/v1/verify?token=abc&amp;type=magiclink&amp;redirect_to=x"');
    expect(invite.html).not.toContain('href="https://example.supabase.co/auth/v1/verify?token=abc&type=');
    // Gmail button fix: opens in a new tab, with a copyable fallback link below
    expect(invite.html).toContain('target="_blank" rel="noopener"');
    expect(invite.html).toContain("按钮打不开？复制链接到浏览器打开：");
    expect(invite.html).toContain("word-break:break-all");
    const escaped =
      "https://example.supabase.co/auth/v1/verify?token=abc&amp;type=magiclink&amp;redirect_to=x";
    // button href + fallback href + fallback link text
    expect(invite.html.split(escaped)).toHaveLength(4);
  });

  it("docs Supabase template mirrors target + fallback link row", () => {
    const docs = read("docs/EMAIL_TEMPLATES.md");
    expect(docs).toContain('<a href="{{ .ConfirmationURL }}" target="_blank" rel="noopener"');
    expect(docs).toContain("按钮打不开？复制链接到浏览器打开：");
    expect(docs).toContain("word-break:break-all");
    expect(docs).toContain('>{{ .ConfirmationURL }}</a>');
  });

  it("escapes quotes/angle brackets in the link and trims appUrl slash", () => {
    const invite = buildInviteEmail('https://x.test/?a="><script>', APP + "/");
    expect(invite.html).not.toContain("<script>");
    expect(invite.html).toContain("&quot;&gt;&lt;script&gt;");
    expect(invite.html).toContain(`src="${APP}/api/logo"`);
  });
});

describe("gmail MIME", () => {
  const base = {
    fromEmail: "admin@example.com",
    toEmail: "user@example.com",
    subject: "欢迎加入 Link-HR 工作台 V1.1",
    body: "纯文本正文",
    idempotencyKey: "k1",
  };

  it("stays plain text without html (bulk/single paths unchanged)", () => {
    const mime = buildGmailMime(base);
    expect(mime).toContain('Content-Type: text/plain; charset="UTF-8"');
    expect(mime).not.toContain("multipart");
    expect(mime.endsWith("纯文本正文")).toBe(true);
  });

  it("builds multipart/alternative with base64 text + html parts", () => {
    const invite = buildInviteEmail(LINK, APP);
    const mime = buildGmailMime({ ...base, body: invite.text, html: invite.html });
    const boundary = mime.match(/boundary="([^"]+)"/)?.[1];
    expect(boundary).toBeTruthy();
    expect(mime).toContain("Content-Type: multipart/alternative");
    expect(mime).toContain('Content-Type: text/plain; charset="UTF-8"');
    expect(mime).toContain('Content-Type: text/html; charset="UTF-8"');
    expect(mime).toContain(`--${boundary}--`);
    // decode both base64 parts and verify round-trip
    const parts = mime.split(`--${boundary}`).slice(1, 3);
    const decode = (part: string) =>
      Buffer.from(part.split("\r\n\r\n")[1].replace(/\r\n/g, ""), "base64").toString("utf8");
    expect(decode(parts[0])).toBe(invite.text);
    expect(decode(parts[1])).toBe(invite.html);
  });
});

describe("outlook + smtp html support", () => {
  it("outlook sends HTML contentType only when html is present", async () => {
    const bodies: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (_url: string, init: { body: string }) => {
      bodies.push(init.body);
      return new Response(null, { status: 202 });
    }));
    const provider = createOutlookProvider({
      refreshToken: "r",
      accessToken: "t",
      expiresAt: new Date(Date.now() + 3600_000).toISOString(),
    });
    await provider.sendEmail({
      fromEmail: "a@example.com", toEmail: "b@example.com",
      subject: "s", body: "text", html: "<p>hi</p>", idempotencyKey: "k",
    });
    await provider.sendEmail({
      fromEmail: "a@example.com", toEmail: "b@example.com",
      subject: "s", body: "text", idempotencyKey: "k",
    });
    expect(JSON.parse(bodies[0]).message.body).toEqual({ contentType: "HTML", content: "<p>hi</p>" });
    expect(JSON.parse(bodies[1]).message.body).toEqual({ contentType: "Text", content: "text" });
  });

  it("smtp passes html to nodemailer only when present", () => {
    const smtp = read("lib/email/providers/smtp.ts");
    expect(smtp).toContain("...(input.html ? { html: input.html } : {})");
    expect(read("lib/email/providers/types.ts")).toContain("html?: string");
  });

  it("resend route sends text + html, link never in audit/response", () => {
    const route = read("app/api/admin/users/resend-invite/route.ts");
    expect(route).toContain("buildInviteEmail(inviteLink, env.appUrl())");
    expect(route).toContain("body: invite.text");
    expect(route).toContain("html: invite.html");
    const auditLines = route.split("\n").filter((l) => l.includes("writeAudit") || l.includes("return ok"));
    expect(auditLines.join("\n")).not.toContain("actionLink");
    expect(auditLines.join("\n")).not.toContain("invite");
  });
});
