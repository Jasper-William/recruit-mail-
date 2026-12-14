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
