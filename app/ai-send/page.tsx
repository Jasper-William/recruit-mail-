import { PageShell } from "@/components/layout/PageShell";
import { AiSendClient } from "./AiSendClient";

export const dynamic = "force-dynamic";

export default async function AiSendPage({
  searchParams,
}: {
  searchParams: Promise<{ candidateEmail?: string; candidateName?: string }>;
}) {
  const params = await searchParams;
  // Prefill from the candidate detail page ("用 AI 起草"); values stay
  // editable and nothing is generated or sent automatically.
  const initialCandidateEmail = (params.candidateEmail ?? "").trim().slice(0, 254);
  const initialCandidateName = (params.candidateName ?? "").trim().slice(0, 120);
  return (
    <PageShell title="智能生成并发送" description="基于岗位和候选人背景生成邮件草稿，审核后发送。AI 生成不会自动发送邮件。">
      <AiSendClient initialCandidateEmail={initialCandidateEmail} initialCandidateName={initialCandidateName} />
    </PageShell>
  );
}
