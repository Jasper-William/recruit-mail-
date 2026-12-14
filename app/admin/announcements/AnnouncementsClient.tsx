"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface Announcement {
  id: string;
  title: string;
  body: string;
  is_active: boolean;
  created_at: string;
}

export function AnnouncementsClient() {
  const [items, setItems] = useState<Announcement[]>([]);
  const [tableReady, setTableReady] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    apiFetch<{ items: Announcement[]; tableReady: boolean }>("/api/admin/announcements")
      .then((r) => { setItems(r.items); setTableReady(r.tableReady); })
      .catch((e: Error) => setError(e.message));
  }, []);
  useEffect(load, [load]);

  async function publish() {
    setError(""); setNotice(""); setBusy(true);
    try {
      await apiFetch("/api/admin/announcements", {
        method: "POST", body: JSON.stringify({ title, body }),
      });
      setTitle(""); setBody(""); setNotice("公告已发布，登录用户在首页可见。"); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "发布失败");
    } finally { setBusy(false); }
  }

  async function toggle(item: Announcement) {
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/announcements", {
        method: "PATCH", body: JSON.stringify({ id: item.id, isActive: !item.is_active }),
      });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "操作失败"); }
  }

  async function remove(item: Announcement) {
    if (!window.confirm(`确定删除公告「${item.title}」吗？`)) return;
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/announcements", {
        method: "DELETE", body: JSON.stringify({ id: item.id }),
      });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "删除失败"); }
  }

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      {!tableReady && (
        <Notice kind="error">公告表尚未就绪（迁移 0006 未在 Supabase 执行），执行迁移后即可发布。</Notice>
      )}
      <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
        <h2 className="text-[19px] font-semibold">发布公告</h2>
        <input className="field" value={title} onChange={(e) => setTitle(e.target.value)}
          placeholder="公告标题" aria-label="公告标题" maxLength={120} />
        <textarea className="field min-h-[100px]" value={body}
          onChange={(e) => setBody(e.target.value)} placeholder="公告内容" aria-label="公告内容" maxLength={2000} />
        <button className="btn-primary" type="button"
          disabled={busy || !title.trim() || !body.trim()} onClick={publish}>
          {busy ? "发布中…" : "发布公告"}
        </button>
      </div>
      <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
        <h2 className="text-[19px] font-semibold">全部公告</h2>
        {items.length === 0 && <p className="text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无公告。</p>}
        {items.map((item) => (
          <div key={item.id} className="rounded-3xl bg-white/55 dark:bg-white/10 px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="font-semibold">
                {item.title}
                <span className="ml-2 rounded-full bg-[#1d1d1f] dark:bg-[#f5f5f7] dark:text-[#1d1d1f] px-2.5 py-0.5 text-[12px] text-white">
                  {item.is_active ? "展示中" : "已停用"}
                </span>
              </p>
              <div className="flex gap-2">
                <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => toggle(item)}>
                  {item.is_active ? "停用" : "启用"}
                </button>
                <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => remove(item)}>
                  删除
                </button>
              </div>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-[14px] leading-relaxed text-[#6e6e73] dark:text-[#b8b8c0]">{item.body}</p>
            <p className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">
              {new Date(item.created_at).toLocaleString("zh-CN")}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
