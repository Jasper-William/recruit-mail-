import { z } from "zod";
import { requireUserAllowPasswordChange } from "@/lib/auth/session";
import { supabaseAdmin, supabaseServer } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";
const schema = z.object({ password: z.string().min(10).max(128) });

export async function POST(request: Request) {
  try {
    const user = await requireUserAllowPasswordChange();
    // This endpoint skips current-password verification, so it is only for
    // the forced first-login change. Everyone else must use personal
    // settings (POST /api/profile/password), which verifies the old one.
    if (user.status !== "ACTIVE")
      throw new ApiError(403, "ACCOUNT_NOT_ACTIVATED", "账号尚未完成激活，请先设置密码");
    if (!user.must_change_password)
      throw new ApiError(403, "PASSWORD_CHANGE_NOT_REQUIRED", "无需在此修改密码，请在个人设置中修改");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "新密码至少 10 位");
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
    if (error) throw new ApiError(400, "CHANGE_FAILED", "修改密码失败，请重新登录后再试");
    await supabaseAdmin().from("profiles")
      .update({ must_change_password: false, updated_at: new Date().toISOString() })
      .eq("id", user.id);
    await writeAudit(user.id, "PASSWORD_CHANGED", "profile", user.id, {});
    return ok({ changed: true });
  } catch (error) { return fail(error); }
}
