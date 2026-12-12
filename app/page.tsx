import Link from "next/link";
import { redirect } from "next/navigation";
import { TopBar } from "@/components/layout/TopBar";
import { optionalUser } from "@/lib/auth/session";
import { env } from "@/lib/utils/env";
import { supabaseAdmin } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

async function emailStatusFor(userId: string | null) {
  if (!userId) return { status: "none" as const, label: undefined };
  const { data } = await supabaseAdmin()
    .from("email_accounts")
    .select("email_address,connection_status,is_default")
    .eq("user_id", userId)
    .order("is_default", { ascending: false });
  if (!data || data.length === 0) return { status: "none" as const, label: undefined };
  const connected = data.find((a: { connection_status: string }) => a.connection_status === "CONNECTED");
  if (connected) return { status: "connected" as const, label: connected.email_address as string };
  return { status: "reauth" as const, label: undefined };
}

export default async function HomePage() {
  const user = await optionalUser();
  // When auth is configured, unauthenticated visitors go to /login (PRD §4.1).
  // Before Supabase is configured there is no business data to protect, and
  // the homepage is shown with a truthful “未连接邮箱” state for design review.
  if (env.isSupabaseConfigured() && env.isServiceRoleConfigured() && !user) redirect("/login");
  const email = await emailStatusFor(user?.id ?? null);

  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="orb orb-a" aria-hidden />
      <div className="orb orb-b" aria-hidden />
      <TopBar
        emailStatus={email.status}
        emailLabel={email.label}
        userInitial={(user?.email?.[0] || "M").toUpperCase()}
        isAdmin={user?.role === "ADMIN"}
        isLoggedIn={Boolean(user)}
      />

      <section className="relative z-10 mx-auto flex max-w-6xl flex-col items-center px-6 pb-24 pt-[9vh] text-center sm:pt-[11vh]">
        <h1 className="text-[34px] font-semibold leading-[1.25] tracking-[0.01em] text-[#1d1d1f] sm:text-[44px] lg:text-[48px]">
          用更智能的方式，触达合适的人才。
        </h1>
        <p className="mt-5 text-[16px] leading-relaxed text-[#6e6e73] sm:text-[18px]">
          批量发送招聘邮件，或基于 JD / 简历生成个性化沟通内容。
        </p>

        <div className="mt-14 grid w-full max-w-[920px] grid-cols-1 gap-6 sm:mt-16 md:grid-cols-2 md:gap-7">
          <Link href="/bulk-send" className="glass home-card group flex min-h-[320px] flex-col items-center justify-center rounded-[36px] px-8 py-12" aria-label="批量发送">
            <span className="glass-soft flex h-[76px] w-[76px] items-center justify-center rounded-[24px] text-[#5b6478]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" />
              </svg>
            </span>
            <span className="mt-8 text-[26px] font-semibold tracking-[0.02em]">批量发送</span>
            <span className="mt-3 text-[15px] leading-relaxed text-[#6e6e73]">使用固定话术，一键发送至多位候选人。</span>
            <span className="mt-9 flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-[#1d1d1f] shadow-[0_8px_22px_rgba(60,64,90,.10),inset_0_1px_0_#fff] transition-transform group-hover:translate-x-0.5" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h15m-6-7 7 7-7 7" /></svg>
            </span>
          </Link>

          <Link href="/ai-send" className="glass home-card group flex min-h-[320px] flex-col items-center justify-center rounded-[36px] px-8 py-12" aria-label="智能生成并发送">
            <span className="glass-soft flex h-[76px] w-[76px] items-center justify-center rounded-[24px] text-[#5b6478]">
              <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M12 2.5c.7 5.2 2.3 7.6 9.5 9.5-7.2 1.9-8.8 4.3-9.5 9.5-.7-5.2-2.3-7.6-9.5-9.5C9.7 10.1 11.3 7.7 12 2.5Z" opacity=".85" />
              </svg>
            </span>
            <span className="mt-8 text-[26px] font-semibold tracking-[0.02em]">智能生成并发送</span>
            <span className="mt-3 text-[15px] leading-relaxed text-[#6e6e73]">基于 JD / 简历，生成个性化邮件并发送。</span>
            <span className="mt-9 flex h-12 w-12 items-center justify-center rounded-full bg-white/85 text-[#1d1d1f] shadow-[0_8px_22px_rgba(60,64,90,.10),inset_0_1px_0_#fff] transition-transform group-hover:translate-x-0.5" aria-hidden>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M4 12h15m-6-7 7 7-7 7" /></svg>
            </span>
          </Link>
        </div>

        <Link href="/email-accounts" className="glass-soft mt-14 flex items-center gap-2.5 rounded-full px-9 py-4 text-[16px] font-semibold">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
            <path d="M10 14a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1.7 1.7" /><path d="M14 10a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
          </svg>
          连接邮箱
        </Link>
        <p className="mt-4 text-[14px] text-[#8a8a92]">支持 Outlook、Gmail 及主流邮箱平台</p>
      </section>
    </main>
  );
}
