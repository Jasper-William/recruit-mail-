import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { AdminNav } from "../AdminNav";
import { SuppressionClient } from "./SuppressionClient";

export const dynamic = "force-dynamic";

export default async function AdminSuppressionPage() {
  await requirePageAdmin();
  return (
    <PageShell title="勿扰名单" description="统一维护退订与投诉邮箱，发送时自动跳过。">
      <div className="space-y-6">
        <AdminNav active="/admin/suppression" />
        <SuppressionClient />
      </div>
    </PageShell>
  );
}
