/** Instant glass skeleton so the invite page feels immediate on slow links. */
export default function ConfirmLoading() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-10 sm:px-6">
      <div className="orb orb-a" aria-hidden /><div className="orb orb-b" aria-hidden />
      <section className="glass relative z-10 w-full max-w-[480px] rounded-[36px] px-6 py-10 text-center sm:px-10 sm:py-12" aria-busy="true">
        <div className="flex flex-col items-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/api/logo-mark" alt="" aria-hidden className="h-9 w-9 flex-none object-contain" />
          <p className="mt-4 text-[15px] font-semibold tracking-wide">Link-HR 邮件工作平台</p>
          <p className="mt-2 text-[14px] font-medium text-[#42424a] dark:text-[#e8e8ec]">欢迎加入 Link-HR 工作台 V1.1！</p>
          <div className="mt-6 h-7 w-56 animate-pulse rounded-full bg-white/60 dark:bg-white/10" aria-hidden />
          <div className="mt-4 h-4 w-72 max-w-full animate-pulse rounded-full bg-white/50 dark:bg-white/10" aria-hidden />
          <div className="mt-2 h-4 w-60 max-w-full animate-pulse rounded-full bg-white/50 dark:bg-white/10" aria-hidden />
        </div>
        <div className="mt-9 h-[52px] w-full animate-pulse rounded-full bg-white/60 dark:bg-white/10" aria-hidden />
        <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">正在打开邀请…</p>
      </section>
    </main>
  );
}
