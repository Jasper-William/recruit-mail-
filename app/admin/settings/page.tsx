import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { AdminNav } from "../AdminNav";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function AdminSettingsPage() {
  await requirePageAdmin();
  return (
    <PageShell title="系统设置" description="调整每位用户的发送与 AI 生成限额。">
      <div className="space-y-6">
        <AdminNav active="/admin/settings" />
        <SettingsClient />
      </div>
    </PageShell>
  );
}
