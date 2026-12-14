import { supabaseAdmin } from "@/lib/db/supabase";
import { decryptSecret, encryptSecret } from "@/lib/security/crypto";
import { ApiError } from "@/lib/utils/api";
import { createSmtpProvider, type SmtpConfig } from "./providers/smtp";
import { createGmailProvider, createOutlookProvider, type OAuthCredential } from "./providers/oauth";
import type { EmailProvider } from "./providers/types";

export interface EmailAccountRow {
  id: string; user_id: string; provider: "OUTLOOK" | "GMAIL" | "SMTP";
  email_address: string; connection_status: string; is_default: boolean;
  last_verified_at: string | null; created_at: string;
}

/** Load an account and verify ownership server-side. Never trust client user_id. */
export async function getOwnedAccount(userId: string, accountId: string): Promise<EmailAccountRow> {
  const { data, error } = await supabaseAdmin()
    .from("email_accounts").select("*").eq("id", accountId).single();
  if (error || !data) throw new ApiError(404, "EMAIL_ACCOUNT_NOT_FOUND", "发件邮箱不存在");
  if (data.user_id !== userId) throw new ApiError(403, "FORBIDDEN", "你没有权限使用此发件邮箱");
  if (data.connection_status !== "CONNECTED")
    throw new ApiError(400, "EMAIL_NOT_CONNECTED", "邮箱授权已失效，请重新连接");
  return data as EmailAccountRow;
}

export async function providerForAccount(account: EmailAccountRow): Promise<EmailProvider> {
  const { data, error } = await supabaseAdmin()
    .from("email_credentials").select("encrypted_payload")
    .eq("email_account_id", account.id).single();
  if (error || !data) throw new ApiError(400, "EMAIL_NOT_CONNECTED", "邮箱凭证缺失，请重新连接");
  const decrypted = decryptSecret(data.encrypted_payload as string);
  if (account.provider === "SMTP") return createSmtpProvider(JSON.parse(decrypted) as SmtpConfig);
  const cred = JSON.parse(decrypted) as OAuthCredential;
  const persistRefreshed = async (updated: OAuthCredential) => {
    await supabaseAdmin().from("email_credentials").update({
      encrypted_payload: encryptSecret(JSON.stringify(updated)),
      encryption_version: "v1",
      updated_at: new Date().toISOString(),
    }).eq("email_account_id", account.id);
  };
  return account.provider === "OUTLOOK"
    ? createOutlookProvider(cred, persistRefreshed)
    : createGmailProvider(cred, persistRefreshed);
}

export async function checkSuppression(emails: string[]): Promise<Set<string>> {
  if (emails.length === 0) return new Set();
  const { data, error } = await supabaseAdmin()
    .from("suppression_entries").select("email_normalized").in("email_normalized", emails);
  // Fail closed: never send when the do-not-contact list cannot be checked.
  if (error) throw new ApiError(503, "SUPPRESSION_CHECK_FAILED", "勿扰名单校验失败，已暂停发送，请稍后重试");
  return new Set((data ?? []).map((r: { email_normalized: string }) => r.email_normalized));
}
