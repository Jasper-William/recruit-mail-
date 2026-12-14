"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/components/ui/client-api";

/** Disable/restore via the existing admin users PATCH logic. */
export function UserStatusActions({ userId, status }: { userId: string; status: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function change(next: "DISABLED" | "ACTIVE") {
    setBusy(true);
    setError("");
    try {
      await apiFetch("/api/admin/users", {
        method: "PATCH",
        body: JSON.stringify({ userId, status: next }),
      });
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "操作失败");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="block">
      <span className="flex flex-wrap gap-2">
        {status === "ACTIVE" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => change("DISABLED")}
            className="btn-ghost !px-4 !py-2 text-[14px]"
          >
            停用账号
          </button>
        )}
        {status === "DISABLED" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => change("ACTIVE")}
            className="btn-primary !px-4 !py-2 text-[14px]"
          >
            恢复账号
          </button>
        )}
      </span>
      {error && <span className="mt-2 block text-[13px] text-[#b3261e] dark:text-[#ff9d94]">{error}</span>}
    </span>
  );
}
