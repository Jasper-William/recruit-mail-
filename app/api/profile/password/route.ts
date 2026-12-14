import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth/session";
import { supabaseServer } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { env } from "@/lib/utils/env";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { checkRateLimit } from "@/lib/rate-limit";

export const runtime = "nodejs";
const schema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(10).max(128),
});

/** Change own password after verifying the current one. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    if (!checkRateLimit(`profile-password:${user.id}`, 5, 15 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "尝试过于频繁，请 15 分钟后再试");
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "新密码至少 10 位");
    if (parsed.data.currentPassword === parsed.data.newPassword)
      throw new ApiError(400, "VALIDATION_ERROR", "新密码不能与当前密码相同");
    // Verify current password on a throwaway client (no session persisted).
    const verifier = createClient(env.supabaseUrl(), env.supabaseAnonKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: verifyError } = await verifier.auth.signInWithPassword({
      email: user.email, password: parsed.data.currentPassword,
    });
    if (verifyError) throw new ApiError(400, "WRONG_PASSWORD", "当前密码不正确");
    const supabase = await supabaseServer();
    const { error } = await supabase.auth.updateUser({ password: parsed.data.newPassword });
    if (error) throw new ApiError(400, "CHANGE_FAILED", "修改密码失败，请重新登录后再试");
    await writeAudit(user.id, "PASSWORD_CHANGED", "profile", user.id, { via: "settings" });
    return ok({ changed: true });
  } catch (error) { return fail(error); }
}
