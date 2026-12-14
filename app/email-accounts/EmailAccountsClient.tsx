"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { providerLabel } from "@/lib/email/labels";
import { useSearchParams } from "next/navigation";
import { Notice } from "@/components/layout/Notice";
import { apiFetch, type EmailAccount } from "@/components/ui/client-api";

export function EmailAccountsClient() {
  return (
    <Suspense>
      <EmailAccountsInner />
    </Suspense>
  );
}

function EmailAccountsInner() {
  const searchParams = useSearchParams();
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [error, setError] = useState(
    searchParams.get("error") === "outlook_developing"
      ? "功能正在开发中..."
      : searchParams.get("error")
        ? "邮箱连接未完成，请重试。"
        : "",
  );
  const [notice, setNotice] = useState(searchParams.get("connected") ? "邮箱连接成功。" : "");
  const [smtp, setSmtp] = useState({ emailAddress: "", host: "", port: 587, secure: false, username: "", password: "" });
  const [busy, setBusy] = useState(false);

  // OAuth requires a full-page navigation to the provider, not client routing.
  function startOAuth(provider: "microsoft" | "google") {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = `/api/email-accounts/oauth/${provider}`;
  }

  const load = useCallback(() => {
    apiFetch<EmailAccount[]>("/api/email-accounts").then(setAccounts).catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function connectSmtp() {
    setError(""); setNotice(""); setBusy(true);
    try {
      await apiFetch("/api/email-accounts", { method: "POST", body: JSON.stringify({ provider: "SMTP", ...smtp }) });
      setSmtp({ emailAddress: "", host: "", port: 587, secure: false, username: "", password: "" });
      setNotice("SMTP 邮箱连接成功，密码已加密保存，不会回显。");
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "连接失败"); }
    finally { setBusy(false); }
  }

  async function act(id: string, action: "default" | "disconnect") {
    setError(""); setNotice("");
    if (action === "disconnect" && !window.confirm("确定解除绑定此邮箱吗？之后将无法用它发送邮件。")) return;
    try {
      await apiFetch(`/api/email-accounts/${id}`, { method: "POST", body: JSON.stringify({ action }) });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }

  const statusText = (a: EmailAccount) =>
    a.connection_status === "CONNECTED" ? "已连接" : a.connection_status === "REAUTH_REQUIRED" ? "授权失效，需重新连接" : "连接异常";

  return (
    <>
      <div className="space-y-6">
        {error && <Notice kind="error">{error}</Notice>}
        {notice && <Notice kind="success">{notice}</Notice>}

        {accounts.length > 0 && (
          <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
            <h2 className="text-[19px] font-semibold">已连接的邮箱</h2>
            {accounts.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/55 dark:bg-white/10 px-5 py-4">
                <div>
                  <p className="font-semibold">{a.email_address}{a.is_default && <span className="ml-2 rounded-full bg-[#1d1d1f] dark:bg-[#f5f5f7] dark:text-[#1d1d1f] px-2.5 py-0.5 text-[12px] text-white">默认</span>}</p>
                  <p className="mt-1 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">{providerLabel(a.provider)} · {statusText(a)}{a.last_verified_at ? ` · 最近验证 ${new Date(a.last_verified_at).toLocaleString("zh-CN")}` : ""}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {a.connection_status !== "CONNECTED" && (
                    <button className="btn-primary !px-4 !py-2 text-[14px]" type="button"
                      onClick={() => {
                        // Outlook stays a developing placeholder (owner
                        // decision); other expired mailboxes reconnect
                        // through the Gmail authorization flow.
                        if (a.provider === "OUTLOOK") { setNotice(""); setError("功能正在开发中..."); return; }
                        startOAuth("google");
                      }}>重新连接</button>
                  )}
                  {!a.is_default && a.connection_status === "CONNECTED" && (
                    <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => act(a.id, "default")}>设为默认</button>
                  )}
                  <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => act(a.id, "disconnect")}>解除绑定</button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="grid gap-6 md:grid-cols-2">
          <div className="glass rounded-[36px] px-8 py-9">
            <h2 className="text-[20px] font-semibold">Outlook / Microsoft 365</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">通过 Microsoft 官方授权连接，仅申请发送邮件所需的最小权限。</p>
            <button className="btn-primary mt-6" type="button" onClick={() => { setNotice(""); setError("功能正在开发中..."); }}>连接 Outlook</button>
          </div>
          <div className="glass rounded-[36px] px-8 py-9">
            <h2 className="text-[20px] font-semibold">Gmail / Google Workspace</h2>
            <p className="mt-2 text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">通过 Google 官方授权连接，仅申请发送邮件权限，不读取你的收件箱。</p>
            <button className="btn-primary mt-6" type="button" onClick={() => startOAuth("google")}>连接 Gmail</button>
          </div>
        </div>

        <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
          <h2 className="text-[20px] font-semibold">其他 SMTP 邮箱</h2>
          <p className="mt-2 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">请使用邮箱服务商提供的应用密码。系统会先测试连接，成功后才加密保存。</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <label className="block text-[15px] font-semibold">邮箱地址
              <input className="field mt-2" type="email" value={smtp.emailAddress} onChange={(e) => setSmtp({ ...smtp, emailAddress: e.target.value })} />
            </label>
            <label className="block text-[15px] font-semibold">SMTP 服务器
              <input className="field mt-2" value={smtp.host} onChange={(e) => setSmtp({ ...smtp, host: e.target.value })} placeholder="smtp.example.com" />
            </label>
            <label className="block text-[15px] font-semibold">端口
              <input className="field mt-2" type="number" value={smtp.port} onChange={(e) => setSmtp({ ...smtp, port: Number(e.target.value) })} />
            </label>
            <label className="block text-[15px] font-semibold">用户名
              <input className="field mt-2" value={smtp.username} onChange={(e) => setSmtp({ ...smtp, username: e.target.value })} />
            </label>
            <label className="block text-[15px] font-semibold">应用密码 / SMTP 密码
              <input className="field mt-2" type="password" autoComplete="new-password" value={smtp.password} onChange={(e) => setSmtp({ ...smtp, password: e.target.value })} />
            </label>
            <label className="flex items-center gap-3 pt-8 text-[15px]">
              <input type="checkbox" className="h-4 w-4" checked={smtp.secure} onChange={(e) => setSmtp({ ...smtp, secure: e.target.checked })} />
              使用 SSL/TLS（通常为 465 端口）
            </label>
          </div>
          <button className="btn-primary mt-7" type="button" disabled={busy} onClick={connectSmtp}>
            {busy ? "正在测试连接…" : "测试并连接"}
          </button>
        </div>
      </div>
    </>
  );
}
