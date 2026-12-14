import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { candidateSourceLabel, providerLabel } from "@/lib/email/labels";

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? tsxFiles(full)
      : full.endsWith(".tsx") ? [full] : [];
  });
}
const files = [...tsxFiles(path.join(process.cwd(), "app")),
               ...tsxFiles(path.join(process.cwd(), "components"))];
const read = (f: string) => readFileSync(f, "utf8");

describe("phase5 chinese UI labels", () => {
  it("provider and candidate source enums render in Chinese", () => {
    expect(providerLabel("GMAIL")).toBe("Gmail");
    expect(providerLabel("OUTLOOK")).toBe("Outlook");
    expect(providerLabel("SMTP")).toBe("SMTP 邮箱");
    expect(providerLabel(null)).toBe("邮箱");
    expect(candidateSourceLabel("MANUAL")).toBe("手动添加");
    expect(candidateSourceLabel("AI_SEARCH")).toBe("AI 寻访");
    expect(candidateSourceLabel("EMAIL_CONTACT_IMPORT")).toBe("邮件联系人导入");
  });
  it("no raw provider/source enum is rendered in JSX", () => {
    for (const f of files) {
      expect(read(f), f).not.toMatch(/(?<!\$)\{(?:a|m|account|item)\.provider\}/);
      expect(read(f), f).not.toMatch(/\{c\.source\}/);
    }
  });
});

describe("phase5 dark theme coverage", () => {
  it("tailwind follows prefers-color-scheme and globals define dark primitives", () => {
    expect(read(path.join(process.cwd(), "tailwind.config.ts"))).toContain('darkMode: "media"');
    const css = read(path.join(process.cwd(), "app/globals.css"));
    expect(css).toContain("@media (prefers-color-scheme: dark)");
    expect(css).toContain("color-scheme: dark");
  });
  it("muted text classes always carry a dark variant (readable in dark)", () => {
    for (const f of files) {
      const src = read(f);
      const bare = src.match(/text-\[#6e6e73\](?! dark:text-)/g) ?? [];
      expect(bare.length, f).toBe(0);
      expect(src, f).not.toContain("text-[#8a8a92]"); // low-contrast grey removed
    }
  });
});

describe("phase5 accessibility basics", () => {
  it("every img has alt (decorative logos aria-hidden)", () => {
    for (const f of files) {
      for (const m of read(f).matchAll(/<img[^>]*>/g)) {
        expect(m[0], f).toContain("alt=");
      }
    }
  });
  it("placeholder-only inputs carry aria-label", () => {
    const known = ["CandidatesClient", "TalentClient", "HistoryClient",
                   "AnnouncementsClient", "SuppressionClient", "BulkInviteClient"];
    for (const f of files.filter((x) => known.some((k) => x.includes(k)))) {
      for (const line of read(f).split("\n")) {
        if (/<(input|textarea)/.test(line) && line.includes("placeholder")) {
          expect(line, f).toContain("aria-label");
        }
      }
    }
  });
  it("focus-visible covers form controls; mobile nav exists", () => {
    const css = read(path.join(process.cwd(), "app/globals.css"));
    expect(css).toContain("input:focus-visible");
    expect(css).toContain("select:focus-visible");
    const topbar = read(path.join(process.cwd(), "components/layout/TopBar.tsx"));
    expect(topbar).toContain("md:hidden");
    expect(topbar).toContain("Escape");
  });
});
