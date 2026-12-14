"use client";
import { useState } from "react";
import { Notice } from "@/components/layout/Notice";

interface Result { title: string; url: string; snippet: string }

export function TalentClient() {
  const [mode, setMode] = useState<"JD" | "KEYWORD">("JD");
  const [jdText, setJdText] = useState("");
  const [candidateName, setCandidateName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function search() {
    setLoading(true); setError(""); setResults([]);
    const res = await fetch("/api/talent/search", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, jdText, candidateName, keywords }),
    });
    const data = await res.json().catch(() => null);
    setLoading(false);
    if (!res.ok) { setError(data?.error?.message || "搜索失败"); return; }
    setResults(data.data.results ?? []);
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
          <textarea className="field mt-6 min-h-[180px]" placeholder="粘贴职位描述（JD）…" value={jdText} onChange={(e) => setJdText(e.target.value)} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <input className="field" placeholder="候选人姓名（可选）" value={candidateName} onChange={(e) => setCandidateName(e.target.value)} />
            <input className="field" placeholder="关键词，如 具身智能 算法 北京" value={keywords} onChange={(e) => setKeywords(e.target.value)} />
          </div>
        )}
        <button className="btn-primary mt-6" type="button" onClick={search} disabled={loading}>
          {loading ? "搜索中…" : "开始寻访"}
        </button>
        <p className="mt-4 text-[13px] text-[#6e6e73]">搜索由 Exa 提供（PoC）。未配置时将明确提示，不会生成虚假结果。</p>
      </section>
      {error && <Notice kind="error">{error}</Notice>}
      {results.length > 0 && (
        <section className="glass rounded-[32px] p-7">
          <h2 className="text-[20px] font-semibold">搜索结果（{results.length}）</h2>
          <ul className="mt-5 space-y-5">
            {results.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noreferrer" className="font-semibold hover:underline">{r.title}</a>
                <p className="mt-1 break-all text-[13px] text-[#6e6e73]">{r.url}</p>
                {r.snippet && <p className="mt-2 line-clamp-3 text-[14px] leading-relaxed">{r.snippet}</p>}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
