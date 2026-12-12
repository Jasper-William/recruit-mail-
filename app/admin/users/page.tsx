import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { AdminUsersClient } from "./AdminUsersClient";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  await requirePageAdmin();
  return (
    <PageShell title="管理员管理" description="创建或停用系统账号。不开放公开注册。">
      <AdminUsersClient />
    </PageShell>
  );
}
