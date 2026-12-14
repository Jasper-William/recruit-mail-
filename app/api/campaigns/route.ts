import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { checkSuppression, getOwnedAccount } from "@/lib/email/accounts";
import { campaignCreateSchema } from "@/lib/validation/schemas";
import { parseRecipients } from "@/lib/validation/recipients";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { checkDailyBulkLimit, getAppSettings, shanghaiDayStartIso } from "@/lib/admin/settings";

export const runtime = "nodejs";

/**
 * Create a bulk campaign (fixed copy only).
 * This path must never call DeepSeek — see tests/unit/bulk-isolation.test.ts.
 */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const parsed = campaignCreateSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查输入内容");
    const input = parsed.data;
    const result = parseRecipients(input.recipients);
    const admin = supabaseAdmin();
    // Independent lookups run in parallel: one round trip instead of three.
    const [account, { data: existing }, suppressed] = await Promise.all([
      getOwnedAccount(user.id, input.emailAccountId),
      admin
        .from("email_campaigns").select("*")
        .eq("user_id", user.id).eq("idempotency_key", input.idempotencyKey).maybeSingle(),
      checkSuppression(result.valid),
    ]);
    if (existing) {
      return ok({ campaignId: existing.id, status: existing.status, totalRecipients: existing.total_recipients, deduplicated: true });
    }

    const sendable = result.valid.filter((e) => !suppressed.has(e));
    const max = Number(process.env.BULK_MAX_RECIPIENTS || 500);
    if (sendable.length === 0) throw new ApiError(400, "NO_VALID_RECIPIENTS", "没有可发送的有效收件人");
    if (sendable.length > max) throw new ApiError(400, "TOO_MANY_RECIPIENTS", `单批次最多发送 ${max} 人`);
    // Admin-tunable per-user daily bulk limit (app_settings, migration 0006;
    // falls back to env defaults until applied). Usage = recipients in
    // campaigns this user created today (Asia/Shanghai).
    const [{ settings }, { data: todayCampaigns }] = await Promise.all([
      getAppSettings(),
      admin.from("email_campaigns").select("total_recipients")
        .eq("user_id", user.id).gte("created_at", shanghaiDayStartIso()),
    ]);
    const usedToday = (todayCampaigns ?? []).reduce(
      (sum, c) => sum + (Number(c.total_recipients) || 0), 0);
    const daily = checkDailyBulkLimit(usedToday, sendable.length, settings.bulkDailyLimitPerUser);
    if (!daily.allowed)
      throw new ApiError(429, "DAILY_BULK_LIMIT",
        `今日批量发送额度不足：每日上限 ${settings.bulkDailyLimitPerUser} 人，已用 ${usedToday} 人，剩余 ${daily.remaining} 人`);

    const { data: campaign, error } = await admin.from("email_campaigns").insert({
      user_id: user.id, sender_account_id: account.id,
      subject: input.subject, body: input.body, status: "DRAFT",
      total_recipients: sendable.length, idempotency_key: input.idempotencyKey,
    }).select("*").single();
    if (error || !campaign) throw new ApiError(500, "CREATE_FAILED", "创建发送任务失败");

    const { error: recipientsError } = await admin.from("email_recipients").insert(
      sendable.map((email) => ({
        campaign_id: campaign.id, recipient_email: email, normalized_email: email,
        status: "PENDING", idempotency_key: `${campaign.id}:${email}`,
      })),
    );
    if (recipientsError) {
      await admin.from("email_campaigns").delete().eq("id", campaign.id);
      throw new ApiError(500, "CREATE_FAILED", "创建收件人任务失败");
    }
    return ok({
      campaignId: campaign.id, status: campaign.status,
      totalRecipients: sendable.length, validCount: result.valid.length,
      duplicateCount: result.duplicates.length, invalidCount: result.invalid.length,
      suppressedCount: suppressed.size,
    }, 201);
  } catch (error) {
    return fail(error);
  }
}
