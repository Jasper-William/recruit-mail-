import { cache } from "react";
import { redirect } from "next/navigation";
import { mailboxStatusFor, type MailboxStatus } from "@/lib/email/status";
import { supabaseServer, supabaseAdmin } from "@/lib/db/supabase";
import { ApiError } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";
import { canAccessBusiness, pageRedirectFor, type ProfileRole, type ProfileStatus } from "./status";

export interface SessionUser {
  id: string;
  email: string;
  role: ProfileRole;
  status: ProfileStatus;
  username?: string | null;
  display_name?: string | null;
  must_change_password?: boolean;
  organization_id?: string | null;
  avatar_url?: string | null;
}

function normalizeProfile(row: Record<string, unknown> | null): SessionUser | null {
  if (!row) return null;
  return {
    id: String(row.id), email: String(row.email),
    role: row.role as ProfileRole, status: row.status as ProfileStatus,
    username: (row.username as string) ?? null,
    display_name: (row.display_name as string) ?? null,
    must_change_password: Boolean(row.must_change_password),
    organization_id: (row.organization_id as string) ?? null,
    avatar_url: (row.avatar_url as string) ?? null,
  };
}

/**
 * Verify the Supabase session server-side, then load the app profile.
 * Role/status always come from the database, never from client input.
 * Returns null when there is no valid session/profile (page rendering).
 */
// React cache(): one auth+profile lookup per request even when both a page
// guard (e.g. requirePageAdmin) and PageShell ask for the session.
export const getSessionProfile = cache(async (): Promise<SessionUser | null> => {
  if (!env.isSupabaseConfigured() || !env.isServiceRoleConfigured()) return null;
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profile } = await supabaseAdmin()
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  return normalizeProfile(profile as Record<string, unknown> | null);
});

/** API guard: only ACTIVE accounts may use business APIs. */
export async function requireUser(): Promise<SessionUser> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "UNAUTHORIZED", "登录状态已失效，请重新登录");

  const { data: profile, error: profileError } = await supabaseAdmin()
    .from("profiles")
    .select("*")
    .eq("id", data.user.id)
    .single();
  if (profileError || !profile) throw new ApiError(403, "NO_PROFILE", "账号尚未开通，请联系管理员");
  if (profile.status === "DISABLED") throw new ApiError(403, "ACCOUNT_DISABLED", "账号已被停用，请联系管理员");
  if (!canAccessBusiness(profile.status as ProfileStatus))
    throw new ApiError(403, "ACCOUNT_NOT_ACTIVATED", "账号尚未完成激活，请先设置密码");
  const user = normalizeProfile(profile as Record<string, unknown>)!;
  if (user.must_change_password)
    throw new ApiError(403, "MUST_CHANGE_PASSWORD", "首次登录请先修改初始密码");
  return user;
}

/** Like requireUser but allows must_change_password (change-password API). */
export async function requireUserAllowPasswordChange(): Promise<SessionUser> {
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) throw new ApiError(401, "UNAUTHORIZED", "登录状态已失效，请重新登录");
  const { data: profile } = await supabaseAdmin()
    .from("profiles").select("*").eq("id", data.user.id).single();
  if (!profile) throw new ApiError(403, "NO_PROFILE", "账号尚未开通，请联系管理员");
  if (profile.status === "DISABLED") throw new ApiError(403, "ACCOUNT_DISABLED", "账号已被停用，请联系管理员");
  return normalizeProfile(profile as Record<string, unknown>)!;
}

export async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "ADMIN") throw new ApiError(403, "FORBIDDEN", "你没有权限执行此操作");
  return user;
}

/** For page rendering only: ACTIVE user or null. */
export async function optionalUser(): Promise<SessionUser | null> {
  const profile = await getSessionProfile();
  return profile && canAccessBusiness(profile.status) ? profile : null;
}

/**
 * Page guard (P0-01): unauthenticated -> /login, INVITED -> activation,
 * DISABLED -> /login?disabled=1. Returns the ACTIVE user.
 */
export async function requirePageUser(): Promise<SessionUser> {
  const profile = await getSessionProfile();
  const target = pageRedirectFor(profile?.status ?? null);
  if (target || !profile) redirect(target ?? "/login");
  if (profile.must_change_password) redirect("/auth/change-password");
  return profile;
}

/**
 * Page guard + header mailbox state in one pass. After the auth check,
 * profile and mailbox queries run in parallel (both keyed by user id),
 * saving one Supabase round trip per page render. Mailbox data is only
 * returned for ACTIVE users; others are redirected as in requirePageUser.
 */
export const requirePageUserWithMailbox = cache(
  async (): Promise<{ user: SessionUser; mailbox: MailboxStatus }> => {
    if (!env.isSupabaseConfigured() || !env.isServiceRoleConfigured()) redirect("/login");
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.getUser();
    if (error || !data.user) redirect("/login");
    const [{ data: profile }, mailbox] = await Promise.all([
      supabaseAdmin()
        .from("profiles")
        .select("*")
        .eq("id", data.user.id)
        .single(),
      mailboxStatusFor(data.user.id),
    ]);
    const target = pageRedirectFor((profile?.status as ProfileStatus) ?? null);
    if (target || !profile) redirect(target ?? "/login");
    const user = normalizeProfile(profile as Record<string, unknown>)!;
    if (user.must_change_password) redirect("/auth/change-password");
    return { user, mailbox };
  },
);

/** Page guard for admin pages: ACTIVE ADMIN or redirect home/login. */
export async function requirePageAdmin(): Promise<SessionUser> {
  const user = await requirePageUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}
