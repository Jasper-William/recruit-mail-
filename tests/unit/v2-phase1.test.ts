import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { generateInitialPassword, isValidUsername, loginIdentifierToEmail, usernameToAuthEmail } from "@/lib/v2/accounts";
import { parseEmailContacts, validateCandidateInput } from "@/lib/v2/candidates";
import { buildSearchQuery, searchTalent, SearchNotConfiguredError } from "@/lib/v2/search";
import { scanFile } from "@/lib/v2/clamav";

describe("v2 username accounts", () => {
  it("validates usernames and maps legacy login identifiers", () => {
    expect(isValidUsername("Taylor.Wang")).toBe(true);
    expect(isValidUsername("1bad")).toBe(false);
    expect(isValidUsername("ab")).toBe(false);
    expect(usernameToAuthEmail("Taylor")).toBe("taylor@users.link-hr.local");
    expect(loginIdentifierToEmail("taylor")).toBe("taylor@users.link-hr.local");
    expect(loginIdentifierToEmail("A@Example.com")).toBe("a@example.com");
  });
  it("generates one-time initial passwords", () => {
    const a = generateInitialPassword(); const b = generateInitialPassword();
    expect(a).toHaveLength(16); expect(a).not.toBe(b);
  });
});

describe("v2 candidates", () => {
  it("validates candidate input", () => {
    expect(validateCandidateInput({ fullName: "" })).toBeTruthy();
    expect(validateCandidateInput({ fullName: "张三", email: "bad" })).toBeTruthy();
    expect(validateCandidateInput({ fullName: "张三", email: "a@example.com" })).toBeNull();
  });
  it("parses manual email contact import with dedupe", () => {
    const r = parseEmailContacts("张三 <A@example.com>\na@example.com\nlisi@example.com\nnot-an-email");
    expect(r.rows).toHaveLength(2);
    expect(r.rows[0]).toEqual({ fullName: "张三", email: "a@example.com" });
    expect(r.duplicates).toBe(1); expect(r.invalid).toBe(1);
  });
});

describe("v2 talent search + clamav placeholders", () => {
  it("builds both search mode queries", () => {
    expect(buildSearchQuery({ mode: "JD", jdText: "具身智能 算法工程师" })).toContain("具身智能");
    expect(buildSearchQuery({ mode: "KEYWORD", candidateName: "张三", keywords: "机器人" })).toContain("张三");
    expect(buildSearchQuery({ mode: "KEYWORD" })).toBe("");
  });
  it("without Exa key fails explicitly, never fabricates", async () => {
    delete process.env.EXA_API_KEY;
    await expect(searchTalent({ mode: "KEYWORD", keywords: "机器人" }))
      .rejects.toBeInstanceOf(SearchNotConfiguredError);
  });
  it("without ClamAV worker reports NOT_CONFIGURED, never clean", async () => {
    delete process.env.CLAMAV_WORKER_URL;
    const r = await scanFile(new Uint8Array([1, 2, 3]), "cv.pdf");
    expect(r.status).toBe("NOT_CONFIGURED");
  });
});

describe("v2 migration + guards structure", () => {
  const migration = readFileSync("supabase/migrations/0007_v2_phase1.sql", "utf8");
  const session = readFileSync("lib/auth/session.ts", "utf8");
  it("migration is additive with org isolation RLS", () => {
    expect(migration).toContain("create table if not exists public.organizations");
    expect(migration).toContain("candidates_select_own_org");
    expect(migration).toContain("profiles_username_unique");
    // Superseded 2026-12-14: 0011 drops global username uniqueness.
    expect(readFileSync("supabase/migrations/0011_duplicate_usernames.sql", "utf8"))
      .toContain("drop index if exists public.profiles_username_unique");
    expect(migration).not.toMatch(/drop table|delete from public\.profiles/i);
  });
  it("forced password change is enforced in page and API guards", () => {
    expect(session).toContain("MUST_CHANGE_PASSWORD");
    expect(session).toContain("/auth/change-password");
  });
});
