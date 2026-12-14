import Link from "next/link";
import { PageShell } from "@/components/layout/PageShell";

export const dynamic = "force-dynamic";

/**
 * Mail hub: bulk sending and AI point-to-point drafting are equal,
 * first-class entries (owner feedback: the AI entry was too hidden).
 * PageShell enforces the login guard.
 */
export default function Page() {
  return (
    <PageShell title="邮件触达" description="两种方式，任选其一。AI 只生成草稿，发送永远由你确认。">
      <div className="grid gap-6 text-left md:grid-cols-2">
        <Link href="/bulk-send" aria-label="批量发送"
          className="glass home-card group flex min-h-[280px] flex-col rounded-[36px] px-8 py-10">
          <span className="glass-soft flex h-[68px] w-[68px] items-center justify-center rounded-[22px] text-[28px]" aria-hidden>✉</span>
          <span className="mt-7 text-[26px] font-semibold">批量发送</span>
          <span className="mt-3 text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
            一份固定话术，一次触达多位候选人。适合初筛邀约与职位群发，逐人记录发送结果。
          </span>
          <span className="mt-auto flex items-center gap-2 pt-8 font-semibold">
            开始批量发送
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/85 dark:bg-white/15 shadow transition-transform group-hover:translate-x-0.5" aria-hidden>→</span>
          </span>
        </Link>
        <Link href="/ai-send" aria-label="AI 生成邮件（点对点）"
          className="glass home-card group relative flex min-h-[280px] flex-col rounded-[36px] px-8 py-10 ring-2 ring-[#7c6cf0]/50">
          <span className="absolute right-6 top-6 rounded-full bg-[#7c6cf0] px-3 py-1 text-[12px] font-semibold text-white">
            AI 个性化
          </span>
          <span className="flex h-[68px] w-[68px] items-center justify-center rounded-[22px] bg-gradient-to-br from-[#7c6cf0] to-[#4f8ff7] text-[28px] text-white shadow-lg" aria-hidden>✦</span>
          <span className="mt-7 text-[26px] font-semibold">AI 生成邮件（点对点）</span>
          <span className="mt-3 text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">
            基于 JD 与候选人简历生成个性化草稿，一人一封。AI 只起草，你审阅修改后手动发送，绝不自动发送。
          </span>
          <span className="mt-auto flex items-center gap-2 pt-8 font-semibold">
            用 AI 起草邮件
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#7c6cf0] text-white shadow transition-transform group-hover:translate-x-0.5" aria-hidden>→</span>
          </span>
        </Link>
      </div>
      <div className="glass-soft mx-auto mt-8 flex w-fit flex-wrap items-center justify-center gap-x-10 gap-y-3 rounded-full px-10 py-4 text-[15px]">
        <Link href="/email-accounts" className="font-semibold">连接邮箱 →</Link>
        <Link href="/history" className="font-semibold">发送历史 →</Link>
      </div>
    </PageShell>
  );
}
