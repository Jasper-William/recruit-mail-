import { describe, expect, it } from "vitest";
import { assertPublicSmtpHost } from "@/lib/security/smtp-guard";
import { aiGenerateSchema, sendEmailSchema } from "@/lib/validation/schemas";

describe("SMTP SSRF guard (SEC-10)", () => {
  it("rejects localhost and metadata addresses", async () => {
    await expect(assertPublicSmtpHost("localhost", 587)).rejects.toThrow();
    await expect(assertPublicSmtpHost("169.254.169.254", 587)).rejects.toThrow();
    await expect(assertPublicSmtpHost("10.0.0.5", 587)).rejects.toThrow();
  });
  it("rejects non-SMTP ports", async () => {
    await expect(assertPublicSmtpHost("smtp.example.com", 22)).rejects.toThrow();
  });
});

describe("validation schemas", () => {
  it("AI-04: empty JD/resume input is rejected per mode", () => {
    expect(aiGenerateSchema.safeParse({ mode: "JD", jdText: "" }).success).toBe(false);
    expect(aiGenerateSchema.safeParse({ mode: "RESUME", resumeText: "" }).success).toBe(false);
    expect(aiGenerateSchema.safeParse({ mode: "JD", jdText: "岗位描述" }).success).toBe(true);
  });
  it("rejects header injection in subject", () => {
    const result = sendEmailSchema.safeParse({
      emailAccountId: "00000000-0000-4000-8000-000000000000",
      recipientEmail: "a@example.com",
      subject: "Hi\r\nBcc: victim@example.com",
      body: "hello",
      source: "MANUAL",
      idempotencyKey: "test-key-123",
    });
    expect(result.success).toBe(false);
  });
});

import { readFileSync } from "node:fs";
import path from "node:path";
import {
  MAX_UPLOAD_BYTES,
  UploadValidationError,
  validateUpload,
  zipUncompressedSize,
} from "@/lib/security/file-upload";

function fakeDocx(uncompressed: number): Buffer {
  // Minimal zip: local header + central directory + EOCD, entry name
  // word/document.xml, plus [Content_Types].xml marker bytes.
  const name = Buffer.from("word/document.xml");
  const marker = Buffer.from("[Content_Types].xml");
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0);
  central.writeUInt32LE(uncompressed, 24);
  central.writeUInt16LE(name.length, 28);
  const body = Buffer.concat([local, name, marker]);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(1, 8);
  eocd.writeUInt16LE(1, 10);
  eocd.writeUInt32LE(central.length + name.length, 12);
  eocd.writeUInt32LE(body.length, 16);
  return Buffer.concat([body, central, name, eocd]);
}

describe("file upload validation (SEC-12/SEC-13)", () => {
  it("accepts plain text, rejects binary disguised as txt", () => {
    expect(validateUpload("jd.txt", Buffer.from("岗位描述 hello"))).toBe("txt");
    expect(() => validateUpload("jd.txt", Buffer.from([0x50, 0x4b, 0x00, 0x01]))).toThrow(UploadValidationError);
  });
  it("rejects empty and oversized files", () => {
    expect(() => validateUpload("jd.txt", Buffer.alloc(0))).toThrow(/为空/);
    expect(() => validateUpload("jd.txt", Buffer.alloc(MAX_UPLOAD_BYTES + 1, 0x61))).toThrow(/5MB/);
  });
  it("rejects unsupported extensions and fake pdf/docx", () => {
    expect(() => validateUpload("jd.exe", Buffer.from("MZ"))).toThrow(/仅支持/);
    expect(() => validateUpload("jd.pdf", Buffer.from("not a pdf"))).toThrow(UploadValidationError);
    expect(validateUpload("jd.pdf", Buffer.from("%PDF-1.7\n..."))).toBe("pdf");
    expect(() => validateUpload("jd.docx", Buffer.from("PK plain zip"))).toThrow(UploadValidationError);
  });
  it("accepts structurally valid docx and caps zip expansion", () => {
    expect(validateUpload("resume.docx", fakeDocx(1024))).toBe("docx");
    expect(zipUncompressedSize(fakeDocx(2048))).toBe(2048);
    expect(() => validateUpload("resume.docx", fakeDocx(50 * 1024 * 1024))).toThrow(/解压后过大/);
  });
});

describe("security headers config", () => {
  const config = readFileSync(path.join(process.cwd(), "next.config.mjs"), "utf8");
  it("sets CSP and hardening headers for all routes", () => {
    for (const header of [
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "frame-ancestors 'none'",
      "object-src 'none'",
    ]) {
      expect(config).toContain(header);
    }
    expect(config).toContain('source: "/:path*"');
  });
});
