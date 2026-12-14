import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { isAllowedAdminTransition, type ProfileStatus } from "@/lib/auth/status";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { adminCreateUserSchema } from "@/lib/validation/schemas";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

export async function GET() {
  try {
    await requireAdmin();
    const admin = supabaseAdmin();
    const withUsername = await admin
      .from("profiles").select("id,email,username,role,status,display_name,created_at")
      .order("created_at");
    if (!withUsername.error) return ok(withUsername.data ?? []);
    // Migration 0007 not executed yet: fall back so the list still loads.
    const { data, error } = await admin
      .from("profiles").select("id,email,role,status,display_name,created_at")
      .order("created_at");
    if (error) throw error;
    return ok(data ?? []);
  } catch (error) {
    return fail(error);
  }
}

/** Admin invites a user via Supabase Auth; the user sets their own password. */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = adminCreateUserSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查输入内容");
    const admin = supabaseAdmin();
    const email = parsed.data.email.trim().toLowerCase();
    const { data: existing } = await admin.from("profiles").select("id").eq("email", email).maybeSingle();
    if (existing) throw new ApiError(400, "USER_EXISTS", "该邮箱已存在账号");
    const { data, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo: `${env.appUrl()}/auth/callback`,
    });
    if (error || !data.user) throw new ApiError(400, "INVITE_FAILED", "邀请发送失败，请检查邮箱或认证服务配置");
    const { error: profileError } = await admin.from("profiles").insert({
      id: data.user.id, email, role: parsed.data.role, status: "INVITED",
    });
    if (profileError) throw new ApiError(500, "CREATE_FAILED", "创建用户资料失败");
    await writeAudit(adminUser.id, "USER_CREATED", "profile", data.user.id, { role: parsed.data.role });
    return ok({ id: data.user.id, email, role: parsed.data.role, status: "INVITED" }, 201);
  } catch (error) {
    return fail(error);
  }
}

const patchSchema = z.object({
  userId: z.string().uuid(),
  status: z.enum(["ACTIVE", "DISABLED"]),
});

export async function PATCH(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    const admin = supabaseAdmin();
    const { data: target, error } = await admin.from("profiles").select("*").eq("id", parsed.data.userId).single();
    if (error || !target) throw new ApiError(404, "USER_NOT_FOUND", "用户不存在");
    if (!isAllowedAdminTransition(target.status as ProfileStatus, parsed.data.status))
      throw new ApiError(400, "INVALID_TRANSITION", "该账号状态不能这样变更：已邀请账号必须由用户本人设置密码后激活");
    if (parsed.data.status === "DISABLED") {
      if (target.id === adminUser.id) throw new ApiError(400, "CANNOT_DISABLE_SELF", "不能停用自己的账号");
      if (target.role === "ADMIN") {
        const { count } = await admin.from("profiles")
          .select("id", { count: "exact", head: true })
          .eq("role", "ADMIN").eq("status", "ACTIVE");
        if ((count ?? 0) <= 1) throw new ApiError(400, "LAST_ADMIN", "不能停用最后一个有效管理员");
      }
    }
    const { error: updateError } = await admin.from("profiles")
      .update({ status: parsed.data.status, updated_at: new Date().toISOString() }).eq("id", target.id);
    if (updateError) throw new ApiError(500, "UPDATE_FAILED", "更新用户状态失败");
    if (parsed.data.status === "DISABLED") {
      // Best-effort session revocation; API checks also block disabled users.
      await admin.auth.admin.signOut(target.id).catch(() => {});
    }
    await writeAudit(adminUser.id,
      parsed.data.status === "DISABLED" ? "USER_DISABLED" : "USER_RESTORED",
      "profile", target.id, {});
    return ok({ id: target.id, status: parsed.data.status });
  } catch (error) {
    return fail(error);
  }
}
