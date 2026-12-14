import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { generateInitialPassword, isValidUsername, normalizeUsername, uniqueUsernameAuthEmail } from "@/lib/v2/accounts";
import { ensureLinkOrganizationId } from "@/lib/v2/org";

export const runtime = "nodejs";

const schema = z.object({
  username: z.string().min(3).max(32),
  displayName: z.string().min(1).max(60),
  role: z.enum(["ADMIN", "USER"]).default("USER"),
});

/**
 * Admin creates a username account (V2). Usernames may repeat: there is
 * deliberately NO duplicate-username check. Each account gets a unique
 * synthetic auth email (random suffix), and same-name accounts are
 * distinguished at login by their own password. Random initial password
 * is returned ONCE in this response for the admin to hand over; it is
 * never stored in plaintext, logged, audited, or emailed. First login
 * forces a password change.
 */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查用户名与显示名");
    const username = normalizeUsername(parsed.data.username);
    if (!isValidUsername(username))
      throw new ApiError(400, "INVALID_USERNAME", "用户名须以字母开头，3-32 位小写字母/数字/._-");
    const admin = supabaseAdmin();
    const organizationId = await ensureLinkOrganizationId();
    const initialPassword = generateInitialPassword();

    // Unique synthetic auth identity per account, so a repeated username
    // never collides in Supabase Auth. Retry only on the astronomically
    // unlikely random-suffix collision.
    let createdUser: { id: string } | null = null;
    let authEmail = "";
    for (let attempt = 0; attempt < 3 && !createdUser; attempt++) {
      authEmail = uniqueUsernameAuthEmail(username);
      const { data, error } = await admin.auth.admin.createUser({
        email: authEmail, password: initialPassword, email_confirm: true,
        user_metadata: { username },
      });
      if (!error && data.user) createdUser = data.user;
      else if (attempt === 2)
        throw new ApiError(400, "CREATE_FAILED", "创建账号失败，请重试");
    }
    if (!createdUser) throw new ApiError(400, "CREATE_FAILED", "创建账号失败，请重试");

    const { error: profileError } = await admin.from("profiles").insert({
      id: createdUser.id, email: authEmail, username,
      display_name: parsed.data.displayName.trim(),
      role: parsed.data.role, status: "ACTIVE",
      must_change_password: true, organization_id: organizationId,
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(createdUser.id).catch(() => {});
      // 23505 here means the old global-unique index is still in place:
      // migration 0011 (drop profiles_username_unique) has not run yet.
      throw new ApiError(500, "CREATE_FAILED",
        profileError.code === "23505"
          ? "创建用户资料失败：同名账号被数据库唯一索引拦截，请先执行迁移 0011 后重试"
          : "创建用户资料失败（迁移 0007 是否已执行？）");
    }
    const { error: memberError } = await admin.from("organization_members").insert({
      organization_id: organizationId, user_id: createdUser.id,
      role: parsed.data.role === "ADMIN" ? "ADMIN" : "MEMBER",
    });
    if (memberError) {
      // No half-created account: an org-less user cannot use V2 features.
      await admin.from("profiles").delete().eq("id", createdUser.id);
      await admin.auth.admin.deleteUser(createdUser.id).catch(() => {});
      throw new ApiError(500, "CREATE_FAILED", "加入公司组织失败，账号未创建，请重试");
    }
    await writeAudit(adminUser.id, "V2_ACCOUNT_CREATED", "profile", createdUser.id, { username, role: parsed.data.role });
    return ok({ id: createdUser.id, username, displayName: parsed.data.displayName, initialPassword }, 201);
  } catch (error) { return fail(error); }
}
