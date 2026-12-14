"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Props {
  displayName: string; avatarUrl: string | null; username: string;
  role: string; organization: string; emailAccounts: { email: string; provider: string; status: string; isDefault: boolean }[];
}

async function call(url: string, init: RequestInit): Promise<{ ok: boolean; message: string; data?: Record<string, unknown> }> {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...init });
  const json = await res.json().catch(() => null);
  return { ok: res.ok && json?.success, message: json?.error?.message || "操作失败，请稍后重试", data: json?.data };
}

export function SettingsClient(p: Props) {
  const router = useRouter();
  const [name, setName] = useState(p.displayName);
  const [avatar, setAvatar] = useState<string | null>(p.avatarUrl);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  async function run(fn: () => Promise<{ ok: boolean; message: string }>, success: string) {
    setBusy(true); setMsg("");
    const r = await fn();
    setBusy(false);
    setMsg(r.ok ? success : r.message);
    if (r.ok) router.refresh();
    return r.ok;
  }

  function onFile(file: File | undefined) {
    if (!file) return;
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) { setMsg("头像仅支持 PNG、JPG 或 WebP 图片"); return; }
    if (file.size > 512 * 1024) { setMsg("头像图片不能超过 512KB，请换一张小图"); return; }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      void run(async () => {
        const r = await call("/api/profile/avatar", { method: "POST", body: JSON.stringify({ dataUrl }) });
        if (r.ok) setAvatar(dataUrl);
        return r;
      }, "头像已更新");
    };
    reader.readAsDataURL(file);
  }

  const initial = (name || p.username || "L").slice(0, 1).toUpperCase();
  return (
    <div className="space-y-6 text-left">
      <section className="glass rounded-[28px] p-6 sm:p-8" aria-label="个人资料">
        <h2 className="text-[19px] font-semibold">个人资料</h2>
        <div className="mt-5 flex items-center gap-5">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt="我的头像" className="h-20 w-20 rounded-full object-cover" />
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-full bg-[#e9ebf0] dark:bg-white/15 text-[30px] font-semibold text-[#3a3a3f] dark:text-[#e8e8ec]" aria-label="默认头像">{initial}</span>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" disabled={busy} onClick={() => fileRef.current?.click()}>上传头像</button>
            {avatar && <button type="button" className="glass-soft rounded-full px-5 py-2.5 text-[14px] font-medium" disabled={busy}
              onClick={() => void run(async () => { const r = await call("/api/profile/avatar", { method: "DELETE" }); if (r.ok) setAvatar(null); return r; }, "头像已移除")}>移除头像</button>}
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" aria-label="选择头像图片"
              onChange={(e) => onFile(e.target.files?.[0])} />
          </div>
        </div>
        <p className="mt-3 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">支持 PNG、JPG、WebP，不超过 512KB。头像会同步显示在顶栏。</p>
        <label className="mt-6 block text-[14px] font-medium" htmlFor="display-name">显示名字</label>
        <div className="mt-2 flex gap-2">
          <input id="display-name" className="field flex-1" value={name} maxLength={40}
            onChange={(e) => setName(e.target.value)} placeholder="例如：Josiah" />
          <button type="button" className="btn-primary" disabled={busy || !name.trim()}
            onClick={() => void run(() => call("/api/profile", { method: "PATCH", body: JSON.stringify({ displayName: name }) }), "名字已保存")}>保存名字</button>
        </div>
      </section>

      <section className="glass rounded-[28px] p-6 sm:p-8" aria-label="账号信息">
        <h2 className="text-[19px] font-semibold">账号信息</h2>
        <dl className="mt-4 space-y-3 text-[15px]">
          <div className="flex justify-between gap-4"><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">用户名</dt><dd className="font-medium">{p.username}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">角色</dt><dd className="font-medium">{p.role}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">所属公司</dt><dd className="font-medium">{p.organization}</dd></div>
          <div className="flex justify-between gap-4"><dt className="text-[#6e6e73] dark:text-[#b8b8c0]">发件邮箱</dt>
            <dd className="text-right font-medium">{p.emailAccounts.length
              ? p.emailAccounts.map((a) => `${a.email}（${a.status === "CONNECTED" ? "已连接" : "需重新授权"}${a.isDefault ? " · 默认" : ""}）`).join("、")
              : "未连接"}
              <Link href="/email-accounts" className="ml-3 font-semibold underline">去管理</Link>
            </dd></div>
        </dl>
      </section>

      <section id="change-password" className="glass scroll-mt-24 rounded-[28px] p-6 sm:p-8" aria-label="修改密码">
        <h2 className="text-[19px] font-semibold">修改密码</h2>
        <label className="mt-5 block text-[14px] font-medium" htmlFor="current-password">当前密码</label>
        <input id="current-password" type="password" className="field mt-2 w-full" value={current} autoComplete="current-password" onChange={(e) => setCurrent(e.target.value)} />
        <label className="mt-4 block text-[14px] font-medium" htmlFor="new-password">新密码（至少 10 位）</label>
        <input id="new-password" type="password" className="field mt-2 w-full" value={next} autoComplete="new-password" onChange={(e) => setNext(e.target.value)} />
        <label className="mt-4 block text-[14px] font-medium" htmlFor="confirm-password">确认新密码</label>
        <input id="confirm-password" type="password" className="field mt-2 w-full" value={confirm} autoComplete="new-password" onChange={(e) => setConfirm(e.target.value)} />
        <button type="button" className="btn-primary mt-5" disabled={busy || !current || next.length < 10}
          onClick={() => {
            if (next !== confirm) { setMsg("两次输入的新密码不一致"); return; }
            void run(async () => {
              const r = await call("/api/profile/password", { method: "POST", body: JSON.stringify({ currentPassword: current, newPassword: next }) });
              if (r.ok) { setCurrent(""); setNext(""); setConfirm(""); }
              return r;
            }, "密码已修改");
          }}>修改密码</button>
      </section>
      {msg && <p role="status" className="glass-soft rounded-full px-5 py-3 text-center text-[14px] font-medium">{msg}</p>}
    </div>
  );
}
