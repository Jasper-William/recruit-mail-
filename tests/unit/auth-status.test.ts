import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { canAccessBusiness, isAllowedAdminTransition, pageRedirectFor } from "@/lib/auth/status";

describe("profile status machine (P0-03)", () => {
  it("only ACTIVE accounts access business features", () => {
    expect(canAccessBusiness("ACTIVE")).toBe(true);
    expect(canAccessBusiness("INVITED")).toBe(false);
    expect(canAccessBusiness("DISABLED")).toBe(false);
  });

  it("admin cannot activate an invited account directly", () => {
    expect(isAllowedAdminTransition("INVITED", "ACTIVE")).toBe(false);
    expect(isAllowedAdminTransition("ACTIVE", "DISABLED")).toBe(true);
    expect(isAllowedAdminTransition("DISABLED", "ACTIVE")).toBe(true);
    expect(isAllowedAdminTransition("INVITED", "DISABLED")).toBe(false);
    expect(isAllowedAdminTransition("ACTIVE", "ACTIVE")).toBe(false);
  });

  it("page redirects route by status (SEC-01)", () => {
    expect(pageRedirectFor("ACTIVE")).toBeNull();
    expect(pageRedirectFor("INVITED")).toBe("/auth/set-password");
    expect(pageRedirectFor("DISABLED")).toBe("/login?disabled=1");
    expect(pageRedirectFor(null)).toBe("/login");
  });
});

describe("page-level login protection structure (P0-01/P0-02)", () => {
  const read = (path: string) => readFileSync(path, "utf8");

  it("every business page renders inside the protected PageShell", () => {
    for (const page of [
      "app/bulk-send/page.tsx",
      "app/ai-send/page.tsx",
      "app/email-accounts/page.tsx",
      "app/history/page.tsx",
      "app/admin/users/page.tsx",
    ]) {
      expect(read(page), page).toContain("<PageShell");
    }
    expect(read("app/admin/users/page.tsx")).toContain("requirePageAdmin");
    expect(read("app/page.tsx")).toContain("requirePageUser");
  });

  it("PageShell loads real user and mailbox state, never hardcoded", () => {
    const shell = read("components/layout/PageShell.tsx");
    expect(shell).toContain("requirePageUser");
    expect(shell).toContain("requirePageUserWithMailbox"); // real user + mailbox, loaded in parallel
    expect(shell).not.toContain('emailStatus="none"');
  });

  it("requireUser rejects non-ACTIVE accounts", () => {
    const session = read("lib/auth/session.ts");
    expect(session).toContain("ACCOUNT_NOT_ACTIVATED");
    expect(session).toContain("canAccessBusiness");
  });
});
