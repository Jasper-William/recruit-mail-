"use client";
import { useState } from "react";
import Link from "next/link";
import { Notice } from "@/components/layout/Notice";
import { scanStatusLabel, type CvScanStatus } from "@/lib/v2/cv";

export interface CandidateCvItem {
  id: string;
  filename: string;
  source_url: string;
  size_bytes: number;
  scan_status: CvScanStatus;
  scan_detail: string;
  expires_at: string;
  created_at: string;
  downloadable: boolean;
  downloadReason: string;
}

const SCAN_STYLE: Record<CvScanStatus, string> = {
  CLEAN: "bg-emerald-100/80 text-emerald-800",
  PENDING: "bg-amber-100/80 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  SCANNING: "bg-amber-100/80 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  NOT_CONFIGURED: "bg-amber-100/80 text-amber-800 dark:bg-amber-400/15 dark:text-amber-200",
  INFECTED: "bg-red-100/80 text-red-800 dark:bg-red-400/15 dark:text-red-200",
  ERROR: "bg-red-100/80 text-red-800 dark:bg-red-400/15 dark:text-red-200",
  QUARANTINED: "bg-red-100/80 text-red-800 dark:bg-red-400/15 dark:text-red-200",
  EXPIRED: "bg-stone-200/80 text-stone-700",
  DELETED: "bg-stone-200/80 text-stone-700",
};

export function CandidateCvList({ candidateId, cvs, cvsError }: {
  candidateId: string; cvs: CandidateCvItem[]; cvsError: string;
}) {
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState("");

  async function download(cv: CandidateCvItem) {
    setBusyId(cv.id); setError("");
    const res = await fetch(`/api/candidates/${candidateId}/cvs/${cv.id}/download`, { method: "POST" });
    const data = await res.json().catch(() => null);
    setBusyId("");
    if (!res.ok || !data?.data?.url) {
      setError(data?.error?.message || "下载失败");
      return;
    }
    window.open(data.data.url, "_blank", "noreferrer");
  }

  return (
    <section className="mt-8 border-t border-white/60 dark:border-white/10 pt-6">
      <h2 className="text-[18px] font-semibold">原始 CV</h2>
      <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
        仅扫描通过的文件可下载；原始 CV 保存 30 天后自动删除。
      </p>
      {error && <div className="mt-4"><Notice kind="error">{error}</Notice></div>}
      {cvsError && <p className="mt-4 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">{cvsError}</p>}
      {!cvsError && cvs.length === 0 && (
        <p className="mt-4 text-[14px] text-[#6e6e73] dark:text-[#b8b8c0]">
          暂无 CV。在「AI 寻访」结果中建档后，可保存公开的 PDF/DOCX 原始 CV。
        </p>
      )}
      {cvs.length > 0 && (
        <ul className="mt-4 space-y-4">
          {cvs.map((cv) => (
            <li key={cv.id} className="glass-soft rounded-[24px] p-5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{cv.filename}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-[12px] font-semibold ${SCAN_STYLE[cv.scan_status]}`}>
                  {scanStatusLabel(cv.scan_status)}
                </span>
              </div>
              <p className="mt-2 break-all text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                来源：<a href={cv.source_url} target="_blank" rel="noreferrer" className="hover:underline">{cv.source_url}</a>
              </p>
              <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">
                {(cv.size_bytes / 1024).toFixed(0)} KB · 保存于 {new Date(cv.created_at).toLocaleString("zh-CN")}
                {" · "}到期 {new Date(cv.expires_at).toLocaleString("zh-CN")}
              </p>
              {cv.scan_detail && <p className="mt-1 text-[13px] text-[#6e6e73] dark:text-[#b8b8c0]">{cv.scan_detail}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" className="btn-primary"
                  disabled={!cv.downloadable || busyId === cv.id}
                  title={cv.downloadReason}
                  onClick={() => download(cv)}>
                  {busyId === cv.id ? "生成链接…" : "下载 CV"}
                </button>
                {!cv.downloadable && (
                  <span className="text-[13px] font-medium text-[#6e6e73] dark:text-[#b8b8c0]">{cv.downloadReason}</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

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
