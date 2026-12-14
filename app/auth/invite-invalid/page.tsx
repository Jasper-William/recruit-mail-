import Link from "next/link";

export const dynamic = "force-dynamic";

/**
 * Shown when an invite link is missing, invalid, or expired.
 * Deliberately generic: it must not reveal whether an account exists.
 */
export default function InviteInvalidPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[480px] rounded-[36px] px-6 py-10 text-center sm:px-10 sm:py-12">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 flex-none object-contain" />
          <p className="mt-4 text-[15px] font-semibold tracking-wide">Link-HR 邮件工作平台</p>
          <h1 className="mt-3 text-[26px] font-semibold leading-snug">邀请链接无效或已过期</h1>
          <p className="mt-3 max-w-[400px] text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
            这个邀请链接已经失效，可能是链接过期、已被使用，或地址复制不完整。
            请联系邀请你的管理员，在用户管理中为你重新发送邀请邮件。
          </p>
        </div>
        <div className="mt-9 space-y-3">
          <Link className="btn-primary block w-full text-center" href="/login">已有账号，去登录</Link>
          <p className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">Recruit Mail 仅限管理员邀请的账号使用，不开放公开注册。</p>
        </div>
      </section>
    </main>
  );
}
