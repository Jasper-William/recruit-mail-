import { describe, expect, it } from "vitest";
import { parseRecipients, parseCsvRecipients, parseRecipientRows } from "@/lib/validation/recipients";

describe("parseRecipients", () => {
  it("BULK-01/02/03: valid, duplicate and invalid addresses", () => {
    const r = parseRecipients("a@example.com, B@example.com\nb@example.com; not-an-email");
    expect(r.valid).toEqual(["a@example.com", "b@example.com"]);
    expect(r.duplicates).toEqual(["b@example.com"]);
    expect(r.invalid).toEqual(["not-an-email"]);
    expect(r.total).toBe(4);
  });
  it("normalises case and whitespace", () => {
    expect(parseRecipients("  Alice@Example.COM ").valid).toEqual(["alice@example.com"]);
  });
});

describe("parseCsvRecipients", () => {
  it("BULK-04: reads the email column", () => {
    const r = parseCsvRecipients("name,email\nAlice,alice@example.com\nBob,bob@example.com\n");
    expect(r.valid).toEqual(["alice@example.com", "bob@example.com"]);
  });
  it("BULK-05: malformed CSV does not crash", () => {
    const r = parseCsvRecipients(",,,\nfoo,bar");
    expect(r.valid).toEqual([]);
  });
});

describe("parseRecipientRows (xlsx import)", () => {
  it("finds the 邮箱 column and reuses dedupe/invalid accounting", () => {
    const r = parseRecipientRows([
      ["姓名", "邮箱", "电话"],
      ["Alice", "Alice@Example.com", "13800000000"],
      ["Bob", "bob@example.com", null],
      ["Alice2", "alice@example.com", null],
      ["Bad", "not-an-email", null],
      ["Empty", null, null],
    ]);
    expect(r.valid).toEqual(["alice@example.com", "bob@example.com"]);
    expect(r.duplicates).toEqual(["alice@example.com"]);
    expect(r.invalid).toEqual(["not-an-email"]);
    expect(r.columns).toEqual(["姓名", "邮箱", "电话"]);
  });
  it("finds the email column case-insensitively", () => {
    const r = parseRecipientRows([["Name", "Email"], ["A", "a@example.com"]]);
    expect(r.valid).toEqual(["a@example.com"]);
  });
  it("falls back to the first column without a header", () => {
    const r = parseRecipientRows([["a@example.com"], ["b@example.com"], [12345], [null]]);
    expect(r.valid).toEqual(["a@example.com", "b@example.com"]);
    expect(r.invalid).toEqual(["12345"]);
  });
  it("handles hyperlink-style cells and mailto links", () => {
    const r = parseRecipientRows([
      ["email"],
      [{ value: "a@example.com" }],
      ["mailto:b@example.com"],
    ]);
    expect(r.valid).toEqual(["a@example.com", "b@example.com"]);
  });
  it("empty sheet yields zero totals", () => {
    expect(parseRecipientRows([]).total).toBe(0);
    expect(parseRecipientRows([[null, ""]]).total).toBe(0);
  });
});
