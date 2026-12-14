import { readFileSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildGmailMime, createGmailProvider, createOutlookProvider } from "@/lib/email/providers/oauth";
import { ProviderError } from "@/lib/email/providers/types";
import { createDeepSeekClient } from "@/lib/ai/deepseek";
import { campaignCreateSchema, sendEmailSchema } from "@/lib/validation/schemas";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");
const cred = { refreshToken: "r", accessToken: "a", expiresAt: new Date(Date.now() + 3600_000).toISOString() };
const input = { fromEmail: "me@example.com", toEmail: "cand@example.com", subject: "邀约", body: "正文", idempotencyKey: "k-12345678" };

afterEach(() => { vi.unstubAllGlobals(); delete process.env.DEEPSEEK_API_KEY; });

describe("phase6 single-send providers (mock fetch, not real mail)", () => {
  it("Gmail ACCEPTED returns provider id; MIME is text or multipart html", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "msg-1" }), { status: 200 })));
    await expect(createGmailProvider(cred).sendEmail(input))
      .resolves.toEqual({ status: "ACCEPTED", providerMessageId: "msg-1" });
    expect(buildGmailMime(input)).toContain("text/plain");
    const html = buildGmailMime({ ...input, html: "<p>hi</p>" });
    expect(html).toContain("multipart/alternative");
    expect(html).toContain("text/html");
  });
  it("Gmail 401 -> reauth (not retryable), 429 -> retryable, network -> UNKNOWN", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 401 })));
    await expect(createGmailProvider(cred).sendEmail(input)).rejects.toMatchObject({ code: "OAUTH_REAUTH_REQUIRED", retryable: false });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 429 })));
    await expect(createGmailProvider(cred).sendEmail(input)).rejects.toMatchObject({ code: "PROVIDER_RATE_LIMITED", retryable: true });
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
    const err = await createGmailProvider(cred).sendEmail(input).catch((e) => e);
    expect(err).toBeInstanceOf(ProviderError);
    expect(err.unknownOutcome).toBe(true);
  });
  it("Outlook 202 is ACCEPTED (not delivered), 500 is retryable rejection", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 202 })));
    await expect(createOutlookProvider(cred).sendEmail(input))
      .resolves.toEqual({ status: "ACCEPTED", providerMessageId: null });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 500 })));
    await expect(createOutlookProvider(cred).sendEmail(input))
      .rejects.toMatchObject({ code: "PROVIDER_REJECTED", retryable: true });
  });
});

describe("phase6 AI generation (mock fetch, draft only)", () => {
  const aiInput = { mode: "JD" as const, jdText: "岗位", resumeText: "", candidateName: "", candidateEmail: "", jobTitle: "", language: "zh-CN" as const, tone: "professional" as const, purpose: "invite" as const, additionalInstructions: "" };
  it("unconfigured DeepSeek fails explicitly, never fabricates a draft", async () => {
    delete process.env.DEEPSEEK_API_KEY;
    await expect(createDeepSeekClient().generate(aiInput)).rejects.toMatchObject({ code: "CONFIG_MISSING" });
  });
  it("provider error and invalid output are explicit errors", async () => {
    process.env.DEEPSEEK_API_KEY = "test-key";
    const errFetch = (async () => new Response("{}", { status: 500 })) as typeof fetch;
    await expect(createDeepSeekClient(errFetch).generate(aiInput)).rejects.toMatchObject({ code: "AI_PROVIDER_ERROR" });
    const badFetch = (async () => new Response(JSON.stringify({ choices: [{ message: { content: "not json" } }] }), { status: 200 })) as typeof fetch;
    await expect(createDeepSeekClient(badFetch).generate(aiInput)).rejects.toMatchObject({ code: "AI_INVALID_OUTPUT" });
  });
  it("AI route never sends; bulk route never imports AI (isolation)", () => {
    const ai = read("app/api/ai/generate-email/route.ts");
    expect(ai).not.toContain("sendEmail");
    expect(ai).toContain("claimAiGeneration");
    expect(read("app/api/campaigns/route.ts")).not.toContain("deepseek");
  });
});

describe("phase6 bulk/queue/history invariants", () => {
  it("retry only FAILED, cancel only PENDING/QUEUED, UNKNOWN never auto-resent", () => {
    expect(read("app/api/campaigns/[id]/retry-failed/route.ts")).toContain('.eq("status", "FAILED")');
    expect(read("app/api/admin/queue/[id]/route.ts")).toContain('.eq("status", "FAILED")');
    expect(read("app/api/campaigns/[id]/cancel/route.ts")).toContain('["PENDING", "QUEUED"]');
    const claim = read("supabase/migrations/0002_queue_lease_history.sql");
    expect(claim).toContain("status = 'UNKNOWN'");
    expect(claim).toContain("for update skip locked");
  });
  it("one history row per recipient; campaign aggregates refreshed per batch", () => {
    expect(read("lib/email/queue/process.ts")).toContain('onConflict: "recipient_id"');
    expect(read("lib/email/queue/process.ts")).toContain("touchedCampaigns");
  });
  it("suppression enforced on bulk and single send; schemas require idempotency", () => {
    expect(read("app/api/campaigns/route.ts")).toContain("checkSuppression");
    expect(read("app/api/emails/send/route.ts")).toContain("RECIPIENT_SUPPRESSED");
    const base = { emailAccountId: "00000000-0000-4000-8000-000000000000", subject: "s", body: "b" };
    expect(sendEmailSchema.safeParse({ ...base, recipientEmail: "a@example.com" }).success).toBe(false);
    expect(campaignCreateSchema.safeParse({ ...base, recipients: ["a@example.com"], idempotencyKey: "k-12345678" }).success).toBe(true);
    const m1 = read("supabase/migrations/0001_init.sql");
    expect(m1).toContain("unique (user_id, idempotency_key)");
  });
});

describe("phase6 connection + isolation invariants", () => {
  it("ownership/org scoping on accounts, campaigns, history, candidates, CVs", () => {
    expect(read("lib/email/accounts.ts")).toContain("data.user_id !== userId");
    expect(read("app/api/history/route.ts")).toContain('query.eq("user_id", user.id)');
    expect(read("app/api/email-accounts/route.ts")).toContain('.eq("user_id", user.id)');
    expect(read("app/api/candidates/route.ts")).toContain('.eq("organization_id", orgId)');
    expect(read("app/api/candidates/[id]/cvs/[cvId]/download/route.ts"))
      .toContain('.eq("organization_id", orgId).eq("candidate_id", candidateId)');
  });
  it("OAuth state is PKCE + timing-safe; credentials encrypted at rest", () => {
    const flow = read("lib/email/oauth-flow.ts");
    expect(flow).toContain("code_challenge".replace("_challenge", "Challenge"));
    expect(flow).toContain("timingSafeEqual");
    expect(flow).toContain("encryptSecret");
    expect(flow).toContain("httpOnly: true");
  });
});
