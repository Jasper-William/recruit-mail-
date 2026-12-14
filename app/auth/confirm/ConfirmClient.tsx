"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createBrowserClient } from "@supabase/ssr";
import { Notice } from "@/components/layout/Notice";

export type ConfirmOtpType = "magiclink" | "invite" | "recovery" | "email";

/**
 * Renders the invite confirmation immediately; the one-time token is
 * verified only on an explicit click, so email link scanners that
 * prefetch this page cannot burn it. On success the session cookie is
 * set by verifyOtp and the INVITED user continues to set a password.
 */
export function ConfirmClient({
  tokenHash,
  type,
}: {
  tokenHash: string;
  type: ConfirmOtpType | null;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(!tokenHash || !type);

  async function onConfirm() {
    if (!tokenHash || !type || loading) return;
    setLoading(true);
    try {
      const supabase = createBrowserClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      );
      const { error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) throw error;
      router.push("/auth/set-password");
      router.refresh();
    } catch {
      setFailed(true);
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[480px] rounded-[36px] px-6 py-10 text-center sm:px-10 sm:py-12">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 flex-none object-contain" />
          <p className="mt-4 text-[15px] font-semibold tracking-wide">Link-HR 邮件工作平台</p>
          <p className="mt-2 text-[14px] font-medium text-[#42424a] dark:text-[#e8e8ec]">欢迎加入 Link-HR 工作台 V1.1！</p>
          {failed ? (
            <>
              <h1 className="mt-3 text-[26px] font-semibold leading-snug">邀请链接无效或已过期</h1>
              <p className="mt-3 max-w-[400px] text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
                这个邀请链接已经失效，可能是链接过期、已被使用，或地址复制不完整。
                请联系邀请你的管理员，在用户管理中为你重新发送邀请邮件。
              </p>
            </>
          ) : (
            <>
              <h1 className="mt-3 text-[26px] font-semibold leading-snug">你被邀请加入 Recruit Mail</h1>
              <p className="mt-3 max-w-[400px] text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
                点击下方按钮继续，设置你的专属密码后即可开始使用。
                链接有时效，请尽快完成。
              </p>
            </>
          )}
        </div>
        <div className="mt-9 space-y-3">
          {failed ? (
            <>
              <Notice kind="error">链接无效或已过期，请联系管理员重新发送邀请。</Notice>
              <Link className="btn-primary block w-full text-center" href="/login">已有账号，去登录</Link>
            </>
          ) : (
            <button className="btn-primary w-full" type="button" onClick={onConfirm} disabled={loading}>
              {loading ? "正在验证…" : "开始使用"}
            </button>
          )}
          <p className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">Recruit Mail 仅限管理员邀请的账号使用，不开放公开注册。</p>
        </div>
      </section>
    </main>
  );
}
