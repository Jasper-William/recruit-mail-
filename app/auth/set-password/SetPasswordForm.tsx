"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Notice } from "@/components/layout/Notice";

const STEPS = [
  { title: "设置密码", text: "为你的账号设置一个专属密码" },
  { title: "连接发件邮箱", text: "授权你自己的 Outlook、Gmail 或 SMTP 邮箱" },
  { title: "开始使用", text: "批量发送，或用 AI 生成草稿后人工发送" },
];

export function SetPasswordForm({ email }: { email: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [succeeded, setSucceeded] = useState(false);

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
      setSucceeded(true);
      setTimeout(() => {
        router.push("/");
        router.refresh();
      }, 1400);
    } catch (err) {
      setError(err instanceof Error ? err.message : "账号激活失败，请联系管理员。");
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[520px] rounded-[36px] px-6 py-10 sm:px-10 sm:py-12">
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 flex-none object-contain" />
          <p className="mt-4 text-[15px] font-semibold tracking-wide">Link-HR 邮件工作平台</p>
          <p className="mt-2 text-[14px] font-medium text-[#42424a] dark:text-[#e8e8ec]">欢迎加入 Link-HR 工作台 V1.1！</p>
          <h1 className="mt-3 text-[26px] font-semibold leading-snug">你被邀请加入 Recruit Mail</h1>
          <p className="mt-3 max-w-[420px] text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
            Recruit Mail 是为招聘顾问准备的邮件工作台：用固定话术批量发送招聘邮件，
            或基于 JD / 简历由 AI 生成个性化草稿，审核后再由你亲自发送。
          </p>
          <p className="mt-4 max-w-full break-all rounded-full bg-white/60 dark:bg-white/10 px-4 py-1.5 text-[14px] text-[#42424a] dark:text-[#e8e8ec]">
            被邀请邮箱：<span className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7]">{email}</span>
          </p>
        </div>

        <ol className="mt-8 grid gap-3 text-left sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <li key={step.title} className="rounded-3xl bg-white/55 dark:bg-white/10 px-4 py-4">
              <p className="text-[13px] font-semibold text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">第 {i + 1} 步</p>
              <p className="mt-1 text-[15px] font-semibold">{step.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">{step.text}</p>
            </li>
          ))}
        </ol>

        {succeeded ? (
          <div className="mt-9" aria-live="polite">
            <Notice kind="success">激活成功，欢迎加入 Link-HR 工作台 V1.1，正在进入首页…</Notice>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="mt-9 space-y-4">
            <label className="block text-[14px] font-medium">设置密码
              <input className="field mt-2" type="password" required autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="至少 10 个字符" />
            </label>
            <label className="block text-[14px] font-medium">确认密码
              <input className="field mt-2" type="password" required autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} placeholder="再次输入密码" />
            </label>
            <p className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">密码至少 10 个字符，建议使用与其他网站不同的密码。设置完成后即可用邮箱和密码登录。</p>
            {error && <Notice kind="error">{error}</Notice>}
            <button className="btn-primary w-full" type="submit" disabled={loading}>{loading ? "激活中…" : "接受邀请并激活账号"}</button>
          </form>
        )}
      </section>
    </main>
  );
}
