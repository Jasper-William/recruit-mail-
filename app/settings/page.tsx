import { PageShell } from "@/components/layout/PageShell";
import { requirePageUserWithMailbox } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { SettingsClient } from "./SettingsClient";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const { user } = await requirePageUserWithMailbox();
  const admin = supabaseAdmin();
  const [orgRes, accountsRes] = await Promise.all([
    user.organization_id
      ? admin.from("organizations").select("name").eq("id", user.organization_id).maybeSingle()
      : admin.from("organization_members").select("organizations(name)")
          .eq("user_id", user.id).eq("status", "ACTIVE").limit(1).maybeSingle(),
    admin.from("email_accounts")
      .select("email_address,provider,connection_status,is_default")
      .eq("user_id", user.id).order("is_default", { ascending: false }),
  ]);
  const orgData = orgRes.data as { name?: string; organizations?: { name?: string } | { name?: string }[] } | null;
  const orgName = orgData?.name
    || (Array.isArray(orgData?.organizations) ? orgData.organizations[0]?.name : orgData?.organizations?.name)
    || "邻客咨询";
  return (
    <PageShell title="个人设置" description="管理你的名字、头像与密码">
      <SettingsClient
        displayName={user.display_name || ""}
        avatarUrl={user.avatar_url || null}
        username={user.username || user.email}
        role={user.role === "ADMIN" ? "管理员" : "招聘顾问"}
        organization={orgName}
        emailAccounts={(accountsRes.data || []).map((a: Record<string, unknown>) => ({
          email: String(a.email_address), provider: String(a.provider),
          status: String(a.connection_status), isDefault: Boolean(a.is_default),
        }))}
      />
    </PageShell>
  );
}
