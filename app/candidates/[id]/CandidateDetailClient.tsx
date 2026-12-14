"use client";
import { useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/layout/Notice";

export function CandidateDetailClient({ id, status, email }: { id: string; status: string; email: string | null }) {
  const [current, setCurrent] = useState(status);
  const [error, setError] = useState("");
  async function update(next: string) {
    const res = await fetch(`/api/candidates/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: next }) });
    if (!res.ok) { const d = await res.json().catch(() => null); setError(d?.error?.message || "更新失败"); return; }
    setCurrent(next);
  }
  return (
    <div className="mt-7 space-y-4">
      {error && <Notice kind="error">{error}</Notice>}
      <label className="block text-[14px] font-medium">跟进状态
        <select className="field mt-2 max-w-[240px]" value={current} onChange={(e) => update(e.target.value)}>
          <option value="NEW">新候选人</option>
          <option value="CONTACTED">已联系</option>
          <option value="IN_PROCESS">推进中</option>
          <option value="ARCHIVED">已归档</option>
        </select>
      </label>
      {email && <Link href="/ai-send" className="btn-primary">用 AI 起草触达邮件</Link>}
    </div>
  );
}
