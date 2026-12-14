import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { validateDisplayName } from "@/lib/profile/validation";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Update own display name. Identity always from session, never client id. */
export async function PATCH(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const name = validateDisplayName(body?.displayName);
    if (!name) throw new ApiError(400, "VALIDATION_ERROR", "名字不能为空，最多 40 个字符");
    const { error } = await supabaseAdmin().from("profiles")
      .update({ display_name: name }).eq("id", user.id);
    if (error) throw new ApiError(500, "UPDATE_FAILED", "保存失败，请稍后重试");
    await writeAudit(user.id, "PROFILE_NAME_CHANGED", "profile", user.id, {});
    return ok({ displayName: name });
  } catch (error) { return fail(error); }
}
