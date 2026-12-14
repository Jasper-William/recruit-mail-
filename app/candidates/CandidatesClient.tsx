"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/layout/Notice";

interface Candidate { id: string; full_name: string; email: string | null; current_title: string | null; current_company: string | null; source: string; status: string }
const SOURCE: Record<string, string> = { MANUAL: "手动添加", AI_SEARCH: "AI 搜索", EMAIL_CONTACT_IMPORT: "联系人导入" };

export function CandidatesClient() {
  const [list, setList] = useState<Candidate[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [q, setQ] = useState("");
  const [form, setForm] = useState({ fullName: "", email: "", phone: "", currentTitle: "", currentCompany: "", location: "", summary: "" });
  const [importText, setImportText] = useState("");

  const load = useCallback(() => {
    fetch(`/api/candidates${q ? `?q=${encodeURIComponent(q)}` : ""}`)
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (!res.ok) { setError(data?.error?.message || "加载候选人失败"); return; }
        setError(""); setList(data.data ?? []);
      })
      .catch(() => setError("加载候选人失败"));
  }, [q]);
  useEffect(load, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault(); setNotice("");
    const res = await fetch("/api/candidates", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(form) });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error?.message || "添加失败"); return; }
    setForm({ fullName: "", email: "", phone: "", currentTitle: "", currentCompany: "", location: "", summary: "" });
    setNotice("候选人已添加"); load();
  }
  async function importContacts() {
    setNotice("");
    const res = await fetch("/api/candidates/import", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text: importText }) });
    const data = await res.json().catch(() => null);
    if (!res.ok) { setError(data?.error?.message || "导入失败"); return; }
    setNotice(`导入完成：新增 ${data.data.inserted}，已存在 ${data.data.skippedExisting}，无效 ${data.data.invalid}`);
    setImportText(""); load();
  }

  return (
    <div className="space-y-6 text-left">
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <section className="glass rounded-[32px] p-7">
        <h2 className="text-[20px] font-semibold">添加候选人</h2>
        <form onSubmit={add} className="mt-5 grid gap-4 sm:grid-cols-2">
          <input className="field" required placeholder="姓名 *" aria-label="候选人姓名（必填）" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          <input className="field" type="email" placeholder="邮箱" aria-label="候选人邮箱" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className="field" type="tel" placeholder="电话" aria-label="候选人电话" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <input className="field" placeholder="城市" aria-label="候选人城市" value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} />
          <input className="field" placeholder="当前职位" aria-label="当前职位" value={form.currentTitle} onChange={(e) => setForm({ ...form, currentTitle: e.target.value })} />
          <input className="field" placeholder="当前公司" aria-label="当前公司" value={form.currentCompany} onChange={(e) => setForm({ ...form, currentCompany: e.target.value })} />
          <textarea className="field min-h-[100px] sm:col-span-2" placeholder="候选人简介（背景、亮点、跟进要点）" aria-label="候选人简介" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
          <button className="btn-primary sm:col-span-2" type="submit">添加</button>
        </form>
      </section>
      <section className="glass rounded-[32px] p-7">
        <h2 className="text-[20px] font-semibold">导入邮件联系人</h2>
        <p className="mt-2 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">每行一位：姓名 &lt;邮箱&gt;，或直接粘贴邮箱。</p>
        <textarea className="field mt-4 min-h-[110px]" value={importText} onChange={(e) => setImportText(e.target.value)} placeholder={"张三 <zhangsan@example.com>\nlisi@example.com"} aria-label="导入邮件联系人，每行一个" />
        <button className="btn-ghost mt-4" type="button" onClick={importContacts} disabled={!importText.trim()}>导入联系人</button>
      </section>
      <section className="glass rounded-[32px] p-7">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h2 className="text-[20px] font-semibold">全部候选人（{list.length}）</h2>
          <input className="field max-w-[260px]" placeholder="搜索姓名或邮箱" aria-label="搜索候选人姓名或邮箱" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length === 0 ? <p className="mt-6 text-[15px] text-[#6e6e73] dark:text-[#b8b8c0]">暂无候选人，先添加或导入。</p> : (
          <ul className="mt-5 divide-y divide-white/60 dark:divide-white/10">
            {list.map((c) => (
              <li key={c.id} className="py-4">
                <Link href={`/candidates/${c.id}`} className="font-semibold hover:underline">{c.full_name}</Link>
                <p className="mt-1 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
                  {[c.current_title, c.current_company, c.email, SOURCE[c.source] ?? c.source].filter(Boolean).join(" · ")}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
