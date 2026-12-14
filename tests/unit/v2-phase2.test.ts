import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  buildCandidateSummary, canDownloadCv, canTransitionScan, cvExpiresAt,
  cvStoragePath, evaluateSourceGate, inferCandidateName, isCvExpired,
  isPrivateOrReservedIp, isQuarantined, safeCvFilename, scanStatusLabel,
  verifyFileMagic, CV_RETENTION_DAYS,
} from "@/lib/v2/cv";
import { fetchCvFile } from "@/lib/v2/cv-fetch";
import { scanFile } from "@/lib/v2/clamav";

describe("cv source gate", () => {
  it("allows public https PDF/DOCX direct links", () => {
    expect(evaluateSourceGate("https://example.com/cv/zhangsan.pdf").status).toBe("ALLOWED");
    const docx = evaluateSourceGate("https://files.example.co.uk/a/b.DOCX?dl=1");
    expect(docx.status).toBe("ALLOWED");
    expect(docx.fileType).toBe("DOCX");
    expect(docx.domain).toBe("files.example.co.uk");
  });
  it("blocks non-https, credentials, localhost, private hosts and IP literals", () => {
    for (const url of [
      "http://example.com/cv.pdf",
      "https://user:pass@example.com/cv.pdf",
      "https://localhost/cv.pdf",
      "https://intranet.local/cv.pdf",
      "https://service.internal/cv.pdf",
      "https://127.0.0.1/cv.pdf",
      "https://192.168.1.10/cv.pdf",
      "https://[::1]/cv.pdf",
      "https://2130706433/cv.pdf",
      "not a url",
    ]) {
      expect(evaluateSourceGate(url).status, url).toBe("BLOCKED");
    }
  });
  it("blocks login-wall platforms including subdomains", () => {
    for (const url of [
      "https://www.linkedin.com/in/zhangsan",
      "https://linkedin.com/in/zhangsan",
      "https://www.zhipin.com/job_detail/1.html",
      "https://maimai.cn/profile/1",
    ]) {
      const gate = evaluateSourceGate(url);
      expect(gate.status, url).toBe("BLOCKED");
      expect(gate.reason).toContain("登录墙");
    }
  });
  it("marks web pages and unknown extensions as REVIEW", () => {
    expect(evaluateSourceGate("https://example.com/about/zhangsan").status).toBe("REVIEW");
    expect(evaluateSourceGate("https://example.com/profile.html").status).toBe("REVIEW");
    const unknown = evaluateSourceGate("https://example.com/cv.zip");
    expect(unknown.status).toBe("REVIEW");
    expect(unknown.reason).toContain("人工确认");
  });
});

describe("private ip detection", () => {
  it("flags private/reserved and passes public", () => {
    for (const ip of ["10.0.0.1", "172.16.0.1", "192.168.0.1", "127.0.0.1",
      "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "fe80::1",
      "fd00::1", "::ffff:127.0.0.1", "garbage"]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(true);
    }
    for (const ip of ["8.8.8.8", "1.1.1.1", "2606:4700:4700::1111"]) {
      expect(isPrivateOrReservedIp(ip), ip).toBe(false);
    }
  });
});

function fakeDocx(): Uint8Array {
  // Minimal zip: local header + central directory with the two OOXML names.
  const enc = new TextEncoder();
  const names = ["[Content_Types].xml", "word/document.xml"];
  const chunks: number[] = [];
  const central: number[] = [];
  const push32 = (arr: number[], v: number) => {
    arr.push(v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >> 24) & 255);
  };
  const push16 = (arr: number[], v: number) => arr.push(v & 255, (v >> 8) & 255);
  for (const name of names) {
    const offset = chunks.length;
    push32(chunks, 0x04034b50); push16(chunks, 20); push16(chunks, 0);
    push16(chunks, 0); push16(chunks, 0); push16(chunks, 0);
    push32(chunks, 0); push32(chunks, 0); push32(chunks, 0);
    push16(chunks, name.length); push16(chunks, 0);
    chunks.push(...enc.encode(name));
    push32(central, 0x02014b50); push16(central, 20); push16(central, 20);
    push16(central, 0); push16(central, 0); push16(central, 0); push16(central, 0);
    push32(central, 0); push32(central, 0); push32(central, 10);
    push16(central, name.length); push16(central, 0); push16(central, 0);
    push16(central, 0); push16(central, 0); push32(central, 0); push32(central, offset);
    central.push(...enc.encode(name));
  }
  const cdOffset = chunks.length;
  chunks.push(...central);
  push32(chunks, 0x06054b50); push16(chunks, 0); push16(chunks, 0);
  push16(chunks, names.length); push16(chunks, names.length);
  push32(chunks, central.length); push32(chunks, cdOffset); push16(chunks, 0);
  return new Uint8Array(chunks);
}

