import { PageShell } from "@/components/layout/PageShell";
import { BulkSendClient } from "./BulkSendClient";

export const dynamic = "force-dynamic";

export default async function BulkSendPage() {
  return (
    <PageShell title="批量发送" description="使用固定话术，分别发送至多个候选人。此模式不调用 DeepSeek。">
      <BulkSendClient />
    </PageShell>
  );
}
