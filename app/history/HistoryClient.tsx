"use client";

import { useCallback, useEffect, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";
import { MESSAGE_STATUS_LABELS, SENDING_TYPE_LABELS, errorHint, formatDateTime, messageStatusLabel, sendingTypeLabel } from "@/lib/email/labels";

interface HistoryItem {
  id: string; created_at: string; sent_at: string | null; sending_type: string;
  recipient_email: string; subject: string; status: string; error_code: string | null; error_message: string | null;
  email_accounts?: { email_address: string } | null;
}
interface HistoryPage { items: HistoryItem[]; page: number; pageSize: number; total: number }

const STATUS = MESSAGE_STATUS_LABELS;
const TYPE = SENDING_TYPE_LABELS;

export function HistoryClient() {
  const [data, setData] = useState<HistoryPage | null>(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [type, setType] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const load = useCallback(() => {
    const params = new URLSearchParams({ page: String(page), pageSize: "20" });
    if (status) params.set("status", status);
    if (type) params.set("sendingType", type);
    if (search.trim()) params.set("recipientSearch", search.trim());
    apiFetch<HistoryPage>(`/api/history?${params}`).then(setData).catch((e: Error) => setError(e.message));
  }, [page, status, type, search]);
  useEffect(load, [load]);

  return (
    <>
      <div className="glass rounded-[36px] px-7 py-9 sm:px-10">
        {error && <Notice kind="error">{error}</Notice>}
        <div className="grid gap-3 sm:grid-cols-3">
          <input className="field" placeholder="按收件人邮箱搜索" aria-label="按收件人邮箱搜索" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
          <select className="field" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="发送状态">
            <option value="">全部状态</option>
            {Object.entries(STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
          <select className="field" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }} aria-label="发送类型">
            <option value="">全部类型</option>
            {Object.entries(TYPE).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>

        <div className="mt-7 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-[14px]">
            <thead><tr className="border-b border-[#d8dce6] dark:border-white/15 text-[#6e6e73] dark:text-[#b8b8c0]">
              <th className="py-3 pr-4 font-medium">时间</th><th className="py-3 pr-4 font-medium">类型</th>
              <th className="py-3 pr-4 font-medium">发件邮箱</th><th className="py-3 pr-4 font-medium">收件人</th>
              <th className="py-3 pr-4 font-medium">标题</th><th className="py-3 font-medium">状态</th>
            </tr></thead>
            <tbody>
              {(data?.items ?? []).map((item) => (
                <tr key={item.id} className="border-b border-white/70 dark:border-white/15 align-top">
                  <td className="py-3.5 pr-4 whitespace-nowrap">{formatDateTime(item.sent_at || item.created_at)}
                    <span className="block text-[12px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">{item.sent_at ? "服务商接受时间" : "创建时间"} · 创建 {formatDateTime(item.created_at)}</span></td>
                  <td className="py-3.5 pr-4 whitespace-nowrap">{sendingTypeLabel(item.sending_type)}</td>
                  <td className="py-3.5 pr-4">{item.email_accounts?.email_address || "—"}</td>
                  <td className="py-3.5 pr-4">{item.recipient_email}</td>
                  <td className="py-3.5 pr-4">{item.subject}
                    {errorHint(item.error_code) && <span className="block text-[13px] text-red-700 dark:text-red-300">{errorHint(item.error_code)}</span>}
                    {item.error_message && <span className="block text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">{item.error_message}</span>}</td>
                  <td className="py-3.5 whitespace-nowrap font-medium">{messageStatusLabel(item.status)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.items.length === 0 && <p className="py-12 text-center text-[#6e6e73] dark:text-[#b8b8c0]">暂无发送记录。</p>}
          {!data && !error && <p className="py-12 text-center text-[#6e6e73] dark:text-[#b8b8c0]">正在加载…</p>}
        </div>

        {data && data.total > data.pageSize && (
          <div className="mt-6 flex items-center justify-between text-[15px]">
            <button className="btn-ghost !py-2.5" type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>上一页</button>
            <span className="text-[#6e6e73] dark:text-[#b8b8c0]">第 {data.page} 页 · 共 {data.total} 条</span>
            <button className="btn-ghost !py-2.5" type="button" disabled={page * data.pageSize >= data.total} onClick={() => setPage(page + 1)}>下一页</button>
          </div>
        )}
      </div>
    </>
  );
}
