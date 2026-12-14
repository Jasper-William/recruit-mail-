"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch, newIdempotencyKey, type EmailAccount } from "@/components/ui/client-api";
import { parseRecipients, parseCsvRecipients, parseRecipientRows, type RecipientParseResult } from "@/lib/validation/recipients";
import { campaignStatusLabel, errorHint, formatDateTime, messageStatusLabel, providerLabel } from "@/lib/email/labels";

interface CampaignStatus {
  id: string; status: string; total_recipients: number;
  accepted_count: number; failed_count: number; queued_count: number; cancelled_count: number;
  recipients?: { id: string; recipient_email: string; status: string; attempt_count?: number; last_error_code?: string | null; last_error_message: string | null; accepted_at?: string | null; last_attempt_at?: string | null; next_attempt_at?: string | null }[];
}

export function BulkSendClient() {
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [accountId, setAccountId] = useState("");
  const [recipientsText, setRecipientsText] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [campaign, setCampaign] = useState<CampaignStatus | null>(null);
  const idempotencyKey = useRef(newIdempotencyKey());

  const parsed = useMemo(() => parseRecipients(recipientsText), [recipientsText]);

  // Restore the most recent campaign after a page refresh so its status
  // and polling resume instead of disappearing.
  useEffect(() => {
    const lastId = window.localStorage.getItem("recruit-mail:last-campaign");
    if (!lastId) return;
    apiFetch<CampaignStatus>(`/api/campaigns/${lastId}`)
      .then(setCampaign)
      .catch(() => window.localStorage.removeItem("recruit-mail:last-campaign"));
  }, []);

  useEffect(() => {
    apiFetch<EmailAccount[]>("/api/email-accounts")
      .then((list) => {
        setAccounts(list);
        const usable = list.find((a) => a.is_default && a.connection_status === "CONNECTED")
          ?? list.find((a) => a.connection_status === "CONNECTED");
        if (usable) setAccountId(usable.id);
      })
      .catch((e: Error) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!campaign || ["COMPLETED", "PARTIALLY_FAILED", "FAILED", "CANCELLED"].includes(campaign.status)) return;
    const timer = setInterval(() => {
      apiFetch<CampaignStatus>(`/api/campaigns/${campaign.id}`).then(setCampaign).catch(() => {});
    }, 3000);
    return () => clearInterval(timer);
  }, [campaign]);

  async function onImportFile(file: File) {
    setError(""); setNotice("");
    if (file.size > 2 * 1024 * 1024) { setError("文件过大，请控制在 2MB 以内。"); return; }
    const name = file.name.toLowerCase();
    const isCsv = name.endsWith(".csv");
    const isXlsx = name.endsWith(".xlsx");
    if (!isCsv && !isXlsx) { setError("仅支持导入 .xlsx 或 .csv 文件。"); return; }
    try {
      let result: RecipientParseResult;
      if (isCsv) {
        result = parseCsvRecipients(await file.text());
      } else {
        // Dynamic import: the xlsx parser only loads when a user actually
        // imports an Excel file, keeping it out of the initial page bundle.
        const { readSheet } = await import("read-excel-file/browser");
        const rows = await readSheet(file);
        if (rows.length > 10000) { setError("文件行数过多，请控制在 10000 行以内。"); return; }
        result = parseRecipientRows(rows);
      }
      if (result.total === 0) { setError("文件中没有找到收件人，请确认包含邮箱列或第一列为邮箱。"); return; }
      setRecipientsText((prev) => [prev, ...result.valid, ...result.invalid].filter(Boolean).join("\n"));
      setNotice(`${isXlsx ? "Excel" : "CSV"} 解析完成：有效 ${result.valid.length}，重复 ${result.duplicates.length}，无效 ${result.invalid.length}。`);
    } catch {
      setError("文件解析失败，请确认文件未损坏，且为标准 .xlsx / .csv 格式。");
    }
  }

  async function onSend() {
    setError(""); setNotice("");
    if (!accountId) { setError("请先选择可用的发件邮箱。"); return; }
    if (parsed.valid.length === 0) { setError("没有有效的收件人邮箱。"); return; }
    if (!subject.trim() || !body.trim()) { setError("标题和正文必填。"); return; }
    if (!confirmed) { setError("请先勾选最终确认。"); return; }
    setBusy(true);
    try {
      const created = await apiFetch<{ campaignId: string }>("/api/campaigns", {
        method: "POST",
        body: JSON.stringify({ emailAccountId: accountId, subject, body, recipients: parsed.valid, idempotencyKey: idempotencyKey.current }),
      });
      window.localStorage.setItem("recruit-mail:last-campaign", created.campaignId);
      const started = await apiFetch<CampaignStatus>(`/api/campaigns/${created.campaignId}/start`, { method: "POST", body: "{}" });
      setCampaign(started);
      idempotencyKey.current = newIdempotencyKey();
      setNotice("发送任务已创建，正在逐封发送。服务商接受不等于已送达。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "发送失败");
    } finally { setBusy(false); }
  }

  async function onCancel() {
    if (!campaign) return;
    try {
      setCampaign(await apiFetch<CampaignStatus>(`/api/campaigns/${campaign.id}/cancel`, { method: "POST", body: "{}" }));
    } catch (e) { setError(e instanceof Error ? e.message : "取消失败"); }
  }

  async function onRetryFailed() {
    if (!campaign) return;
    try {
      const result = await apiFetch<{ requeued: number }>(`/api/campaigns/${campaign.id}/retry-failed`, { method: "POST", body: "{}" });
      setNotice(result.requeued > 0 ? `已重新排队 ${result.requeued} 个失败任务。结果不确定的任务不会自动重发。` : "没有可重试的失败任务。");
      setCampaign(await apiFetch<CampaignStatus>(`/api/campaigns/${campaign.id}`));
    } catch (e) { setError(e instanceof Error ? e.message : "重试失败"); }
  }

  const done = campaign ? campaign.accepted_count + campaign.failed_count + campaign.cancelled_count : 0;

  return (
    <>
      <div className="glass space-y-7 rounded-[36px] px-7 py-9 sm:px-10">
        {error && <Notice kind="error">{error}</Notice>}
        {notice && <Notice kind="success">{notice}</Notice>}

        <label className="block text-[15px] font-semibold">发件邮箱
          {accounts.length === 0 ? (
            <span className="mt-3 block text-[15px] font-normal text-[#6e6e73] dark:text-[#b8b8c0]">
              暂无可用邮箱。<Link className="font-semibold text-[#1d1d1f] dark:text-[#f5f5f7] underline" href="/email-accounts">去连接邮箱</Link>
            </span>
          ) : (
            <select className="field mt-2" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
              <option value="">请选择发件邮箱</option>
              {accounts.map((a) => (
                <option key={a.id} value={a.id} disabled={a.connection_status !== "CONNECTED"}>
                  {a.email_address}（{providerLabel(a.provider)}{a.is_default ? " · 默认" : ""}{a.connection_status !== "CONNECTED" ? " · 授权失效" : ""}）
                </option>
              ))}
            </select>
          )}
        </label>

        <div>
          <label className="block text-[15px] font-semibold">收件人
            <textarea className="field mt-2 min-h-[140px]" value={recipientsText} onChange={(e) => setRecipientsText(e.target.value)}
              placeholder={"每行一个邮箱，或用逗号 / 分号 / 空格分隔\nalice@example.com\nbob@example.com"} />
          </label>
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="btn-ghost cursor-pointer !px-5 !py-2.5 text-[14px]">
              导入 Excel / CSV
              <input type="file" accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void onImportFile(f); }} />
            </label>
            <p className="text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]" aria-live="polite">
              输入 {parsed.total} · 有效 {parsed.valid.length} · 重复 {parsed.duplicates.length} · 无效 {parsed.invalid.length}
              {parsed.invalid.length > 0 && `（无效：${parsed.invalid.slice(0, 5).join("、")}${parsed.invalid.length > 5 ? "…" : ""}）`}
            </p>
          </div>
          <p className="mt-2 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">每位收件人都会收到一封独立邮件，不会出现在同一封邮件的收件人列表中。请确认你有权联系名单中的人。</p>
        </div>

        <label className="block text-[15px] font-semibold">邮件标题
          <input className="field mt-2" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} placeholder="请输入标题" />
        </label>
        <label className="block text-[15px] font-semibold">邮件正文
          <textarea className="field mt-2 min-h-[180px]" value={body} onChange={(e) => setBody(e.target.value)} placeholder="请输入固定话术正文，换行会被保留。" />
        </label>

        <div className="rounded-3xl bg-white/55 dark:bg-white/10 px-6 py-5 text-[15px] leading-relaxed">
          <p className="font-semibold">发送预览</p>
          <p className="mt-2 text-[#42424a] dark:text-[#e8e8ec]">实际发送人数：{parsed.valid.length} 人 · 重复 {parsed.duplicates.length} 人将去重 · 无效 {parsed.invalid.length} 人不会发送。</p>
          <p className="mt-1 text-[#6e6e73] dark:text-[#b8b8c0]">发送速度受发件服务商限制，系统会逐封排队发送。</p>
          <label className="mt-4 flex items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
            <span>我已核对发件邮箱、收件人、标题和正文，并确认有权联系这些收件人。</span>
          </label>
        </div>

        {campaign && (
          <div className="rounded-3xl bg-white/55 dark:bg-white/10 px-6 py-5 text-[15px]" aria-live="polite">
            <p className="font-semibold">任务状态：{campaignStatusLabel(campaign.status)}</p>
            <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-[#e3e6ee] dark:bg-white/15">
              <div className="h-full rounded-full bg-[#1d1d1f] dark:bg-[#f5f5f7] transition-all" style={{ width: `${campaign.total_recipients ? Math.round((done / campaign.total_recipients) * 100) : 0}%` }} />
            </div>
            <p className="mt-3 text-[#42424a] dark:text-[#e8e8ec]">总计 {campaign.total_recipients} · 服务商已接受 {campaign.accepted_count} · 失败 {campaign.failed_count} · 待处理 {campaign.queued_count} · 已取消 {campaign.cancelled_count}</p>
            {!["COMPLETED", "PARTIALLY_FAILED", "FAILED", "CANCELLED"].includes(campaign.status) && (
              <button className="btn-ghost mt-4 !py-2.5" type="button" onClick={onCancel}>取消尚未发送的任务</button>
            )}
            {campaign.failed_count > 0 && ["PARTIALLY_FAILED", "FAILED"].includes(campaign.status) && (
              <button className="btn-ghost mt-4 !py-2.5" type="button" onClick={onRetryFailed}>仅重试失败任务</button>
            )}
            {(campaign.recipients ?? []).filter((r) => r.status === "FAILED" || r.status === "UNKNOWN").length > 0 && (
              <ul className="mt-4 space-y-1.5 text-[14px] text-[#42424a] dark:text-[#e8e8ec]">
                {(campaign.recipients ?? []).filter((r) => r.status === "FAILED" || r.status === "UNKNOWN").slice(0, 20).map((r) => (
                  <li key={r.id}>
                    {r.recipient_email} · {messageStatusLabel(r.status)}
                    {typeof r.attempt_count === "number" && r.attempt_count > 0 ? ` · 已尝试 ${r.attempt_count} 次` : ""}
                    {r.last_attempt_at ? ` · 最近尝试 ${formatDateTime(r.last_attempt_at)}` : ""}
                    {errorHint(r.last_error_code) ? <span className="block text-red-700 dark:text-red-300">{errorHint(r.last_error_code)}</span> : null}
                    {r.last_error_message ? <span className="block text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">{r.last_error_message}</span> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button className="btn-primary w-full sm:w-auto" type="button" disabled={busy} onClick={onSend}>
          {busy ? "正在创建任务…" : `确认发送给 ${parsed.valid.length} 人`}
        </button>
      </div>
    </>
  );
}
