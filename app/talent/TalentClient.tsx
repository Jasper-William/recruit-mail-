"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/layout/Notice";
import { gateLabel, inferCandidateName, scanStatusLabel, type CvScanStatus, type GateStatus } from "@/lib/v2/cv";

interface Result {
  id: string; title: string; url: string; snippet: string;
  domain: string; fileType: string; gateStatus: GateStatus;
  gateReason: string; candidateId: string | null;
}
interface HistoryItem {
  id: string; mode: string; query_text: string; candidate_name: string | null;
  keywords: string | null; result_count: number; created_at: string;
}

const GATE_STYLE: Record<GateStatus, string> = {
  ALLOWED: "bg-emerald-100/80 text-emerald-800",
  REVIEW: "bg-amber-100/80 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  BLOCKED: "bg-red-100/80 text-red-800 dark:bg-red-400/15 dark:text-red-200",
};

export function TalentClient() {
  const [mode, setMode] = useState<"JD" | "KEYWORD">("JD");
  const [jdText, setJdText] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [historyNote, setHistoryNote] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [names, setNames] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<Record<string, string>>({});

  const loadHistory = useCallback(async () => {
    const res = await fetch("/api/talent/search?page=1&pageSize=10");
    const data = await res.json().catch(() => null);
    if (!res.ok) { setHistoryNote(data?.error?.message || "搜索历史暂不可用"); return; }
    setHistoryNote("");
    setHistory(data.data.items ?? []);
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/talent/search?page=1&pageSize=10")
      .then((res) => res.json().catch(() => null).then((data) => ({ res, data })))
      .then(({ res, data }) => {
        if (cancelled) return;
        if (!res.ok) { setHistoryNote(data?.error?.message || "搜索历史暂不可用"); return; }
        setHistoryNote("");
        setHistory(data.data.items ?? []);
      })
      .catch(() => { if (!cancelled) setHistoryNote("搜索历史暂不可用"); });
    return () => { cancelled = true; };
  }, []);

  async function search() {
    setLoading(true); setError(""); setResults([]); setMessages({});
    const res = await fetch("/api/talent/search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, jdText, candidateName, keywords }),
    });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (!res.ok) { setError(data?.error?.message || "搜索失败"); return; }
    const found: Result[] = data.data.results ?? [];
    setResults(found);
    setNames(Object.fromEntries(found.map((r) => [r.id, inferCandidateName(r.title)])));
    void loadHistory();
  }

  async function createCandidate(r: Result) {
    setBusy((b) => ({ ...b, [r.id]: "candidate" }));
    const res = await fetch(`/api/talent/results/${r.id}/candidate`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fullName: names[r.id]?.trim() || undefined }),
    });
    const data = await res.json().catch(() => null);
    setBusy((b) => ({ ...b, [r.id]: "" }));
    if (!res.ok) {
      setMessages((m) => ({ ...m, [r.id]: data?.error?.message || "建档失败" }));
      return;
    }
    const candidate = data.data.candidate;
    setResults((list) => list.map((x) => x.id === r.id ? { ...x, candidateId: candidate.id } : x));
    setMessages((m) => ({ ...m, [r.id]: data.data.created ? `已建档：${candidate.full_name}` : `已在候选人库：${candidate.full_name}` }));
  }

  async function saveCv(r: Result) {
    let confirmReview = false;
    if (r.gateStatus === "REVIEW") {
      confirmReview = window.confirm(
        `${r.gateReason}\n\n来源：${r.url}\n\n确认该来源可信，并尝试保存其中的 PDF/DOCX 原始 CV？`);
      if (!confirmReview) return;
    }
    setBusy((b) => ({ ...b, [r.id]: "cv" }));
    const res = await fetch(`/api/talent/results/${r.id}/save-cv`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ candidateId: r.candidateId, confirmReview }),
    });
    const data = await res.json().catch(() => null);
    setBusy((b) => ({ ...b, [r.id]: "" }));
    if (!res.ok) {
      setMessages((m) => ({ ...m, [r.id]: data?.error?.message || "保存 CV 失败" }));
      return;
    }
    const status = data.data.cv?.scan_status as CvScanStatus | undefined;
    setMessages((m) => ({
      ...m,
      [r.id]: `${data.data.message || "CV 已保存"}${status ? `（${scanStatusLabel(status)}）` : ""}`,
    }));
  }

  return (
    <div className="space-y-6 text-left">
      <section className="glass rounded-[32px] p-7">
        <div className="flex gap-2" role="tablist" aria-label="搜索模式">
          <button type="button" role="tab" aria-selected={mode === "JD"} onClick={() => setMode("JD")}
            className={mode === "JD" ? "btn-primary" : "btn-ghost"}>JD 智能寻访</button>
          <button type="button" role="tab" aria-selected={mode === "KEYWORD"} onClick={() => setMode("KEYWORD")}
            className={mode === "KEYWORD" ? "btn-primary" : "btn-ghost"}>指定候选人 / 关键词</button>
        </div>
        {mode === "JD" ? (
          <textarea className="field mt-6 min-h-[180px]" placeholder="粘贴职位描述（JD）…" aria-label="职位描述（JD）" value={jdText} onChange={(e) => setJdText(e.target.value)} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <input className="field" placeholder="候选人姓名（可选）" aria-label="候选人姓名（可选）" value={candidateName} onChange={(e) => setCandidateName(e.target.value)} />
            <input className="field" placeholder="关键词，如 具身智能 算法 北京" aria-label="搜索关键词" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
          </div>
        )}
        <button className="btn-primary mt-6" type="button" onClick={search} disabled={loading}>
          {loading ? "搜索中…" : "开始寻访"}
        </button>
        <p className="mt-4 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
          搜索由 Exa 提供（PoC），结果会保存到搜索历史并标注来源可信度。
          登录墙平台不抓取；原始 CV 仅保存 PDF/DOCX，扫描通过后才可下载，30 天自动删除。
        </p>
      </section>
      {error && <Notice kind="error">{error}</Notice>}
      {results.length > 0 && (
        <section className="glass rounded-[32px] p-7">
          <h2 className="text-[20px] font-semibold">搜索结果（{results.length}）</h2>
          <ul className="mt-5 space-y-6">
            {results.map((r) => (
              <li key={r.id} className="border-b border-white/60 dark:border-white/10 pb-6 last:border-0 last:pb-0">
                <div className="flex flex-wrap items-center gap-2">
                  <a href={r.url} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{r.title}</a>
                  <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${GATE_STYLE[r.gateStatus]}`}>
                    {gateLabel(r.gateStatus)}
                  </span>
                  {r.fileType !== "UNKNOWN" && (
                    <span className="rounded-full bg-white/70 dark:bg-white/10 px-2.5 py-0.5 text-[12px] font-medium text-[#6e6e73] dark:text-[#b8b8c0]">{r.fileType}</span>
                  )}
                </div>
                <p className="mt-1 break-all text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{r.url}</p>
                <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{r.gateReason}</p>
                {r.snippet && <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed">{r.snippet}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-3">
                  {!r.candidateId && (
                    <input className="field max-w-[200px]" aria-label="候选人姓名（可修改）"
                      placeholder="候选人姓名" value={names[r.id] ?? ""}
                      onChange={(e) => setNames((n) => ({ ...n, [r.id]: e.target.value }))} />
                  )}
                  {r.candidateId ? (
                    <Link href={`/candidates/${r.candidateId}`} className="btn-ghost">查看候选人</Link>
                  ) : (
                    <button type="button" className="btn-ghost" disabled={busy[r.id] === "candidate"}
                      onClick={() => createCandidate(r)}>
                      {busy[r.id] === "candidate" ? "建档中…" : "一键建档"}
                    </button>
                  )}
                  <button type="button" className="btn-primary"
                    disabled={!r.candidateId || r.gateStatus === "BLOCKED" || busy[r.id] === "cv"}
                    title={!r.candidateId ? "请先一键建档" : r.gateStatus === "BLOCKED" ? r.gateReason : "保存原始 CV"}
                    onClick={() => saveCv(r)}>
                    {busy[r.id] === "cv" ? "保存中…" : "保存 CV"}
                  </button>
                  {!r.candidateId && r.gateStatus !== "BLOCKED" && (
                    <span className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">先建档，再保存 CV</span>
                  )}
                </div>
                {messages[r.id] && <p className="mt-3 text-[14px] font-medium" role="status">{messages[r.id]}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="glass rounded-[32px] p-7">
        <h2 className="text-[20px] font-semibold">搜索历史</h2>
        {historyNote && <p className="mt-3 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">{historyNote}</p>}
        {!historyNote && history.length === 0 && (
          <p className="mt-3 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无搜索记录。完成一次寻访后会显示在这里。</p>
        )}
        {history.length > 0 && (
          <ul className="mt-4 space-y-3">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/60 dark:border-white/10 pb-3 last:border-0">
                <div className="min-w-0">
                  <span className="rounded-full bg-white/70 dark:bg-white/10 px-2.5 py-0.5 text-[12px] font-semibold">
                    {h.mode === "JD" ? "JD 寻访" : "关键词"}
                  </span>
                  <span className="ml-2 text-[14px]">
                    {[h.candidate_name, h.keywords].filter(Boolean).join(" · ") || h.query_text.slice(0, 60)}
                  </span>
                </div>
                <span className="text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                  {h.result_count} 条 · {new Date(h.created_at).toLocaleString("zh-CN")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
