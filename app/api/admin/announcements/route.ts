import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

const TABLE_MISSING =
  "公告表尚未就绪：请先在 Supabase 执行迁移 0006 后再发布公告";

export async function GET() {
  try {
    await requireAdmin();
    const { data, error } = await supabaseAdmin()
      .from("announcements")
      .select("id,title,body,is_active,created_at,updated_at")
      .order("created_at", { ascending: false })
      .limit(50);
    if (error) return ok({ items: [], tableReady: false });
    return ok({ items: data ?? [], tableReady: true });
  } catch (error) {
    return fail(error);
  }
}

const postSchema = z.object({
  title: z.string().trim().min(1).max(120),
  body: z.string().trim().min(1).max(2000),
});

export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", "公告标题和内容不能为空");
    const { data, error } = await supabaseAdmin()
      .from("announcements")
      .insert({ ...parsed.data, is_active: true, created_by: adminUser.id })
      .select("id,title,body,is_active,created_at,updated_at")
      .single();
    if (error || !data) throw new ApiError(503, "ANNOUNCEMENTS_TABLE_MISSING", TABLE_MISSING);
    await writeAudit(adminUser.id, "ANNOUNCEMENT_CREATED", "announcement", data.id, {
      title: data.title,
    });
    return ok(data, 201);
  } catch (error) {
    return fail(error);
  }
}

const patchSchema = z.object({
  id: z.string().uuid(),
  isActive: z.boolean(),
});

export async function PATCH(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = patchSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    const { data, error } = await supabaseAdmin()
      .from("announcements")
      .update({ is_active: parsed.data.isActive, updated_at: new Date().toISOString() })
      .eq("id", parsed.data.id)
      .select("id,is_active")
      .maybeSingle();
    if (error) throw new ApiError(503, "ANNOUNCEMENTS_TABLE_MISSING", TABLE_MISSING);
    if (!data) throw new ApiError(404, "NOT_FOUND", "公告不存在");
    await writeAudit(
      adminUser.id,
      parsed.data.isActive ? "ANNOUNCEMENT_ENABLED" : "ANNOUNCEMENT_DISABLED",
      "announcement",
      data.id,
      {},
    );
    return ok(data);
  } catch (error) {
    return fail(error);
  }
}

const deleteSchema = z.object({ id: z.string().uuid() });

export async function DELETE(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = deleteSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请检查输入内容");
    const { data, error } = await supabaseAdmin()
      .from("announcements")
      .delete()
      .eq("id", parsed.data.id)
      .select("id")
      .maybeSingle();
    if (error) throw new ApiError(503, "ANNOUNCEMENTS_TABLE_MISSING", TABLE_MISSING);
    if (!data) throw new ApiError(404, "NOT_FOUND", "公告不存在");
    await writeAudit(adminUser.id, "ANNOUNCEMENT_DELETED", "announcement", data.id, {});
    return ok({ id: data.id });
  } catch (error) {
    return fail(error);
  }
}
