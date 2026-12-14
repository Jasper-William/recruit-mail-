import { supabaseAdmin } from "@/lib/db/supabase";

/** Write an audit event. Metadata must never contain secrets or resume text. */
export async function writeAudit(actorUserId: string | null, action: string, targetType: string, targetId?: string, metadata: Record<string, unknown> = {}) {
  try {
    await supabaseAdmin().from("audit_logs").insert({
      actor_user_id: actorUserId,
      action,
      target_type: targetType,
      target_id: targetId ?? null,
      metadata,
    });
  } catch {
    console.error("audit_write_failed", action);
  }
}
