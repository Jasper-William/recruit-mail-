"use client";

import Link from "next/link";
import { providerLabel } from "@/lib/email/labels";
import { useCallback, useEffect, useRef, useState } from "react";
import { Notice } from "@/components/layout/Notice";
import { apiFetch, newIdempotencyKey, type EmailAccount } from "@/components/ui/client-api";

type Mode = "JD" | "RESUME" | "JD_RESUME";

export function AiSendClient({ initialCandidateEmail = "", initialCandidateName = "" }: {
  initialCandidateEmail?: string; initialCandidateName?: string;
}) {
  const [mode, setMode] = useState<Mode>("JD_RESUME");
  const [jdText, setJdText] = useState("");
  const [resumeText, setResumeText] = useState("");
  const [candidateName, setCandidateName] = useState(initialCandidateName);
  const [candidateEmail, setCandidateEmail] = useState(initialCandidateEmail);
  const [jobTitle, setJobTitle] = useState("");
  const [language, setLanguage] = useState<"zh-CN" | "en">("zh-CN");
  const [tone, setTone] = useState("professional");
  const [purpose, setPurpose] = useState("invite");
  const [additional, setAdditional] = useState("");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [accounts, setAccounts] = useState<EmailAccount[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(true);
  const [accountsError, setAccountsError] = useState("");
  const [accountId, setAccountId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);
  const [confirmSend, setConfirmSend] = useState(false);
  const idempotencyKey = useRef(newIdempotencyKey());

  const loadAccounts = useCallback(() => {
    apiFetch<EmailAccount[]>("/api/email-accounts")
      .then((list) => {
        setAccounts(list);
        setAccountsError("");
        const usable = list.find((a) => a.is_default && a.connection_status === "CONNECTED")
          ?? list.find((a) => a.connection_status === "CONNECTED");
        if (usable) setAccountId(usable.id);
      })
      .catch((e: unknown) => {
        // A load failure is not "no mailbox connected" — say so plainly
        // instead of steering the user to reconnect a healthy mailbox.
        setAccountsError(e instanceof Error ? e.message : "请求失败，请稍后重试");
      })
      .finally(() => setAccountsLoading(false));
  }, []);
  useEffect(loadAccounts, [loadAccounts]);
  function retryAccounts() {
    setAccountsLoading(true);
    setAccountsError("");
    loadAccounts();
  }

  async function readFile(file: File, setter: (t: string) => void) {
    setError("");
    if (file.size > 5 * 1024 * 1024) { setError("文件过大，请控制在 5MB 以内。"); return; }
    if (file.name.toLowerCase().endsWith(".txt")) { setter(await file.text()); return; }
    const form = new FormData();
    form.append("file", file);
    try {
      const res = await fetch("/api/files/extract", { method: "POST", body: form });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) throw new Error(json?.error?.message || "文件解析失败，请粘贴文本");
      setter(json.data.text as string);
    } catch (e) { setError(e instanceof Error ? e.message : "文件解析失败，请粘贴文本"); }
  }

  async function onGenerate() {
    setError(""); setNotice("");
    setGenerating(true);
    try {
      const draft = await apiFetch<{ subject: string; body: string; notes: string[] }>("/api/ai/generate-email", {
        method: "POST",
        body: JSON.stringify({
          mode,
          jdText: mode === "RESUME" ? "" : jdText,
          resumeText: mode === "JD" ? "" : resumeText,
          candidateName, candidateEmail, jobTitle, language, tone, purpose,
          additionalInstructions: additional,
        }),
      });
      setSubject(draft.subject); setBody(draft.body); setNotes(draft.notes ?? []);
      setConfirmSend(false);
      setNotice("草稿已生成。AI 不会自动发送，请审核编辑后再发送。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成失败，请重试");
    } finally { setGenerating(false); }
  }

  async function onSend() {
    setError(""); setNotice("");
    if (!accountId) { setError("请先选择发件邮箱。"); return; }
    if (!candidateEmail.trim()) { setError("请填写候选人邮箱。"); return; }
    if (!subject.trim() || !body.trim()) { setError("标题和正文必填。"); return; }
    if (!confirmSend) { setError("请先勾选发送确认。"); return; }
    setSending(true);
    try {
      await apiFetch("/api/emails/send", {
        method: "POST",
        body: JSON.stringify({ emailAccountId: accountId, recipientEmail: candidateEmail.trim(), subject, body, source: "AI_ASSISTED", idempotencyKey: idempotencyKey.current }),
      });
      idempotencyKey.current = newIdempotencyKey();
      setNotice("邮件已提交给发件服务商。服务商接受不等于已送达，可在邮件历史中查看状态。");
    } catch (e) {
      setError(e instanceof Error ? e.message : "发送失败");
    } finally { setSending(false); }
  }

  const modes: { value: Mode; label: string }[] = [
    { value: "JD", label: "基于 JD" },
    { value: "RESUME", label: "基于简历" },
    { value: "JD_RESUME", label: "JD + 简历" },
  ];

  return (
    <>
      <div className="glass space-y-7 rounded-[36px] px-7 py-9 sm:px-10">
        {error && <Notice kind="error">{error}</Notice>}
        {accountsError && (
          <Notice kind="error">
            发件邮箱加载失败：{accountsError}。这不代表邮箱未连接，请稍后重试。
            <button type="button" className="ml-2 font-semibold underline" onClick={retryAccounts}>重试</button>
          </Notice>
        )}
        {notice && <Notice kind="success">{notice}</Notice>}

        <div className="grid grid-cols-3 gap-2 rounded-full bg-white/50 dark:bg-white/10 p-1.5" role="tablist" aria-label="生成模式">
          {modes.map((m) => (
            <button key={m.value} type="button" role="tab" aria-selected={mode === m.value}
              onClick={() => setMode(m.value)}
              className={`whitespace-nowrap rounded-full px-2 py-2.5 text-[13px] font-semibold transition sm:px-3 sm:text-[15px] ${mode === m.value ? "bg-[#1d1d1f] text-white dark:bg-[#f5f5f7] dark:text-[#1d1d1f]" : "text-[#42424a] dark:text-[#e8e8ec] hover:bg-white/80 dark:hover:bg-white/15"}`}>
              {m.label}
            </button>
          ))}
        </div>

        {mode !== "RESUME" && (
          <div>
            <label className="block text-[15px] font-semibold">JD 内容
              <textarea className="field mt-2 min-h-[150px]" value={jdText} onChange={(e) => setJdText(e.target.value)} placeholder="粘贴岗位 JD…" />
            </label>
            <label className="btn-ghost mt-3 cursor-pointer !px-5 !py-2.5 text-[14px]">上传 JD 文件（TXT / PDF / DOCX）
              <input type="file" accept=".txt,.pdf,.docx" className="hidden" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0], setJdText)} />
            </label>
          </div>
        )}
        {mode !== "JD" && (
          <div>
            <label className="block text-[15px] font-semibold">简历内容
              <textarea className="field mt-2 min-h-[150px]" value={resumeText} onChange={(e) => setResumeText(e.target.value)} placeholder="粘贴候选人简历文本…简历只用于本次生成，不会长期保存原文件。" />
            </label>
            <label className="btn-ghost mt-3 cursor-pointer !px-5 !py-2.5 text-[14px]">上传简历文件（TXT / PDF / DOCX）
              <input type="file" accept=".txt,.pdf,.docx" className="hidden" onChange={(e) => e.target.files?.[0] && readFile(e.target.files[0], setResumeText)} />
            </label>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-[15px] font-semibold">候选人邮箱（发送必填）
            <input className="field mt-2" type="email" value={candidateEmail} onChange={(e) => setCandidateEmail(e.target.value)} placeholder="candidate@example.com" />
          </label>
          <label className="block text-[15px] font-semibold">候选人姓名（可选）
            <input className="field mt-2" value={candidateName} onChange={(e) => setCandidateName(e.target.value)} />
          </label>
          <label className="block text-[15px] font-semibold">目标岗位（可选）
            <input className="field mt-2" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
          </label>
          <label className="block text-[15px] font-semibold">补充要求（可选）
            <input className="field mt-2" value={additional} onChange={(e) => setAdditional(e.target.value)} />
          </label>
          <label className="block text-[15px] font-semibold">邮件语言
            <select className="field mt-2" value={language} onChange={(e) => setLanguage(e.target.value as "zh-CN" | "en")}>
              <option value="zh-CN">中文</option><option value="en">English</option>
            </select>
          </label>
          <label className="block text-[15px] font-semibold">语气
            <select className="field mt-2" value={tone} onChange={(e) => setTone(e.target.value)}>
              <option value="professional">专业正式</option><option value="friendly">友好自然</option><option value="concise">简洁直接</option>
            </select>
          </label>
          <label className="block text-[15px] font-semibold">邮件目的
            <select className="field mt-2" value={purpose} onChange={(e) => setPurpose(e.target.value)}>
              <option value="invite">招聘邀约</option><option value="intro">初次联系</option><option value="role">岗位介绍</option>
            </select>
          </label>
        </div>

        <button className="btn-primary" type="button" disabled={generating} onClick={onGenerate}>
          {generating ? "正在生成…" : subject ? "重新生成草稿" : "生成邮件草稿"}
        </button>

        {(subject || body) && (
          <div className="space-y-5 rounded-3xl bg-white/55 dark:bg-white/10 px-6 py-6">
            <p className="text-[17px] font-semibold">草稿（可编辑）</p>
            {notes.length > 0 && (
              <Notice kind="info">请人工核实：{notes.join("；")}</Notice>
            )}
            <label className="block text-[15px] font-semibold">标题
              <input className="field mt-2" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={300} />
            </label>
            <label className="block text-[15px] font-semibold">正文
              <textarea className="field mt-2 min-h-[220px]" value={body} onChange={(e) => setBody(e.target.value)} />
            </label>
            <label className="block text-[15px] font-semibold">发件邮箱
              {accountsError ? (
                <span className="mt-2 block text-[15px] font-normal text-red-700 dark:text-red-300">
                  发件邮箱加载失败：{accountsError}。
                  <button type="button" className="font-semibold underline" onClick={retryAccounts}>重试加载</button>
                </span>
              ) : accountsLoading ? (
                <span className="mt-2 block text-[15px] font-normal text-[#6e6e73] dark:text-[#b8b8c0]">正在加载发件邮箱…</span>
              ) : accounts.length === 0 ? (
                <span className="mt-2 block text-[15px] font-normal text-[#6e6e73] dark:text-[#b8b8c0]">暂无可用邮箱。<Link className="font-semibold underline" href="/email-accounts">去连接邮箱</Link></span>
              ) : (
                <select className="field mt-2" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <option value="">请选择发件邮箱</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id} disabled={a.connection_status !== "CONNECTED"}>
                      {a.email_address}（{providerLabel(a.provider)}{a.connection_status !== "CONNECTED" ? " · 授权失效" : ""}）
                    </option>
                  ))}
                </select>
              )}
            </label>
            <label className="flex items-start gap-3 text-[15px]">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={confirmSend} onChange={(e) => setConfirmSend(e.target.checked)} />
              <span>我已核对发件账号、收件人（{candidateEmail || "未填写"}）、标题和正文，确认发送这一封邮件。</span>
            </label>
            <button className="btn-primary" type="button" disabled={sending} onClick={onSend}>
              {sending ? "正在发送…" : "发送邮件"}
            </button>
          </div>
        )}
      </div>
    </>
  );
}
