import { z } from "zod";
import { requireAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { parseRecipients } from "@/lib/validation/recipients";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

const PAGE_SIZE = 50;

export async function GET(request: Request) {
  try {
    await requireAdmin();
    const url = new URL(request.url);
    const q = (url.searchParams.get("q") || "").trim().toLowerCase().replace(/[%_]/g, "");
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1));
    let query = supabaseAdmin()
      .from("suppression_entries")
      .select("id,email_normalized,reason,source,created_at", { count: "exact" })
      .order("created_at", { ascending: false })
      .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (q) query = query.ilike("email_normalized", `%${q}%`);
    const { data, error, count } = await query;
    if (error) throw error;
    return ok({ items: data ?? [], total: count ?? 0, page, pageSize: PAGE_SIZE });
  } catch (error) {
    return fail(error);
  }
}

const postSchema = z.object({
  emails: z.string().min(1).max(100000),
  reason: z.string().trim().max(200).optional(),
});

/** Add one or many (paste multi-line) suppression entries; duplicates ignored. */
export async function POST(request: Request) {
  try {
    const adminUser = await requireAdmin();
    const parsed = postSchema.safeParse(await request.json().catch(() => null));
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", "请粘贴要加入勿扰名单的邮箱");
    const result = parseRecipients(parsed.data.emails);
    if (result.valid.length === 0)
      throw new ApiError(400, "NO_VALID_EMAILS", "没有识别到有效邮箱");
    if (result.valid.length > 5000)
      throw new ApiError(400, "TOO_MANY", "单次最多导入 5000 个邮箱");
    const { data, error } = await supabaseAdmin()
      .from("suppression_entries")
      .upsert(
        result.valid.map((email) => ({
          email_normalized: email,
          reason: parsed.data.reason || null,
          source: "admin",
          created_by: adminUser.id,
        })),
        { onConflict: "email_normalized", ignoreDuplicates: true },
      )
      .select("id");
    if (error) throw new ApiError(500, "CREATE_FAILED", "加入勿扰名单失败");
    const added = data?.length ?? 0;
    await writeAudit(adminUser.id, "SUPPRESSION_ADDED", "suppression_entries", undefined, {
      added,
      duplicates: result.valid.length - added + result.duplicates.length,
      invalid: result.invalid.length,
    });
    return ok(
      {
        added,
        alreadyPresent: result.valid.length - added,
        duplicateCount: result.duplicates.length,
        invalidCount: result.invalid.length,
      },
      201,
    );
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
      .from("suppression_entries")
      .delete()
      .eq("id", parsed.data.id)
      .select("email_normalized")
      .maybeSingle();
    if (error) throw new ApiError(500, "DELETE_FAILED", "删除失败");
    if (!data) throw new ApiError(404, "NOT_FOUND", "该条目不存在");
    await writeAudit(adminUser.id, "SUPPRESSION_REMOVED", "suppression_entries", parsed.data.id, {
      email: data.email_normalized,
    });
    return ok({ id: parsed.data.id });
  } catch (error) {
    return fail(error);
  }
}
