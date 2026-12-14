import { supabaseAdmin } from "@/lib/db/supabase";
import { ApiError } from "@/lib/utils/api";

/**
 * Resolve the caller's organization. Phase 1 runs a single company
 * (Link) but every query is organization-scoped so other companies can
 * be added later without data mixing (owner decision: companies are
 * fully independent, interface reserved).
 */
export async function requireOrganizationId(userId: string): Promise<string> {
  const { data, error } = await supabaseAdmin()
    .from("organization_members")
    .select("organization_id")
    .eq("user_id", userId)
    .eq("status", "ACTIVE")
    .limit(1)
    .maybeSingle();
  if (error) {
    throw new ApiError(503, "V2_NOT_READY",
      "V2 数据表尚未就绪（迁移 0007 未执行或账号未加入组织），请联系管理员。");
  }
  if (!data) throw new ApiError(409, "NO_ORGANIZATION", "当前账号尚未加入任何公司组织，请联系管理员。");
  return data.organization_id as string;
}

export async function ensureLinkOrganizationId(): Promise<string> {
  const admin = supabaseAdmin();
  const { data, error } = await admin
    .from("organizations").select("id").eq("slug", "link").maybeSingle();
  if (error) throw new ApiError(503, "V2_NOT_READY", "V2 数据表尚未就绪（迁移 0007 未执行）。");
  if (data) return data.id as string;
  const { data: created, error: createError } = await admin
    .from("organizations").insert({ slug: "link", name: "邻客咨询" }).select("id").single();
  if (createError || !created) throw new ApiError(500, "ORG_CREATE_FAILED", "创建公司组织失败");
  return created.id as string;
}
