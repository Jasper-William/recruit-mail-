import Link from "next/link";
import { notFound } from "next/navigation";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { CandidateDetailClient } from "./CandidateDetailClient";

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
  return (
    <PageShell title={c.full_name} description={[c.current_title, c.current_company].filter(Boolean).join(" · ") || "候选人详情"}>
      <div className="glass rounded-[32px] p-7 text-left">
        <dl className="grid gap-4 text-[15px] sm:grid-cols-2">
          <div><dt className="text-[#6e6e73]">邮箱</dt><dd className="mt-1 font-medium">{c.email || "—"}</dd></div>
          <div><dt className="text-[#6e6e73]">电话</dt><dd className="mt-1 font-medium">{c.phone || "—"}</dd></div>
          <div><dt className="text-[#6e6e73]">城市</dt><dd className="mt-1 font-medium">{c.location || "—"}</dd></div>
          <div><dt className="text-[#6e6e73]">来源</dt><dd className="mt-1 font-medium">{c.source}</dd></div>
        </dl>
        {c.summary && <p className="mt-6 whitespace-pre-wrap leading-relaxed">{c.summary}</p>}
        <CandidateDetailClient id={c.id} status={c.status} email={c.email} />
        <Link href="/candidates" className="mt-6 inline-block font-semibold">← 返回候选人库</Link>
      </div>
    </PageShell>
  );
}
