import Link from "next/link";

const ITEMS = [
  { href: "/admin", label: "概览" },
  { href: "/admin/history", label: "发送记录" },
  { href: "/admin/queue", label: "队列任务" },
  { href: "/admin/users", label: "用户" },
  { href: "/admin/invites", label: "邀请" },
  { href: "/admin/suppression", label: "勿扰名单" },
  { href: "/admin/announcements", label: "公告" },
  { href: "/admin/settings", label: "设置" },
  { href: "/admin/exports", label: "数据导出" },
  { href: "/admin/audit", label: "审计" },
] as const;

/** Unified admin sub-navigation (no sidebar, per design system). */
export function AdminNav({ active }: { active: string }) {
  return (
    <nav className="flex flex-wrap justify-center gap-2" aria-label="管理后台导航">
      {ITEMS.map((item) => (
        <Link
          key={item.href}
          href={item.href}
          aria-current={active === item.href ? "page" : undefined}
          className={
            active === item.href
              ? "btn-primary !px-5 !py-2 text-[14px]"
              : "btn-ghost !px-5 !py-2 text-[14px]"
          }
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
