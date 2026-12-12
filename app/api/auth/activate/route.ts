import { getSessionProfile } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/**
 * Complete invite activation after the user sets their own password.
 * The session is verified server-side; only INVITED -> ACTIVE is allowed.
 */
export async function POST() {
  try {
    const profile = await getSessionProfile();
    if (!profile) throw new ApiError(401, "UNAUTHORIZED", "登录状态已失效，请重新打开邀请链接");
    if (profile.status === "ACTIVE") return ok({ status: "ACTIVE", alreadyActive: true });
    if (profile.status === "DISABLED") throw new ApiError(403, "ACCOUNT_DISABLED", "账号已被停用，请联系管理员");
    const { data, error } = await supabaseAdmin()
      .from("profiles")
      .update({ status: "ACTIVE", updated_at: new Date().toISOString() })
      .eq("id", profile.id)
      .eq("status", "INVITED")
      .select("id,status")
      .single();
    if (error || !data) throw new ApiError(409, "ACTIVATION_CONFLICT", "账号状态已变化，请重新登录");
    await writeAudit(profile.id, "USER_ACTIVATED", "profile", profile.id, {});
    return ok({ status: "ACTIVE" });
  } catch (error) {
    return fail(error);
  }
}
