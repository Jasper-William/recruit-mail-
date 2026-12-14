import Link from "next/link";
import { candidateSourceLabel } from "@/lib/email/labels";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { CandidateCvList, CandidateDetailClient, type CandidateCvItem } from "./CandidateDetailClient";
import { canDownloadCv, type CvScanStatus } from "@/lib/v2/cv";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePageUser();
  const { id } = await params;
  const admin = supabaseAdmin();
  const { data: member } = await admin.from("organization_members")
    .select("organization_id").eq("user_id", user.id).eq("status", "ACTIVE").limit(1).maybeSingle();
  if (!member) notFound();
  const { data: c } = await admin.from("candidates").select("*")
    .eq("id", id).eq("organization_id", member.organization_id).maybeSingle();
  if (!c) notFound();
  const { data: cvRows, error: cvError } = await admin.from("candidate_cvs")
    .select("id,filename,source_url,storage_path,size_bytes,scan_status,scan_detail,expires_at,created_at")
    .eq("organization_id", member.organization_id).eq("candidate_id", id)
    .order("created_at", { ascending: false }).limit(100);
  const cvs: CandidateCvItem[] = (cvRows ?? []).map((cv) => {
    const check = canDownloadCv({
      scan_status: cv.scan_status as CvScanStatus,
      expires_at: cv.expires_at as string,
      storage_path: cv.storage_path as string | null,
    });
    return {
      id: cv.id, filename: cv.filename, source_url: cv.source_url,
      size_bytes: cv.size_bytes, scan_status: cv.scan_status as CvScanStatus,
      scan_detail: cv.scan_detail, expires_at: cv.expires_at,
      created_at: cv.created_at, downloadable: check.ok, downloadReason: check.reason,
    };
  });
  const cvsError = cvError ? "CV 库尚未就绪（迁移 0008 未执行），暂无法显示原始 CV。" : "";
  return (
    <PageShell title={c.full_name} description={[c.current_title, c.current_company].filter(Boolean).join(" · ") || "候选人详情"}>
      <div className="glass rounded-[32px] p-7 text-left">
        <dl className="grid gap-4 text-[15px] sm:grid-cols-2">
          <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">邮箱</dt><dd className="mt-1 font-medium">{c.email || "—"}</dd></div>
          <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">电话</dt><dd className="mt-1 font-medium">{c.phone || "—"}</dd></div>
          <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">城市</dt><dd className="mt-1 font-medium">{c.location || "—"}</dd></div>
          <div><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">来源</dt><dd className="mt-1 font-medium">{candidateSourceLabel(c.source)}</dd></div>
        </dl>
        <CandidateDetailClient id={c.id} status={c.status} email={c.email} name={c.full_name}
          currentTitle={c.current_title} currentCompany={c.current_company} summary={c.summary} />
        <CandidateCvList candidateId={c.id} cvs={cvs} cvsError={cvsError} />
        <Link href="/candidates" className="mt-6 inline-block font-semibold">← 返回候选人库</Link>
      </div>
    </PageShell>
  );
}
