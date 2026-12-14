import { supabaseAdmin } from "@/lib/db/supabase";
import { ApiError } from "@/lib/utils/api";
import { uniqueUsernameAuthEmail } from "./accounts";

export interface CreateUsernameAccountParams {
  username: string;
  displayName: string;
  role: "ADMIN" | "USER";
  initialPassword: string;
  organizationId: string;
  /** Default true. Batch-created accounts opt out per product-owner decision. */
  mustChangePassword?: boolean;
}

/**
 * Create one username account: unique synthetic auth identity (usernames
 * may repeat), profile with must_change_password, org membership.
 * Rolls back fully on any failure — no half-created accounts.
 * The initial password is never stored in plaintext or audited here.
 */
export async function createUsernameAccount(
  params: CreateUsernameAccountParams,
): Promise<{ id: string; authEmail: string }> {
  const admin = supabaseAdmin();
  let createdUser: { id: string } | null = null;
  let authEmail = "";
  for (let attempt = 0; attempt < 3 && !createdUser; attempt++) {
    authEmail = uniqueUsernameAuthEmail(params.username);
    const { data, error } = await admin.auth.admin.createUser({
      email: authEmail, password: params.initialPassword, email_confirm: true,
      user_metadata: { username: params.username },
    });
    if (!error && data.user) createdUser = data.user;
    else if (attempt === 2)
      throw new ApiError(400, "CREATE_FAILED", "创建账号失败，请重试");
  }
  if (!createdUser) throw new ApiError(400, "CREATE_FAILED", "创建账号失败，请重试");

  const { error: profileError } = await admin.from("profiles").insert({
    id: createdUser.id, email: authEmail, username: params.username,
    display_name: params.displayName.trim(),
    role: params.role, status: "ACTIVE",
    must_change_password: params.mustChangePassword ?? true, organization_id: params.organizationId,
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
    organization_id: params.organizationId, user_id: createdUser.id,
    role: params.role === "ADMIN" ? "ADMIN" : "MEMBER",
  });
  if (memberError) {
    await admin.from("profiles").delete().eq("id", createdUser.id);
    await admin.auth.admin.deleteUser(createdUser.id).catch(() => {});
    throw new ApiError(500, "CREATE_FAILED", "加入公司组织失败，账号未创建，请重试");
  }
  return { id: createdUser.id, authEmail };
}
