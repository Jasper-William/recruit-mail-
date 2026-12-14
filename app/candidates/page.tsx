import { PageShell } from "@/components/layout/PageShell";
import { CandidatesClient } from "./CandidatesClient";
export const dynamic = "force-dynamic";
export default function Page() {
  return (
    <PageShell title="候选人库" description="同公司顾问共享。手动添加，或导入邮件联系人。">
      <CandidatesClient />
    </PageShell>
  );
}
