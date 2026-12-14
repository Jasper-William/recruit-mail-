"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface AdminUser { id: string; email: string; role: string; status: string; created_at: string }

export function AdminUsersClient() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch<AdminUser[]>("/api/admin/users").then(setUsers).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function createUser() {
    setError(""); setNotice(""); setBusy(true);
    try {
      await apiFetch("/api/admin/users", { method: "POST", body: JSON.stringify({ email: email.trim(), role }) });
      setEmail("");
      setNotice("邀请邮件已发送。对方点击邮件链接设置密码后即可登录；未收到可在列表里重发邀请。");
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "创建失败"); }
    finally { setBusy(false); }
  }

  async function resendInvite(user: AdminUser) {
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/users/resend-invite", { method: "POST", body: JSON.stringify({ userId: user.id }) });
      setNotice(`邀请邮件已重新发送至 ${user.email}。请提醒对方查收（包括垃圾邮件），链接有有效期，过期可再次重发。`);
    } catch (e) { setError(e instanceof Error ? e.message : "重发失败"); }
  }

  async function setStatus(user: AdminUser, status: "ACTIVE" | "DISABLED") {
    const verb = status === "DISABLED" ? "停用" : "恢复";
    if (!window.confirm(`确定${verb}账号 ${user.email} 吗？`)) return;
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/users", { method: "PATCH", body: JSON.stringify({ userId: user.id, status }) });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }

  return (
    <>
      <div className="space-y-6">
        {error && <Notice kind="error">{error}</Notice>}
        {notice && <Notice kind="success">{notice}</Notice>}
        <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
          <h2 className="text-[19px] font-semibold">创建用户</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_160px_auto]">
            <input className="field" type="email" placeholder="新用户邮箱" aria-label="新用户邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
            <select className="field" value={role} onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")} aria-label="角色">
              <option value="USER">普通用户</option><option value="ADMIN">管理员</option>
            </select>
            <button className="btn-primary" type="button" disabled={busy || !email.trim()} onClick={createUser}>{busy ? "创建中…" : "创建并邀请"}</button>
          </div>
        </div>
        <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
          <h2 className="text-[19px] font-semibold">用户列表</h2>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead><tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
                <th className="py-3 pr-4 font-medium">邮箱</th><th className="py-3 pr-4 font-medium">角色</th>
                <th className="py-3 pr-4 font-medium">状态</th><th className="py-3 pr-4 font-medium">创建时间</th><th className="py-3 font-medium">操作</th>
              </tr></thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-white/70 dark:border-white/15">
                    <td className="py-3.5 pr-4"><a className="underline" href={`/admin/users/${u.id}`}>{u.email}</a></td>
                    <td className="py-3.5 pr-4">{u.role === "ADMIN" ? "管理员" : "普通用户"}</td>
                    <td className="py-3.5 pr-4 font-medium">{{ INVITED: "已邀请（待激活）", ACTIVE: "正常", DISABLED: "已停用" }[u.status] || u.status}</td>
                    <td className="py-3.5 pr-4 whitespace-nowrap">{new Date(u.created_at).toLocaleString("zh-CN")}</td>
                    <td className="py-3.5">
                      <span className="flex flex-wrap gap-2">
                        {u.status === "INVITED" && (
                          <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => resendInvite(u)}>重发邀请</button>
                        )}
                        {u.status === "DISABLED"
                          ? <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => setStatus(u, "ACTIVE")}>恢复</button>
                          : <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => setStatus(u, "DISABLED")}>停用</button>}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {users.length === 0 && !error && <p className="py-10 text-center text-[#6e6e73] dark:text-[#b8b8c0]">暂无用户，或正在加载…</p>}
          </div>
        </div>
      </div>
    </>
  );
}
