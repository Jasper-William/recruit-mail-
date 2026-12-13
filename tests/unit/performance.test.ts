import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const read = (file: string) => readFileSync(path.join(process.cwd(), file), "utf8");

describe("performance: server rendering", () => {
  it("session profile is request-cached to avoid duplicate auth lookups", () => {
    const session = read("lib/auth/session.ts");
    expect(session).toContain("export const getSessionProfile = cache(");
    expect(session).toContain("requirePageUserWithMailbox");
    // Profile + mailbox fetched in parallel, not serially.
    expect(session).toMatch(/Promise\.all\(\[\s*supabaseAdmin\(\)[\s\S]*mailboxStatusFor/);
  });
  it("PageShell and homepage use the combined parallel loader", () => {
    expect(read("components/layout/PageShell.tsx")).toContain("requirePageUserWithMailbox");
    expect(read("app/page.tsx")).toContain("requirePageUserWithMailbox");
  });
  it("route transitions have a loading skeleton", () => {
    expect(read("components/layout/PageLoading.tsx")).toContain("正在加载");
    for (const seg of ["bulk-send", "ai-send", "email-accounts", "history", "admin/users"]) {
      expect(read(`app/${seg}/loading.tsx`)).toContain("PageLoading");
    }
  });
});

describe("performance: API parallelism", () => {
  it("campaign creation parallelises independent lookups", () => {
    const route = read("app/api/campaigns/route.ts");
    expect(route).toMatch(/Promise\.all\(\[\s*getOwnedAccount/);
    expect(route).toContain("checkSuppression(result.valid)");
  });
  it("single send parallelises suppression/idempotency/account", () => {
    const route = read("app/api/emails/send/route.ts");
    expect(route).toMatch(/Promise\.all\(\[\s*checkSuppression/);
  });
});

describe("performance: bundle and region", () => {
  it("xlsx parser is dynamically imported, not in the initial bundle", () => {
    const bulk = read("app/bulk-send/BulkSendClient.tsx");
    expect(bulk).toContain('await import("read-excel-file/browser")');
    expect(bulk).not.toMatch(/^import .*read-excel-file/m);
  });
  it("vercel functions are pinned to sin1 (near China + Supabase SG/Tokyo)", () => {
    const config = JSON.parse(read("vercel.json")) as { regions?: string[] };
    expect(config.regions).toEqual(["sin1"]);
  });
});
