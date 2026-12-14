"use client";

import { useState } from "react";
import { apiFetch } from "@/components/ui/client-api";

/**
 * Per-invited-user actions on the admin dashboard: resend the invite email
 * (existing logic) or generate a copyable invite link as a delivery
 * fallback. The generated link is shown once to the admin for copying and
 * is never stored client-side beyond this component's state.
 */
export function InviteActions({ userId, email }: { userId: string; email: string }) {
  const [busy, setBusy] = useState<"resend" | "copy" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [link, setLink] = useState("");

  async function resend() {
    setBusy("resend"); setMessage(""); setError("");
    try {
      await apiFetch("/api/admin/users/resend-invite", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setMessage(`邀请邮件已重新发送至 ${email}，请提醒对方查收（包括垃圾邮件）。`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "重发失败");
    } finally {
      setBusy(null);
    }
  }

  async function copyLink() {
    setBusy("copy"); setMessage(""); setError("");
    try {
      const data = await apiFetch<{ inviteLink: string }>("/api/admin/users/invite-link", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      setLink(data.inviteLink);
      try {
        await navigator.clipboard.writeText(data.inviteLink);
        setMessage("邀请链接已复制，可通过微信等渠道发给同事。链接有有效期，请勿转发给他人。");
      } catch {
        setMessage("邀请链接已生成，请手动复制下方链接发给同事。链接有有效期，请勿转发给他人。");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "生成邀请链接失败");
    } finally {
      setBusy(null);
    }
  }

  return (
    <span className="block">
      <span className="flex flex-wrap gap-2">
        <button
          className="btn-ghost !px-4 !py-2 text-[14px]"
          type="button"
          disabled={busy !== null}
          onClick={resend}
        >
          {busy === "resend" ? "发送中…" : "重发邀请"}
        </button>
        <button
          className="btn-ghost !px-4 !py-2 text-[14px]"
          type="button"
          disabled={busy !== null}
          onClick={copyLink}
        >
          {busy === "copy" ? "生成中…" : "复制邀请链接"}
        </button>
      </span>
      {message && <span className="mt-2 block text-[13px] text-[#3f6d4e] dark:text-[#93d3a8]">{message}</span>}
      {error && <span className="mt-2 block text-[13px] text-[#b3261e] dark:text-[#ff9d94]">{error}</span>}
      {link && (
        <input
          className="field mt-2 !py-2 text-[13px]"
          readOnly
          value={link}
          aria-label={`${email} 的邀请链接`}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </span>
  );
}
