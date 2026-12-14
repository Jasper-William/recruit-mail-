"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface Entry {
  id: string;
  email_normalized: string;
  reason: string | null;
  source: string | null;
  created_at: string;
}
interface ListResponse { items: Entry[]; total: number; page: number; pageSize: number }

export function SuppressionClient() {
  const [items, setItems] = useState<Entry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [emails, setEmails] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page) });
    if (q.trim()) params.set("q", q.trim());
    apiFetch<ListResponse>(`/api/admin/suppression?${params}`)
      .then((r) => { setItems(r.items); setTotal(r.total); })
      .catch((e: Error) => setError(e.message));
  }, [page, q]);
  useEffect(load, [load]);

  async function add() {
    setError(""); setNotice(""); setBusy(true);
    try {
      const r = await apiFetch<{ added: number; alreadyPresent: number; invalidCount: number }>(
        "/api/admin/suppression",
        { method: "POST", body: JSON.stringify({ emails, reason: reason || undefined }) },
      );
      setNotice(`已加入 ${r.added} 个，已存在 ${r.alreadyPresent} 个，无效 ${r.invalidCount} 个。`);
      setEmails(""); setReason(""); setPage(1); load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "导入失败");
    } finally { setBusy(false); }
  }

  async function remove(entry: Entry) {
    if (!window.confirm(`确定把 ${entry.email_normalized} 移出勿扰名单吗？`)) return;
    setError(""); setNotice("");
    try {
      await apiFetch("/api/admin/suppression", {
        method: "DELETE", body: JSON.stringify({ id: entry.id }),
      });
      load();
    } catch (e) { setError(e instanceof Error ? e.message : "删除失败"); }
  }

  const pages = Math.max(1, Math.ceil(total / 50));

  return (
    <div className="space-y-6">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
        <h2 className="text-[19px] font-semibold">加入勿扰名单</h2>
        <p className="text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
          粘贴邮箱，一行一个（也支持逗号/空格分隔）。名单内邮箱在批量与单发时都会被跳过。
        </p>
        <textarea className="field min-h-[120px]" value={emails}
          onChange={(e) => setEmails(e.target.value)} placeholder={"a@example.com\nb@example.com"} aria-label="勿扰邮箱列表，每行一个" />
        <input className="field" value={reason} onChange={(e) => setReason(e.target.value)}
          placeholder="原因（可选，如：退订 / 投诉）" aria-label="加入勿扰名单的原因（可选）" />
        <button className="btn-primary" type="button" disabled={busy || !emails.trim()} onClick={add}>
          {busy ? "导入中…" : "加入勿扰名单"}
        </button>
      </div>

      <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[19px] font-semibold">勿扰名单（共 {total} 个）</h2>
          <input className="field !w-64" value={q} placeholder="搜索邮箱" aria-label="搜索勿扰邮箱"
            onChange={(e) => { setQ(e.target.value); setPage(1); }} />
        </div>
        {items.length === 0 && <p className="text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无条目。</p>}
        {items.map((entry) => (
          <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-white/55 dark:bg-white/10 px-5 py-4">
            <div>
              <p className="font-semibold">{entry.email_normalized}</p>
              <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                {entry.reason || "无原因"} · {new Date(entry.created_at).toLocaleString("zh-CN")}
              </p>
            </div>
            <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button" onClick={() => remove(entry)}>
              移出
            </button>
          </div>
        ))}
        {pages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button"
              disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
            <span className="text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">{page} / {pages}</span>
            <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button"
              disabled={page >= pages} onClick={() => setPage(page + 1)}>下一页</button>
          </div>
        )}
      </div>
    </div>
  );
}
