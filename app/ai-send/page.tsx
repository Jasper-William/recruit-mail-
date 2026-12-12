import { PageShell } from "@/components/layout/PageShell";
import { AiSendClient } from "./AiSendClient";

export const dynamic = "force-dynamic";

export default async function AiSendPage() {
  return (
    <PageShell title="智能生成并发送" description="基于岗位和候选人背景生成邮件草稿，审核后发送。AI 生成不会自动发送邮件。">
      <AiSendClient />
    </PageShell>
  );
}
