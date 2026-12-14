"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/components/ui/client-api";

/** Admin cancel / retry-failed for one campaign; UNKNOWN never auto-retried. */
export function QueueActions({
  campaignId,
  cancellable,
  failed,
}: {
  campaignId: string;
  cancellable: number;
  failed: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<"cancel" | "retry" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function act(action: "cancel" | "retry-failed") {
    setBusy(action === "cancel" ? "cancel" : "retry");
    setMessage(""); setError("");
    try {
      const data = await apiFetch<{ cancelled?: number; requeued?: number }>(
        `/api/admin/queue/${campaignId}`,
        { method: "POST", body: JSON.stringify({ action }) },
      );
      setMessage(
        action === "cancel"
          ? `已取消 ${data.cancelled ?? 0} 封未发送邮件。`
          : `已重新排队 ${data.requeued ?? 0} 封失败邮件。`,
      );
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(null);
    }
  }

  if (cancellable === 0 && failed === 0) return <span className="text-[#6e6e73] dark:text-[#b8b8c0]">—</span>;
  return (
    <span className="block">
      <span className="flex flex-wrap gap-2">
        {cancellable > 0 && (
          <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button"
            disabled={busy !== null} onClick={() => act("cancel")}>
            {busy === "cancel" ? "取消中…" : `取消未发送（${cancellable}）`}
          </button>
        )}
        {failed > 0 && (
          <button className="btn-ghost !px-4 !py-2 text-[14px]" type="button"
            disabled={busy !== null} onClick={() => act("retry-failed")}>
            {busy === "retry" ? "排队中…" : `重试失败（${failed}）`}
          </button>
        )}
      </span>
      {message && <span className="mt-2 block text-[13px] text-[#3f6d4e] dark:text-[#93d3a8]">{message}</span>}
      {error && <span className="mt-2 block text-[13px] text-[#b3261e] dark:text-[#ff9d94]">{error}</span>}
    </span>
  );
}