describe("cv file magic", () => {
  it("accepts real PDF and DOCX bytes", () => {
    expect(verifyFileMagic(new TextEncoder().encode("%PDF-1.7\n...")).fileType).toBe("PDF");
    const docx = verifyFileMagic(fakeDocx());
    expect(docx.ok).toBe(true);
    expect(docx.fileType).toBe("DOCX");
  });
  it("rejects html, plain zip and empty bytes", () => {
    expect(verifyFileMagic(new TextEncoder().encode("<html>login</html>")).ok).toBe(false);
    expect(verifyFileMagic(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3])).ok).toBe(false);
    expect(verifyFileMagic(new Uint8Array()).ok).toBe(false);
  });
});

describe("scan state machine + download eligibility", () => {
  it("allows the lifecycle and forbids skipping the scan", () => {
    expect(canTransitionScan("PENDING", "SCANNING")).toBe(true);
    expect(canTransitionScan("SCANNING", "CLEAN")).toBe(true);
    expect(canTransitionScan("SCANNING", "INFECTED")).toBe(true);
    expect(canTransitionScan("INFECTED", "QUARANTINED")).toBe(true);
    expect(canTransitionScan("CLEAN", "EXPIRED")).toBe(true);
    expect(canTransitionScan("EXPIRED", "DELETED")).toBe(true);
    expect(canTransitionScan("PENDING", "CLEAN")).toBe(false);
    expect(canTransitionScan("DELETED", "CLEAN")).toBe(false);
    expect(canTransitionScan("QUARANTINED", "CLEAN")).toBe(false);
  });
  it("only CLEAN + unexpired + stored is downloadable", () => {
    const future = cvExpiresAt().toISOString();
    const base = { expires_at: future, storage_path: "org/cand/x.pdf" };
    expect(canDownloadCv({ ...base, scan_status: "CLEAN" }).ok).toBe(true);
    for (const status of ["PENDING", "SCANNING", "NOT_CONFIGURED", "INFECTED",
      "ERROR", "QUARANTINED", "EXPIRED", "DELETED"] as const) {
      expect(canDownloadCv({ ...base, scan_status: status }).ok, status).toBe(false);
    }
    expect(canDownloadCv({ scan_status: "CLEAN", expires_at: future, storage_path: null }).ok).toBe(false);
    const past = new Date(Date.now() - 1000).toISOString();
    expect(canDownloadCv({ scan_status: "CLEAN", expires_at: past, storage_path: "x" }).reason)
      .toContain("过期");
    expect(canDownloadCv({ ...base, scan_status: "NOT_CONFIGURED" }).reason).toContain("未扫描");
    expect(isQuarantined("INFECTED")).toBe(true);
    expect(isQuarantined("ERROR")).toBe(true);
    expect(scanStatusLabel("NOT_CONFIGURED")).toContain("未扫描");
  });
  it("computes 30-day expiry", () => {
    const from = new Date("2026-12-14T00:00:00Z");
    expect(CV_RETENTION_DAYS).toBe(30);
    expect(cvExpiresAt(from).toISOString()).toBe("2027-01-13T00:00:00.000Z");
    expect(isCvExpired(cvExpiresAt(from), from)).toBe(false);
    expect(isCvExpired(cvExpiresAt(from), new Date("2027-01-14T00:00:00Z"))).toBe(true);
  });
});

