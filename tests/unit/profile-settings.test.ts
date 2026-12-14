import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { validateAvatarDataUrl, validateDisplayName } from "@/lib/profile/validation";

const png = "data:image/png;base64," + Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a,1,2,3]).toString("base64");

describe("profile settings", () => {
  it("validates display name", () => {
    expect(validateDisplayName("  Josiah  Calloway ")).toBe("Josiah Calloway");
    expect(validateDisplayName("")).toBeNull();
    expect(validateDisplayName("x".repeat(41))).toBeNull();
    expect(validateDisplayName("<script>")).toBeNull();
  });
  it("validates avatar type, magic bytes and size", () => {
    expect(validateAvatarDataUrl(png).ok).toBe(true);
    expect(validateAvatarDataUrl("data:image/gif;base64,R0lGODlh").ok).toBe(false);
    expect(validateAvatarDataUrl("data:image/png;base64," + Buffer.from("notpng!!").toString("base64")).ok).toBe(false);
    const big = Buffer.alloc(600 * 1024); big[0]=0x89; big[1]=0x50; big[2]=0x4e; big[3]=0x47;
    expect(validateAvatarDataUrl("data:image/png;base64," + big.toString("base64")).ok).toBe(false);
  });
  it("APIs use session identity and audit; password verifies current", () => {
    const name = readFileSync("app/api/profile/route.ts", "utf8");
    const avatar = readFileSync("app/api/profile/avatar/route.ts", "utf8");
    const pw = readFileSync("app/api/profile/password/route.ts", "utf8");
    for (const src of [name, avatar, pw]) expect(src).toContain("requireUser()");
    expect(name).toContain("PROFILE_NAME_CHANGED");
    expect(avatar).toContain("PROFILE_AVATAR_CHANGED");
    expect(pw).toContain("signInWithPassword");
    expect(pw).toContain("WRONG_PASSWORD");
  });
  it("migration 0009 is additive with length backstop; menu links settings", () => {
    const sql = readFileSync("supabase/migrations/0009_profile_avatar.sql", "utf8");
    expect(sql).toContain("add column if not exists avatar_url");
    expect(sql).not.toMatch(/drop table|delete from/i);
    expect(readFileSync("components/layout/TopBar.tsx", "utf8")).toContain('href="/settings"');
  });
});
