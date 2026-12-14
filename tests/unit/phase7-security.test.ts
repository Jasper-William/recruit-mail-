import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { canDownloadCv, canTransitionScan, isCvExpired } from "@/lib/v2/cv";
import { requireCronAuth } from "@/lib/security/cron";
import { checkRateLimit } from "@/lib/rate-limit";
import { validateAvatarDataUrl } from "@/lib/profile/validation";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");
const migrations = readdirSync(path.join(process.cwd(), "supabase/migrations"))
  .filter((f) => f.endsWith(".sql")).sort()
  .map((f) => read(`supabase/migrations/${f}`)).join("\n");

afterEach(() => { delete process.env.CRON_SECRET; });

describe("phase7 RLS / storage structure", () => {
  it("every public table enables RLS; credentials have no client grant", () => {
    for (const table of ["profiles", "email_accounts", "email_credentials",
      "email_campaigns", "email_recipients", "email_messages",
      "suppression_entries", "audit_logs", "ai_generation_events",
      "app_settings", "announcements", "organizations",
      "organization_members", "candidates", "talent_searches",
      "talent_search_results", "candidate_cvs"]) {
      expect(migrations, table).toContain(`alter table public.${table} enable row level security`);
    }
    expect(migrations).not.toContain("grant select on public.email_credentials to authenticated");
    expect(migrations).not.toContain("grant select on public.candidate_cvs to authenticated");
  });
  it("CV bucket is private with no anon/authenticated storage policies", () => {
    expect(migrations).toContain("'candidate-cvs', 'candidate-cvs', false");
    expect(migrations).not.toMatch(/create policy[^;]*storage\.objects/is);
  });
  it("queue/AI claim functions are service-role only", () => {
    expect(migrations).toContain("revoke all on function public.claim_email_recipients(integer, text, integer)");
    expect(migrations).toContain("grant execute on function public.claim_email_recipients(integer, text, integer)");
    expect(migrations).toContain("revoke all on function public.claim_ai_generation(uuid, integer)");
  });
});

describe("phase7 CV scan/download/expiry matrix", () => {
  const future = new Date(Date.now() + 86400_000).toISOString();
  const past = new Date(Date.now() - 1000).toISOString();
  it("only CLEAN + unexpired + stored may download", () => {
    expect(canDownloadCv({ scan_status: "CLEAN", expires_at: future, storage_path: "o/c/x.pdf" }).ok).toBe(true);
    for (const status of ["PENDING", "SCANNING", "INFECTED", "ERROR", "NOT_CONFIGURED", "QUARANTINED", "EXPIRED", "DELETED"] as const) {
      expect(canDownloadCv({ scan_status: status, expires_at: future, storage_path: "o/c/x.pdf" }).ok, status).toBe(false);
    }
    expect(canDownloadCv({ scan_status: "CLEAN", expires_at: past, storage_path: "o/c/x.pdf" }).ok).toBe(false);
    expect(canDownloadCv({ scan_status: "CLEAN", expires_at: future, storage_path: null }).ok).toBe(false);
    expect(isCvExpired("not-a-date")).toBe(true); // fail closed
  });
  it("scan transitions cannot resurrect DELETED or skip quarantine", () => {
    expect(canTransitionScan("DELETED", "CLEAN")).toBe(false);
    expect(canTransitionScan("INFECTED", "CLEAN")).toBe(false);
    expect(canTransitionScan("PENDING", "CLEAN")).toBe(false);
    expect(canTransitionScan("SCANNING", "CLEAN")).toBe(true);
    expect(canTransitionScan("EXPIRED", "DELETED")).toBe(true);
  });
  it("cleanup deletes expired objects, retries failures, requires cron auth", () => {
    const src = read("app/api/internal/cleanup-cvs/route.ts");
    expect(src).toContain("requireCronAuth(request)");
    expect(src).toContain('.lt("expires_at", now)');
    expect(src).toContain('scan_status: "EXPIRED"');
    expect(read("vercel.json")).toContain("/api/internal/cleanup-cvs");
  });
});

describe("phase7 auth helpers behaviour", () => {
  it("cron auth accepts only the exact bearer secret", () => {
    process.env.CRON_SECRET = "s3cret-value";
    const req = (auth?: string) => new Request("http://x/", { headers: auth ? { authorization: auth } : {} });
    expect(() => requireCronAuth(req("Bearer s3cret-value"))).not.toThrow();
    expect(() => requireCronAuth(req("Bearer wrong"))).toThrow();
    expect(() => requireCronAuth(req())).toThrow();
    delete process.env.CRON_SECRET;
    expect(() => requireCronAuth(req("Bearer s3cret-value"))).toThrow();
  });
  it("rate limiter enforces its window per key", () => {
    const key = `phase7-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(true);
    expect(checkRateLimit(key, 2, 60_000)).toBe(false);
    expect(checkRateLimit(`${key}-other`, 2, 60_000)).toBe(true);
  });
  it("avatar rejects svg/script payloads and oversized images", () => {
    expect(validateAvatarDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=").ok).toBe(false);
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), Buffer.alloc(600 * 1024)]);
    expect(validateAvatarDataUrl(`data:image/png;base64,${png.toString("base64")}`).ok).toBe(false);
  });
});

describe("phase7 upload + fetch guards remain wired", () => {
  it("extract endpoint validates before parsing and rate-limits", () => {
    const src = read("app/api/files/extract/route.ts");
    expect(src).toContain("validateUpload");
    expect(src).toContain("checkRateLimit");
  });
  it("CV fetch re-checks gate+DNS per redirect hop and caps size/time", () => {
    const src = read("lib/v2/cv-fetch.ts");
    expect(src).toContain('redirect: "manual"');
    expect(src).toContain("assertPublicHost(gate.domain)");
    expect(src).toContain("CV_MAX_BYTES");
    expect(src).toContain("AbortSignal.timeout");
  });
});
