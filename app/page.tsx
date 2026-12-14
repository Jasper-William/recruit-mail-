import Link from "next/link";
import { TopBar } from "@/components/layout/TopBar";
import { requirePageUserWithMailbox } from "@/lib/auth/session";
import { getActiveAnnouncements } from "@/lib/admin/settings";
import { supabaseAdmin } from "@/lib/db/supabase";

export const dynamic = "force-dynamic";

async function candidateCount(userId: string): Promise<number | null> {
  try {
    const admin = supabaseAdmin();
    const { data: member } = await admin.from("organization_members")
      .select("organization_id").eq("user_id", userId).eq("status", "ACTIVE").limit(1).maybeSingle();
    if (!member) return null;
    const { count } = await admin.from("candidates")
      .select("id", { count: "exact", head: true })
      .eq("organization_id", member.organization_id);
    return count ?? 0;
  } catch { return null; }
}

const ENTRIES = [
  { href: "/talent", title: "AI 寻访", desc: "按 JD 智能寻访，或指定候选人 / 关键词搜索。", icon: "✦" },
  { href: "/candidates", title: "候选人库", desc: "手动添加、导入联系人，统一管理候选人。", icon: "◎" },
  { href: "/mail", title: "邮件触达", desc: "批量发送固定话术，或 AI 起草后人工发送。", icon: "✉" },
];

export default async function HomePage() {
  const [{ user, mailbox: email }, announcements] = await Promise.all([
    requirePageUserWithMailbox(),
    getActiveAnnouncements(),
  ]);
  const count = await candidateCount(user.id);
  const name = user.display_name || user.username || user.email.split("@")[0];
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="orb orb-a" aria-hidden />
      <div className="orb orb-b" aria-hidden />
      <TopBar emailStatus={email.status} emailLabel={email.label}
        userEmail={user.username || user.email}
        userName={user.display_name || undefined}
        userAvatar={user.avatar_url}
        userInitial={(name[0] || "L").toUpperCase()}
        isAdmin={user.role === "ADMIN"} isLoggedIn />
      {announcements.length > 0 && (
        <div className="relative z-10 mx-auto mt-6 w-full max-w-3xl space-y-3 px-6">
          {announcements.map((a) => (
            <div key={a.id} className="glass rounded-[24px] px-6 py-4 text-left" role="status">
              <p className="text-[15px] font-semibold">{a.title}</p>
              <p className="mt-1 whitespace-pre-wrap text-[14px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">{a.body}</p>
            </div>
          ))}
        </div>
      )}
      <section className="relative z-10 mx-auto flex max-w-6xl flex-col items-center px-6 pb-24 pt-[8vh] text-center">
        <h1 className="text-[38px] font-semibold sm:text-[52px]">Hello, {name}</h1>
        <p className="mt-4 text-[16px] text-[#6e6e73] dark:text-[#b8b8c0] sm:text-[18px]">让生命得以绽放。今天想找什么样的人才？</p>
        <div className="mt-14 grid w-full max-w-[980px] grid-cols-1 gap-6 md:grid-cols-3">
          {ENTRIES.map((e) => (
            <Link key={e.href} href={e.href} aria-label={e.title}
              className="glass home-card group flex min-h-[240px] flex-col items-center justify-center rounded-[36px] px-8 py-10">
              <span className="glass-soft flex h-[68px] w-[68px] items-center justify-center rounded-[22px] text-[28px]" aria-hidden>{e.icon}</span>
              <span className="mt-7 text-[24px] font-semibold">{e.title}</span>
              <span className="mt-3 text-[15px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">{e.desc}</span>
              <span className="mt-7 flex h-11 w-11 items-center justify-center rounded-full bg-white/85 dark:bg-white/15 shadow transition-transform group-hover:translate-x-0.5" aria-hidden>→</span>
            </Link>
          ))}
        </div>
        <div className="glass-soft mt-12 flex flex-wrap items-center justify-center gap-x-10 gap-y-3 rounded-full px-10 py-4 text-[15px]">
          <span><strong>{count ?? "—"}</strong> <span className="text-[#6e6e73] dark:text-[#b8b8c0]">候选人</span></span>
          <span><strong>{email.status === "connected" ? "已连接" : "未连接"}</strong> <span className="text-[#6e6e73] dark:text-[#b8b8c0]">发件邮箱</span></span>
          <Link href="/ai-send" className="font-semibold">AI 起草邮件 →</Link>
          <Link href="/email-accounts" className="font-semibold">连接邮箱 →</Link>
        </div>
      </section>
    </main>
  );
}
