import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  MAX_USERNAME_LOGIN_CANDIDATES,
  chooseUsernameLoginCandidate,
  uniqueUsernameAuthEmail,
  usernameToAuthEmail,
} from "@/lib/v2/accounts";

const read = (p: string) => readFileSync(path.join(process.cwd(), p), "utf8");

describe("duplicate usernames allowed (owner decision 2026-12-14)", () => {
  it("new accounts get unique synthetic auth emails for the same username", () => {
    const emails = new Set(Array.from({ length: 50 }, () => uniqueUsernameAuthEmail("Calloway")));
    expect(emails.size).toBe(50);
    for (const email of emails) {
      expect(email).toMatch(/^calloway\.[0-9a-f]{16}@users\.link-hr\.local$/);
      expect(email).not.toBe(usernameToAuthEmail("calloway"));
    }
  });

  it("same-name password matches resolve deterministically, usable first", () => {
    const disabled = { id: "1", email: "a@x", status: "DISABLED", created_at: "2026-01-01" };
    const activeLate = { id: "2", email: "b@x", status: "ACTIVE", created_at: "2026-02-01" };
    const activeEarly = { id: "3", email: "c@x", status: "ACTIVE", created_at: "2026-01-15" };
    expect(chooseUsernameLoginCandidate([disabled, activeLate])?.id).toBe("2");
    expect(chooseUsernameLoginCandidate([activeLate, activeEarly])?.id).toBe("3");
    expect(chooseUsernameLoginCandidate([disabled])?.id).toBe("1");
    expect(chooseUsernameLoginCandidate([])).toBeNull();
    expect(MAX_USERNAME_LOGIN_CANDIDATES).toBe(20);
  });

  it("admin account creation has no duplicate-username rejection", () => {
    const src = read("app/api/admin/accounts/route.ts");
    expect(src).not.toContain("USERNAME_TAKEN");
    expect(src).not.toContain("全平台唯一");
    expect(src).not.toContain('.eq("username", username)');
    expect(read("lib/v2/create-account.ts")).toContain("uniqueUsernameAuthEmail(params.username)");
    // Pre-0011 databases still block duplicates at the index; say so.
    expect(read("lib/v2/create-account.ts")).toContain("迁移 0011");
  });

  it("login resolves same-name candidates server-side by password", () => {
    const src = read("app/api/auth/login/route.ts");
    expect(src).toContain('.eq("username", username)');
    expect(src).toContain("MAX_USERNAME_LOGIN_CANDIDATES");
    expect(src).toContain("data.user.id === candidate.id");
    expect(src).toContain("chooseUsernameLoginCandidate(matches)");
    expect(src).toContain("checkRateLimit");
    const form = read("app/login/LoginForm.tsx");
    expect(form).toContain('fetch("/api/auth/login"');
    expect(form).not.toContain("@users.link-hr.local");
  });

  it("migration 0011 drops the global unique index, keeps a lookup index", () => {
    const m = read("supabase/migrations/0011_duplicate_usernames.sql");
    expect(m).toContain("drop index if exists public.profiles_username_unique");
    expect(m).toContain("create index if not exists profiles_username_lookup_idx");
    expect(m).not.toMatch(/create unique index/i);
    expect(m).not.toMatch(/delete from|drop table/i);
  });

  it("admin UI copy no longer claims global uniqueness", () => {
    const client = read("app/admin/users/AdminUsersClient.tsx");
    expect(client).not.toContain("全平台唯一");
    expect(client).toContain("用户名可以重复");
  });
});
