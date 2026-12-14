import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { writeAudit } from "@/lib/audit";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { parseEmailContacts } from "@/lib/v2/candidates";

export const runtime = "nodejs";
const schema = z.object({ text: z.string().min(1).max(100_000) });

/** Manual import of email contacts pasted by a consultant. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const orgId = await requireOrganizationId(user.id);
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", "请粘贴联系人（每行一个）");
    const { rows, invalid, duplicates } = parseEmailContacts(parsed.data.text);
    if (rows.length > 1000) throw new ApiError(400, "TOO_MANY", "单次最多导入 1000 位联系人");
    let inserted = 0;
    if (rows.length) {
      const { data, error } = await supabaseAdmin().from("candidates")
        .upsert(rows.map((r) => ({
          organization_id: orgId, full_name: r.fullName, email: r.email,
          source: "EMAIL_CONTACT_IMPORT", created_by: user.id,
        })), { onConflict: "organization_id,email", ignoreDuplicates: true })
        .select("id");
      if (error) throw new ApiError(503, "V2_NOT_READY", "候选人库尚未就绪（迁移 0007 未执行）");
      inserted = data?.length ?? 0;
    }
    await writeAudit(user.id, "CANDIDATES_IMPORTED", "candidate", undefined,
      { inserted, invalid, duplicates });
    return ok({ inserted, skippedExisting: rows.length - inserted, invalid, duplicates });
  } catch (error) { return fail(error); }
}
