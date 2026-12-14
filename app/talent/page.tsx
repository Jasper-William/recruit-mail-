import { PageShell } from "@/components/layout/PageShell";
import { TalentClient } from "./TalentClient";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <PageShell title="AI 寻访" description="手动触发搜索。结果需人工审核，不会自动建档或联系候选人。">
      <TalentClient />
    </PageShell>
  );
}
