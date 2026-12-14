import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { fail, ok } from "@/lib/utils/api";
import { requireOrganizationId } from "@/lib/v2/org";
import { canDownloadCv, type CvScanStatus } from "@/lib/v2/cv";
import { CV_COLS, getOwnCandidate, v2Phase2NotReady } from "@/lib/v2/talent-server";

export const runtime = "nodejs";

/** CV files for one candidate in the caller's organization. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const orgId = await requireOrganizationId(user.id);
    const candidateId = (await ctx.params).id;
    await getOwnCandidate(orgId, candidateId);
    const { data, error } = await supabaseAdmin().from("candidate_cvs")
      .select(CV_COLS)
      .eq("organization_id", orgId).eq("candidate_id", candidateId)
      .order("created_at", { ascending: false }).limit(100);
    if (error) throw v2Phase2NotReady();
    const items = (data ?? []).map((cv) => {
      const check = canDownloadCv({
        scan_status: cv.scan_status as CvScanStatus,
        expires_at: cv.expires_at as string,
        storage_path: cv.storage_path as string | null,
      });
      // Never expose the raw storage path to the client.
      const rest = { ...(cv as Record<string, unknown>) };
      delete rest.storage_path;
      return { ...rest, downloadable: check.ok, downloadReason: check.reason };
    });
    return ok(items);
  } catch (error) { return fail(error); }
}
