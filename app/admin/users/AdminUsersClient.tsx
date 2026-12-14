"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface AdminUser {
  id: string; email: string; username?: string | null; display_name?: string | null;
  role: string; status: string; created_at: string;
}
interface CreatedAccount { id: string; username: string; displayName: string; initialPassword: string }

export function AdminUsersClient() {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // V2 username account creation (primary path)
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [accountRole, setAccountRole] = useState<"USER" | "ADMIN">("USER");
  const [creatingAccount, setCreatingAccount] = useState(false);
  const [created, setCreated] = useState<CreatedAccount | null>(null);
  const [copied, setCopied] = useState(false);

  // Legacy email invite (secondary path)
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch<AdminUser[]>("/api/admin/users").then(setUsers).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function createAccount() {
    const name = username.trim().toLowerCase();
    setError(""); setNotice("");
    if (!/^[a-z][a-z0-9_.-]{2,31}$/.test(name)) {
      setError("用户名须以字母开头，3-32 位小写字母/数字/._-（大写会自动转小写）");
      return;
    }
    setCreatingAccount(true);
    try {
      const account = await apiFetch<CreatedAccount>("/api/admin/accounts", {
        method: "POST",
        body: JSON.stringify({ username: name, displayName: displayName.trim() || name, role: accountRole }),
      });
      setCreated(account);
      setCopied(false);
      setUsername(""); setDisplayName("");
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "创建账号失败"); }
    finally { setCreatingAccount(false); }
  }

  async function copyPassword() {
    if (!created) return;
    try {
      await navigator.clipboard.writeText(created.initialPassword);
      setCopied(true);
    } catch {
      setError("复制失败，请手动选中初始密码复制。");
    }
  }

  function closeCreated() {
    if (!window.confirm("关闭后初始密码将不再显示，确定已经保存了吗？")) return;
    setCreated(null);
    setCopied(false);
    setNotice("账号已创建。对方用用户名和初始密码登录，首次登录会强制改密。");
  }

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
    const label = user.username || user.email;
    const verb = status === "DISABLED" ? "停用" : "恢复";
    if (!window.confirm(`确定${verb}账号 ${label} 吗？`)) return;
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/users", { method: "PATCH", body: JSON.stringify({ userId: user.id, status }) });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}

      <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
        <h2 className="text-[19px] font-semibold">创建用户名账号</h2>
        <p className="mt-2 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
          V2 账号方式：用户名可以重复，同名账号靠各自的密码区分登录；系统随机生成初始密码，对方首次登录强制改密。
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_160px_auto]">
          <input className="field" placeholder="用户名，如 calloway" aria-label="用户名" autoComplete="off"
            value={username} onChange={(e) => setUsername(e.target.value)} />
          <input className="field" placeholder="显示名（留空用用户名）" aria-label="显示名"
            value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          <select className="field" value={accountRole} onChange={(e) => setAccountRole(e.target.value as "USER" | "ADMIN")} aria-label="账号角色">
            <option value="USER">普通用户</option><option value="ADMIN">管理员</option>
          </select>
          <button className="btn-primary" type="button" disabled={creatingAccount || !username.trim()} onClick={createAccount}>
            {creatingAccount ? "创建中…" : "创建账号"}
          </button>
        </div>

        {created && (
          <div className="mt-6 rounded-[24px] border border-amber-400/60 bg-amber-50/80 px-5 py-5 dark:border-amber-300/40 dark:bg-amber-400/10" role="alert">
            <p className="font-semibold">账号 {created.username} 已创建，请立即保存初始密码</p>
            <p className="mt-1 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
              初始密码只显示这一次，关闭后不再显示，系统也不保存明文。把用户名和初始密码交给对方，首次登录会强制改密。
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <input className="field max-w-[320px] font-mono" readOnly aria-label="初始密码"
                value={created.initialPassword} onFocus={(e) => e.target.select()} />
              <button className="btn-primary" type="button" onClick={copyPassword}>{copied ? "已复制" : "复制初始密码"}</button>
              <button className="btn-ghost" type="button" onClick={closeCreated}>我已保存，关闭</button>
            </div>
          </div>
        )}
      </div>

      <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
        <h2 className="text-[19px] font-semibold">邮箱邀请（旧方式）</h2>
        <p className="mt-2 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">V1 邀请方式，保留兼容；新账号建议用上面的用户名创建。</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_160px_auto]">
          <input className="field" type="email" placeholder="新用户邮箱" aria-label="新用户邮箱" value={email} onChange={(e) => setEmail(e.target.value)} />
          <select className="field" value={role} onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")} aria-label="角色">
            <option value="USER">普通用户</option><option value="ADMIN">管理员</option>
          </select>
          <button className="btn-ghost" type="button" disabled={busy || !email.trim()} onClick={createUser}>{busy ? "创建中…" : "创建并邀请"}</button>
        </div>
      </div>

      <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
        <h2 className="text-[19px] font-semibold">用户列表</h2>
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-[14px]">
            <thead><tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
              <th className="py-3 pr-4 font-medium">账号</th><th className="py-3 pr-4 font-medium">角色</th>
              <th className="py-3 pr-4 font-medium">状态</th><th className="py-3 pr-4 font-medium">创建时间</th><th className="py-3 font-medium">操作</th>
            </tr></thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id} className="border-b border-white/70 dark:border-white/15">
                  <td className="py-3.5 pr-4">
                    <a className="underline" href={`/admin/users/${u.id}`}>{u.username || u.email}</a>
                    {u.username && u.display_name && <span className="ml-2 text-[#6e6e73] dark:text-[#b8b8c0]">{u.display_name}</span>}
                  </td>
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
  );
}
