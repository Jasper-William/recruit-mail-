import { PageShell } from "@/components/layout/PageShell";
import { HistoryClient } from "./HistoryClient";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  return (
    <PageShell title="邮件历史" description="“服务商已接受”表示服务商接受了发送请求，不代表邮件已送达。">
      <HistoryClient />
    </PageShell>
  );
}
