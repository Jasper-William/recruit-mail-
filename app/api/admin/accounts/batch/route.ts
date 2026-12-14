import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { checkRateLimit } from "@/lib/rate-limit";
import { prepareBatchAccounts } from "@/lib/v2/batch-accounts";
import { createUsernameAccount } from "@/lib/v2/create-account";
import { ensureLinkOrganizationId } from "@/lib/v2/org";

export const runtime = "nodejs";

const schema = z.object({
  accounts: z.array(z.object({
    name: z.string().min(1).max(32),
    role: z.enum(["ADMIN", "USER"]).default("USER"),
  })).min(1).max(50),
});

export interface BatchAccountResult {
  name: string;
  username: string;
  status: "created" | "skipped" | "failed";
  reason?: string;
}

/**
 * Admin batch-creates username accounts from an English-name roster.
 * Username = lowercase name; initial password = Capitalized name +
 * "LinkHR" (product-owner requested, predictable by design);
 * must_change_password=false per product-owner decision (no forced
 * change on first login). Existing
 * usernames in the organization are skipped so re-running is safe.
 * Passwords are derived server-side, never accepted from the client,
 * and never written to audit logs.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    if (!checkRateLimit(`batch-accounts:${adminUser.id}`, 5, 60 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "批量建号过于频繁，请稍后再试");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查批量名单（1-50 人）");

    const { accounts, rejected } = prepareBatchAccounts(parsed.data.accounts);
    const results: BatchAccountResult[] = rejected.map((r) => ({
      name: r.name, username: r.name.trim().toLowerCase(), status: "skipped" as const, reason: r.reason,
    }));

    const admin = supabaseAdmin();
    const organizationId = await ensureLinkOrganizationId();

    // Existing usernames in this org are skipped (idempotent re-runs),
    // even though duplicate usernames are otherwise allowed.
    const { data: existing, error: existingError } = await admin
      .from("profiles")
      .select("username")
      .eq("organization_id", organizationId)
      .in("username", accounts.map((a) => a.username));
    if (existingError)
      throw new ApiError(500, "CREATE_FAILED", "查询已有账号失败（迁移 0007 是否已执行？）");
    const existingNames = new Set((existing ?? []).map((p) => p.username).filter(Boolean));

    for (const account of accounts) {
      if (existingNames.has(account.username)) {
        results.push({ name: account.displayName, username: account.username, status: "skipped", reason: "账号已存在，已跳过" });
        continue;
      }
      try {
        const created = await createUsernameAccount({
          username: account.username,
          displayName: account.displayName,
          role: account.role,
          initialPassword: account.initialPassword,
          organizationId,
          // Product-owner decision: batch accounts are NOT forced to
          // change password on first login.
          mustChangePassword: false,
        });
        await writeAudit(adminUser.id, "V2_ACCOUNT_CREATED", "profile", created.id,
          { username: account.username, role: account.role, batch: true });
        results.push({ name: account.displayName, username: account.username, status: "created" });
      } catch (error) {
        results.push({
          name: account.displayName, username: account.username, status: "failed",
          reason: error instanceof ApiError ? error.message : "创建失败，请重试",
        });
      }
    }

    const summary = {
      created: results.filter((r) => r.status === "created").length,
      skipped: results.filter((r) => r.status === "skipped").length,
      failed: results.filter((r) => r.status === "failed").length,
    };
    await writeAudit(adminUser.id, "V2_ACCOUNTS_BATCH_CREATED", "organization", organizationId, summary);
    return ok({ results, summary }, 201);
  } catch (error) { return fail(error); }
}
