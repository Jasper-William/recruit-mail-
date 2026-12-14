"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/layout/Notice";

export function LoginForm({ disabledNotice = false }: { disabledNotice?: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!configured) { setError("登录服务尚未配置，请联系管理员完成 Supabase 配置。"); return; }
    setLoading(true);
    // Server-side login: usernames may repeat, so the server resolves
    // same-name accounts and distinguishes them by password, then sets
    // the session cookies.
    let okLogin = false;
    let message = "用户名/邮箱或密码不正确，或账号已被停用。";
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      const body = await res.json().catch(() => null);
      okLogin = res.ok && body?.success === true;
      if (!okLogin && body?.error?.message) message = body.error.message;
    } catch { /* network failure: generic message below */ }
    setLoading(false);
    if (!okLogin) { setError(message); return; }
    router.push("/");
    router.refresh();
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[440px] rounded-[36px] px-9 py-12">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 flex-none object-contain" />
          <h1 className="mt-5 text-[26px] font-semibold">登录 Link-HR</h1>
          <p className="mt-2 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">使用管理员创建的用户名登录。</p>
        </div>
        {disabledNotice && (
          <div className="mt-7"><Notice kind="error">账号已被停用，请联系管理员处理后再登录。</Notice></div>
        )}
        <form onSubmit={onSubmit} className="mt-9 space-y-4">
          <label className="block text-[14px] font-medium">用户名
            <input className="field mt-2" type="text" required autoComplete="username" value={identifier} onChange={(e) => setIdentifier(e.target.value)} placeholder="请输入用户名" />
          </label>
          <label className="block text-[14px] font-medium">密码
            <input className="field mt-2" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="请输入密码" />
          </label>
          {error && <Notice kind="error">{error}</Notice>}
          {!configured && <Notice kind="info">当前环境尚未配置 Supabase Auth，登录功能将在配置完成后启用。</Notice>}
          <button className="btn-primary w-full" type="submit" disabled={loading}>{loading ? "登录中…" : "登录"}</button>
        </form>
      </section>
    </main>
  );
}
