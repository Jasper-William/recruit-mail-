import { describe, expect, it } from "vitest";
import {
  campaignStatusLabel,
  errorHint,
  formatDateTime,
  messageStatusLabel,
  sendingTypeLabel,
} from "@/lib/email/labels";

describe("email status labels", () => {
  it("labels every message status in Chinese, ACCEPTED is not delivered", () => {
    for (const s of ["PENDING", "QUEUED", "PROCESSING", "ACCEPTED", "FAILED", "CANCELLED", "UNKNOWN"]) {
      expect(messageStatusLabel(s)).not.toBe(s);
    }
    expect(messageStatusLabel("ACCEPTED")).toBe("服务商已接受");
    expect(messageStatusLabel("ACCEPTED")).not.toMatch(/已送达|已投递/);
    expect(messageStatusLabel("UNKNOWN")).toMatch(/人工/);
  });
  it("labels campaign statuses and sending types, unknown values pass through", () => {
    expect(campaignStatusLabel("PARTIALLY_FAILED")).toBe("部分失败");
    expect(campaignStatusLabel("COMPLETED")).toBe("已完成");
    expect(sendingTypeLabel("AI_ASSISTED")).toBe("AI 生成后发送");
    expect(messageStatusLabel("SOMETHING_NEW")).toBe("SOMETHING_NEW");
  });
  it("error hints cover real provider codes", () => {
    expect(errorHint("PROVIDER_RATE_LIMITED")).toMatch(/限流/);
    expect(errorHint("WORKER_LEASE_EXPIRED")).toMatch(/人工确认/);
    expect(errorHint("OAUTH_REAUTH_REQUIRED")).toMatch(/重新连接/);
    expect(errorHint(null)).toBeNull();
    expect(errorHint("NOPE")).toBeNull();
  });
  it("formatDateTime handles missing/invalid values", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("not-a-date")).toBe("—");
    expect(formatDateTime("2026-12-12T15:00:00.000Z")).toMatch(/2026/);
  });
});
