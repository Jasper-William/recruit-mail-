"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/layout/Notice";

export function ChangePasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (password.length < 10) { setError("新密码至少 10 位"); return; }
    if (password !== confirm) { setError("两次输入的密码不一致"); return; }
    setLoading(true); setError("");
    const res = await fetch("/api/auth/change-password", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (!res.ok) { setError(data?.error?.message || "修改失败，请重试"); return; }
    router.push("/"); router.refresh();
  }
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[440px] rounded-[36px] px-9 py-12">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 object-contain" />
          <h1 className="mt-5 text-[26px] font-semibold">设置新密码</h1>
          <p className="mt-2 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">首次登录，请修改管理员给您的初始密码。</p>
        </div>
        <form onSubmit={onSubmit} className="mt-9 space-y-4">
          <label className="block text-[14px] font-medium">新密码
            <input className="field mt-2" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 10 位" />
          </label>
          <label className="block text-[14px] font-medium">确认新密码
            <input className="field mt-2" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="再次输入新密码" />
          </label>
          {error && <Notice kind="error">{error}</Notice>}
          <button className="btn-primary w-full" type="submit" disabled={loading}>{loading ? "保存中…" : "保存并进入工作台"}</button>
        </form>
      </section>
    </main>
  );
}
