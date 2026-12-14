import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { AdminNav } from "../AdminNav";
import { AnnouncementsClient } from "./AnnouncementsClient";

export const dynamic = "force-dynamic";

export default async function AdminAnnouncementsPage() {
  await requirePageAdmin();
  return (
    <PageShell title="系统公告" description="发布后登录用户在首页可见，可随时停用。">
      <div className="space-y-6">
        <AdminNav active="/admin/announcements" />
        <AnnouncementsClient />
      </div>
    </PageShell>
  );
}
