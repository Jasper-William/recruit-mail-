import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

/**
 * BULK-14: the bulk path must never call DeepSeek. Enforced structurally:
 * campaign APIs and the queue worker must not import the AI module.
 */
const bulkFiles = [
  "app/api/campaigns/route.ts",
  "app/api/campaigns/[id]/route.ts",
  "app/api/campaigns/[id]/start/route.ts",
  "app/api/campaigns/[id]/cancel/route.ts",
  "lib/email/queue/process.ts",
  "lib/email/accounts.ts",
];

describe("bulk / DeepSeek isolation", () => {
  for (const file of bulkFiles) {
    it(`${file} does not import DeepSeek`, () => {
      const source = readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(/from\s+["'][^"']*(deepseek|lib\/ai)/i);
      expect(source).not.toMatch(/createDeepSeekClient\s*\(/);
    });
  }
});
