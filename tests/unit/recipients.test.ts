import { describe, expect, it } from "vitest";
import { parseRecipients, parseCsvRecipients } from "@/lib/validation/recipients";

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
