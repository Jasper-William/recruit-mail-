"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/layout/Notice";
import { apiFetch } from "@/components/ui/client-api";

interface Result { email: string; status: "invited" | "exists" | "failed"; message?: string }

const STATUS_LABEL: Record<Result["status"], string> = {
  invited: "已邀请",
  exists: "已存在账号",
  failed: "失败",
};

export function BulkInviteClient() {
  const router = useRouter();
  const [emails, setEmails] = useState("");
  const [role, setRole] = useState<"USER" | "ADMIN">("USER");
  const [results, setResults] = useState<Result[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(""); setNotice(""); setResults([]); setBusy(true);
    try {
      const r = await apiFetch<{ results: Result[]; invited: number; invalidCount: number; duplicateCount: number }>(
        "/api/admin/users/bulk-invite",
        { method: "POST", body: JSON.stringify({ emails, role }) },
      );
      setResults(r.results);
      setNotice(`批量邀请完成：成功 ${r.invited} 个，无效 ${r.invalidCount} 个，重复 ${r.duplicateCount} 个。`);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "批量邀请失败");
    } finally { setBusy(false); }
  }

  return (
    <div className="glass space-y-4 rounded-[36px] px-7 py-8 sm:px-10">
      <h2 className="text-[19px] font-semibold">批量邀请</h2>
      {error && <Notice kind="error">{error}</Notice>}
      {notice && <Notice kind="success">{notice}</Notice>}
      <p className="text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
        粘贴邮箱，一行一个，单次最多 50 个。已存在账号会自动跳过，逐个显示结果。
      </p>
      <textarea className="field min-h-[120px]" value={emails}
        onChange={(e) => setEmails(e.target.value)} placeholder={"a@example.com\nb@example.com"} aria-label="邀请邮箱列表，每行一个" />
      <div className="flex flex-wrap items-center gap-3">
        <select className="field !w-40" value={role}
          onChange={(e) => setRole(e.target.value as "USER" | "ADMIN")} aria-label="角色">
          <option value="USER">普通用户</option>
          <option value="ADMIN">管理员</option>
        </select>
        <button className="btn-primary" type="button" disabled={busy || !emails.trim()} onClick={submit}>
          {busy ? "邀请中…" : "批量发送邀请"}
        </button>
      </div>
      {results.length > 0 && (
        <div className="space-y-2">
          {results.map((r) => (
            <div key={r.email} className="flex flex-wrap justify-between gap-2 rounded-2xl bg-white/55 dark:bg-white/10 px-4 py-3 text-[14px]">
              <span className="font-medium">{r.email}</span>
              <span className="text-[#6e6e73] dark:text-[#b8b8c0]">{STATUS_LABEL[r.status]}{r.message ? ` · ${r.message}` : ""}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
