"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export interface TopBarProps {
  emailStatus: "none" | "connected" | "reauth";
  emailLabel?: string;
  userInitial?: string;
  userEmail?: string;
  userName?: string;
  userAvatar?: string | null;
  isAdmin?: boolean;
  isLoggedIn?: boolean;
}

export function TopBar({ emailStatus, emailLabel, userInitial = "M", userEmail, userName, userAvatar, isAdmin, isLoggedIn }: TopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setMenuOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const statusText =
    emailStatus === "connected" ? (emailLabel || "已连接邮箱")
    : emailStatus === "reauth" ? "邮箱授权失效"
    : "未连接邮箱";
  return (
    <>
    <header className="relative z-20 flex items-center justify-between px-5 pt-6 sm:px-10 lg:px-14">
      <Link href="/" className="flex shrink-0 items-center gap-2.5 sm:gap-3" aria-label="Link-HR 工作台首页">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/api/logo-mark" alt="" aria-hidden className="h-10 w-10 flex-none object-contain" />
        <span className="whitespace-nowrap text-[17px] font-semibold tracking-[-0.01em] sm:text-[19px]">Link-HR</span>
      </Link>
      <nav className="glass-soft absolute left-1/2 hidden h-11 -translate-x-1/2 items-center gap-1 rounded-full p-1 text-[14px] font-medium leading-none md:flex" aria-label="主导航">
        <Link className="flex h-9 items-center justify-center rounded-full px-4 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/">工作台</Link>
        <Link className="flex h-9 items-center justify-center rounded-full px-4 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/talent">AI 寻访</Link>
        <Link className="flex h-9 items-center justify-center rounded-full px-4 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/candidates">候选人库</Link>
        <Link className="flex h-9 items-center justify-center rounded-full px-4 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/mail">邮件触达</Link>
      </nav>
      <div className="ml-auto flex items-center gap-2.5 sm:gap-5">
        <Link
          href="/email-accounts"
          className="glass-soft flex items-center gap-1.5 whitespace-nowrap rounded-full py-2.5 pl-4 pr-3 text-[13px] font-medium sm:gap-2 sm:pl-5 sm:pr-4 sm:text-[14px]"
          aria-label={`邮箱连接状态：${statusText}，点击管理邮箱`}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <rect x="3" y="5" width="18" height="14" rx="2.5" /><path d="m4 7 8 6 8-6" />
          </svg>
          <span className="max-w-[140px] truncate sm:max-w-[220px]">{statusText}</span>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="m6 9 6 6 6-6" />
          </svg>
        </Link>
        <span className="relative hidden text-[#3a3a3f] dark:text-[#e8e8ec] sm:block" role="img" aria-label="暂无通知" title="暂无通知">
          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
            <path d="M18 9a6 6 0 1 0-12 0c0 6-2.5 7-2.5 7h17S18 15 18 9Z" /><path d="M10 20a2.2 2.2 0 0 0 4 0" />
          </svg>
        </span>
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="用户菜单"
            className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-full sm:h-11 sm:w-11 bg-[#e9ebf0] dark:bg-white/15 text-[16px] font-semibold text-[#3a3a3f] dark:text-[#e8e8ec] shadow-[inset_0_1px_0_rgba(255,255,255,.95)]"
          >
            {userAvatar ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={userAvatar} alt="我的头像" className="h-full w-full object-cover" />
            ) : userInitial}
          </button>
          {menuOpen && (
            <nav role="menu" className="glass absolute right-0 top-[52px] w-52 rounded-3xl p-2 text-[15px]">
              {isLoggedIn ? (
                <>
                  {userEmail && (
                    <div className="border-b border-white/60 dark:border-white/10 px-4 py-2.5">
                      <div className="truncate text-[14px] font-semibold">{userName || userEmail}</div>
                      {userName && <div className="truncate text-[12px] text-[#6e6e73] dark:text-[#b8b8c0]">{userEmail}</div>}
                      <div className="text-[12px] text-[#6e6e73] dark:text-[#b8b8c0]">{isAdmin ? "管理员账号" : "个人账号"}</div>
                    </div>
                  )}
                  <Link role="menuitem" className="block rounded-2xl px-4 py-2.5 hover:bg-white/70 dark:hover:bg-white/15" href="/settings">个人设置</Link>
                  <Link role="menuitem" className="block rounded-2xl px-4 py-2.5 hover:bg-white/70 dark:hover:bg-white/15" href="/history">邮件历史</Link>
                  <Link role="menuitem" className="block rounded-2xl px-4 py-2.5 hover:bg-white/70 dark:hover:bg-white/15" href="/email-accounts">邮箱管理</Link>
                  {isAdmin && (
                    <Link role="menuitem" className="block rounded-2xl px-4 py-2.5 hover:bg-white/70 dark:hover:bg-white/15" href="/admin">管理后台</Link>
                  )}
                  <form action="/auth/signout" method="post">
                    <button role="menuitem" className="block w-full rounded-2xl px-4 py-2.5 text-left hover:bg-white/70 dark:hover:bg-white/15" type="submit">退出登录</button>
                  </form>
                </>
              ) : (
                <Link role="menuitem" className="block rounded-2xl px-4 py-2.5 hover:bg-white/70 dark:hover:bg-white/15" href="/login">登录</Link>
              )}
            </nav>
          )}
        </div>
      </div>
    </header>
    {/* Mobile primary navigation (desktop capsule is hidden below md). */}
    <nav className="glass-soft relative z-20 mx-auto mt-4 flex w-fit max-w-[calc(100vw-32px)] items-center gap-1 overflow-x-auto rounded-full p-1 text-[14px] font-medium leading-none md:hidden" aria-label="主导航">
      <Link className="flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/">工作台</Link>
      <Link className="flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/talent">AI 寻访</Link>
      <Link className="flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/candidates">候选人库</Link>
      <Link className="flex h-9 items-center justify-center whitespace-nowrap rounded-full px-3.5 leading-none hover:bg-white/70 dark:hover:bg-white/15" href="/mail">邮件触达</Link>
    </nav>
    </>
  );
}
