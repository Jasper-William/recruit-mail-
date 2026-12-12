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
