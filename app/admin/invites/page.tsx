import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";
import { requirePageAdmin } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { auditActionLabel } from "@/lib/admin/analytics";
import { AdminNav } from "../AdminNav";
import { BulkInviteClient } from "./BulkInviteClient";

export const dynamic = "force-dynamic";

const INVITE_ACTIONS = [
  "USER_CREATED",
  "USER_INVITED",
  "USERS_BULK_INVITED",
  "USER_INVITE_RESENT",
  "USER_INVITE_LINK_GENERATED",
  "USER_ACTIVATED",
];

export default async function AdminInvitesPage() {
  await requirePageAdmin();
  const admin = supabaseAdmin();
  const [{ data: pending }, { data: records }] = await Promise.all([
    admin
      .from("profiles")
      .select("id,email,role,created_at")
      .eq("status", "INVITED")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("audit_logs")
      .select("id,action,target_id,metadata,created_at")
      .in("action", INVITE_ACTIONS)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const targetIds = [...new Set((records ?? []).map((r) => r.target_id).filter(Boolean))] as string[];
  const { data: targets } = targetIds.length
    ? await admin.from("profiles").select("id,email").in("id", targetIds)
    : { data: [] as Array<{ id: string; email: string }> };
  const emailById = new Map((targets ?? []).map((t) => [t.id, t.email]));

  return (
    <PageShell title="邀请管理" description="批量邀请同事，并查看邀请与激活记录。">
      <div className="space-y-6">
        <AdminNav active="/admin/invites" />
        <BulkInviteClient />

        <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
          <h2 className="text-[19px] font-semibold">待激活（{pending?.length ?? 0}）</h2>
          {(pending ?? []).length === 0 && (
            <p className="text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">没有待激活账号。</p>
          )}
          {(pending ?? []).map((p) => (
            <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/55 dark:bg-white/10 px-5 py-4">
              <div>
                <p className="font-semibold">{p.email}</p>
                <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                  {p.role === "ADMIN" ? "管理员" : "普通用户"} · 邀请于{" "}
                  {new Date(p.created_at).toLocaleString("zh-CN")}
                </p>
              </div>
              <Link className="btn-ghost !px-4 !py-2 text-[14px]" href={`/admin/users/${p.id}`}>
                查看详情 / 重发
              </Link>
            </div>
          ))}
        </div>

        <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
          <h2 className="text-[19px] font-semibold">邀请记录</h2>
          {(records ?? []).length === 0 && (
            <p className="text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无邀请记录。</p>
          )}
          {(records ?? []).map((r) => (
            <div key={r.id} className="flex flex-wrap justify-between gap-2 rounded-2xl bg-white/55 dark:bg-white/10 px-4 py-3 text-[14px]">
              <span>
                {auditActionLabel(r.action)}
                {r.target_id && emailById.get(r.target_id)
                  ? ` · ${emailById.get(r.target_id)}`
                  : ""}
              </span>
              <span className="text-[#6e6e73] dark:text-[#b8b8c0]">
                {new Date(r.created_at).toLocaleString("zh-CN")}
              </span>
            </div>
          ))}
        </div>
      </div>
    </PageShell>
  );
}
