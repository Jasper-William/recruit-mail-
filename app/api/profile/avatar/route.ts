import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { validateAvatarDataUrl } from "@/lib/profile/validation";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

/** Upload own avatar (validated small image data URL). */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const body = await request.json().catch(() => null);
    const result = validateAvatarDataUrl(body?.dataUrl);
    if (!result.ok) throw new ApiError(400, "VALIDATION_ERROR", result.message);
    const { error } = await supabaseAdmin().from("profiles")
      .update({ avatar_url: result.dataUrl }).eq("id", user.id);
    if (error) throw new ApiError(503, "AVATAR_NOT_READY", "头像功能尚未就绪（需先执行迁移 0009），请联系管理员");
    await writeAudit(user.id, "PROFILE_AVATAR_CHANGED", "profile", user.id, { mime: result.mime, bytes: result.bytes });
    return ok({ avatarUrl: result.dataUrl });
  } catch (error) { return fail(error); }
}

export async function DELETE() {
  try {
    const user = await requireUser();
    const { error } = await supabaseAdmin().from("profiles")
      .update({ avatar_url: null }).eq("id", user.id);
    if (error) throw new ApiError(503, "AVATAR_NOT_READY", "头像功能尚未就绪（需先执行迁移 0009），请联系管理员");
    await writeAudit(user.id, "PROFILE_AVATAR_REMOVED", "profile", user.id, {});
    return ok({ avatarUrl: null });
  } catch (error) { return fail(error); }
}
