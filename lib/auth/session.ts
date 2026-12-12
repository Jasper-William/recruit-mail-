import { supabaseServer, supabaseAdmin } from "@/lib/db/supabase";
import { ApiError } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export interface SessionUser {
  id: string;
  email: string;
  role: "ADMIN" | "USER";
  status: "INVITED" | "ACTIVE" | "DISABLED";
}

/**
 * Verify the Supabase session server-side, then load the app profile.
 * Role/status always come from the database, never from client input.
 */
export async function requireUser(): Promise<SessionUser> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "UNAUTHORIZED", "登录状态已失效，请重新登录");

  const admin = supabaseAdmin();
  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .select("id,email,role,status")
    .eq("id", data.user.id)
    .single();
  if (profileError || !profile) throw new ApiError(403, "NO_PROFILE", "账号尚未开通，请联系管理员");
  if (profile.status === "DISABLED") throw new ApiError(403, "ACCOUNT_DISABLED", "账号已被停用，请联系管理员");
  return profile as SessionUser;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new ApiError(403, "FORBIDDEN", "你没有权限执行此操作");
  return user;
}

/** For page rendering only: returns null instead of throwing. */
export async function optionalUser(): Promise<SessionUser | null> {
  if (!env.isSupabaseConfigured() || !env.isServiceRoleConfigured()) return null;
  try {
    return await requireUser();
  } catch {
    return null;
  }
}
