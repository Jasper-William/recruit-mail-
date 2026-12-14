import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import {
  SETTING_BOUNDS,
  SETTING_KEYS,
  getAppSettings,
} from "@/lib/admin/settings";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdmin();
    return ok(await getAppSettings());
  } catch (error) {
    return fail(error);
  }
}

const putSchema = z.object({
  bulkDailyLimitPerUser: z
    .number()
    .int()
    .min(SETTING_BOUNDS.bulkDailyLimitPerUser.min)
    .max(SETTING_BOUNDS.bulkDailyLimitPerUser.max),
  aiHourlyLimitPerUser: z
    .number()
    .int()
    .min(SETTING_BOUNDS.aiHourlyLimitPerUser.min)
    .max(SETTING_BOUNDS.aiHourlyLimitPerUser.max),
});

export async function PUT(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = putSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", "限额必须是范围内的整数");
    const now = new Date().toISOString();
    const { error } = await supabaseAdmin()
      .from("app_settings")
      .upsert(
        [
          {
            key: SETTING_KEYS.bulkDailyLimitPerUser,
            value: parsed.data.bulkDailyLimitPerUser,
            updated_by: adminUser.id,
            updated_at: now,
          },
          {
            key: SETTING_KEYS.aiHourlyLimitPerUser,
            value: parsed.data.aiHourlyLimitPerUser,
            updated_by: adminUser.id,
            updated_at: now,
          },
        ],
        { onConflict: "key" },
      );
    if (error)
      throw new ApiError(
        503,
        "SETTINGS_TABLE_MISSING",
        "设置表尚未就绪：请先在 Supabase 执行迁移 0006 后再保存",
      );
    await writeAudit(adminUser.id, "SETTINGS_UPDATED", "app_settings", undefined, {
      ...parsed.data,
    });
    return ok(await getAppSettings());
  } catch (error) {
    return fail(error);
  }
}