describe("candidate inference + filenames", () => {
  it("infers names and builds summaries with source link", () => {
    expect(inferCandidateName("张三 - 机器人算法工程师")).toBe("张三");
    expect(inferCandidateName("John Smith | Resume")).toBe("John Smith");
    expect(inferCandidateName("")).toContain("未命名");
    const summary = buildCandidateSummary({
      title: "张三", url: "https://example.com/cv.pdf", snippet: "具身智能",
    });
    expect(summary).toContain("https://example.com/cv.pdf");
    expect(summary).toContain("具身智能");
  });
  it("sanitizes filenames and builds org-scoped storage paths", () => {
    expect(safeCvFilename("https://example.com/files/%E5%BC%A0%E4%B8%89.pdf", "PDF"))
      .toBe("张三.pdf");
    expect(safeCvFilename("https://example.com/", "DOCX")).toBe("candidate-cv.docx");
    expect(cvStoragePath("org1", "cand1", "uuid1", "PDF")).toBe("org1/cand1/uuid1.pdf");
  });
});

describe("unconfigured services never fake success", () => {
  it("ClamAV without worker is NOT_CONFIGURED, never CLEAN", async () => {
    delete process.env.CLAMAV_WORKER_URL;
    const r = await scanFile(new Uint8Array([1, 2, 3]), "cv.pdf");
    expect(r.status).toBe("NOT_CONFIGURED");
  });
  it("fetch refuses BLOCKED and unconfirmed REVIEW without network", async () => {
    await expect(fetchCvFile("https://www.linkedin.com/in/x"))
      .rejects.toMatchObject({ code: "CV_SOURCE_BLOCKED" });
    await expect(fetchCvFile("https://example.com/profile.html"))
      .rejects.toMatchObject({ code: "CV_REVIEW_REQUIRED" });
    await expect(fetchCvFile("http://example.com/cv.pdf"))
      .rejects.toMatchObject({ code: "CV_SOURCE_BLOCKED" });
  });
});

describe("phase2 migration + wiring structure", () => {
  const migration = readFileSync("supabase/migrations/0008_v2_cv_discovery.sql", "utf8");
  it("migration is additive with gate, scan states, private bucket, RLS", () => {
    expect(migration).toContain("create table if not exists public.talent_searches");
    expect(migration).toContain("create table if not exists public.talent_search_results");
    expect(migration).toContain("create table if not exists public.candidate_cvs");
    expect(migration).toContain("gate_status in ('ALLOWED','REVIEW','BLOCKED')");
    expect(migration).toContain("'NOT_CONFIGURED','QUARANTINED','EXPIRED','DELETED'");
    expect(migration).toContain("interval '30 days'");
    expect(migration).toContain("'candidate-cvs', 'candidate-cvs', false");
    // Phase 7: candidate_cvs must NOT be client-readable (storage_path).
    expect(migration).not.toContain("create policy candidate_cvs_select_own_org");
    expect(migration).toContain("talent_search_results_select_own_org");
    expect(migration).not.toMatch(/drop table|delete from/i);
  });
  it("search persists history and reports V2_NOT_READY honestly", () => {
    const route = readFileSync("app/api/talent/search/route.ts", "utf8");
    expect(route).toContain("talent_searches");
    expect(route).toContain("evaluateSourceGate");
    expect(route).toContain("v2Phase2NotReady");
    const helper = readFileSync("lib/v2/talent-server.ts", "utf8");
    expect(helper).toContain("V2_NOT_READY");
    expect(helper).toContain("迁移 0008");
  });
  it("cleanup cron is registered and secret-guarded", () => {
    const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
    expect(vercel.crons.some((c: { path: string }) => c.path === "/api/internal/cleanup-cvs")).toBe(true);
    const route = readFileSync("app/api/internal/cleanup-cvs/route.ts", "utf8");
    expect(route).toContain("CRON_SECRET");
    expect(route).toContain("CV_CLEANUP");
  });
  it("mail hub exposes bulk and AI as equal entries, nav points to /mail", () => {
    const hub = readFileSync("app/mail/page.tsx", "utf8");
    expect(hub).toContain('href="/bulk-send"');
    expect(hub).toContain('href="/ai-send"');
    expect(hub).toContain("AI 生成邮件（点对点）");
    expect(hub).toContain("手动发送");
    expect(hub).toContain('href="/email-accounts"');
    expect(hub).toContain('href="/history"');
    expect(hub).toContain("PageShell");
    expect(readFileSync("components/layout/TopBar.tsx", "utf8")).toContain('href="/mail"');
    expect(readFileSync("app/page.tsx", "utf8")).toContain('href: "/mail"');
  });
});
