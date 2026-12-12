"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Notice } from "@/components/layout/Notice";

export function SetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (password.length < 10) { setError("密码至少需要 10 个字符。"); return; }
    if (password !== confirm) { setError("两次输入的密码不一致。"); return; }
    setLoading(true);
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) throw new Error("设置密码失败，邀请链接可能已过期，请联系管理员重新邀请。");
      const res = await fetch("/api/auth/activate", { method: "POST" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error?.message || "账号激活失败，请联系管理员。");
      router.push("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "账号激活失败，请联系管理员。");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[440px] rounded-[36px] px-9 py-12">
        <div className="flex flex-col items-center text-center">
          <span className="logo-orb" aria-hidden />
          <h1 className="mt-5 text-[26px] font-semibold">设置密码并激活账号</h1>
          <p className="mt-2 text-[15px] text-[#6e6e73]">这是你第一次登录 Recruit Mail，请设置自己的密码。</p>
        </div>
        <form onSubmit={onSubmit} className="mt-9 space-y-4">
          <label className="block text-[14px] font-medium">新密码
            <input className="field mt-2" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 10 个字符" />
          </label>
          <label className="block text-[14px] font-medium">确认密码
            <input className="field mt-2" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="再次输入密码" />
          </label>
          {error && <Notice kind="error">{error}</Notice>}
          <button className="btn-primary w-full" type="submit" disabled={loading}>{loading ? "激活中…" : "设置密码并进入"}</button>
        </form>
      </section>
    </main>
  );
}
