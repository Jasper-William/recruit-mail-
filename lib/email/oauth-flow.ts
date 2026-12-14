import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/db/supabase";
import { encryptSecret } from "@/lib/security/crypto";
import { writeAudit } from "@/lib/audit";
import { ApiError } from "@/lib/utils/api";

/** Create OAuth state + PKCE pair; verifier stays in an httpOnly cookie. */
export async function setOAuthState(provider: string): Promise<{ state: string; codeChallenge: string }> {
  const state = randomBytes(32).toString("base64url");
  const codeVerifier = randomBytes(32).toString("base64url");
  const codeChallenge = createHash("sha256").update(codeVerifier).digest("base64url");
  const store = await cookies();
  const cookieOpts = {
    httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: 600,
  };
  store.set(`oauth_state_${provider}`, state, cookieOpts);
  store.set(`oauth_verifier_${provider}`, codeVerifier, cookieOpts);
  return { state, codeChallenge };
}

/** Verify state and return the PKCE code verifier for token exchange. */
export async function verifyOAuthState(provider: string, state: string | null): Promise<string> {
  const store = await cookies();
  const expected = store.get(`oauth_state_${provider}`)?.value;
  const codeVerifier = store.get(`oauth_verifier_${provider}`)?.value;
  store.delete(`oauth_state_${provider}`);
  store.delete(`oauth_verifier_${provider}`);
  if (!state || !expected || state.length !== expected.length ||
      !timingSafeEqual(Buffer.from(state), Buffer.from(expected))) {
    throw new ApiError(400, "OAUTH_STATE_MISMATCH", "授权校验失败，请重新连接");
  }
  if (!codeVerifier) throw new ApiError(400, "OAUTH_STATE_MISMATCH", "授权校验失败，请重新连接");
  return codeVerifier;
}

/** Upsert an email account + encrypted credential for the session user. */
export async function saveConnectedAccount(input: {
  userId: string;
  provider: "OUTLOOK" | "GMAIL" | "SMTP";
  emailAddress: string;
  credentialJson: string;
  credentialType: "OAUTH" | "SMTP";
}) {
  const admin = supabaseAdmin();
  const email = input.emailAddress.trim().toLowerCase();
  const { data: existing } = await admin.from("email_accounts").select("*")
    .eq("user_id", input.userId).eq("provider", input.provider).eq("email_address", email).maybeSingle();
  const { count: defaultCount } = await admin.from("email_accounts")
    .select("id", { count: "exact", head: true })
    .eq("user_id", input.userId).eq("is_default", true);
  let account = existing;
  if (account) {
    const { data, error: updateError } = await admin.from("email_accounts").update({
      connection_status: "CONNECTED", last_verified_at: new Date().toISOString(),
      // Reconnecting the only mailbox restores it as default sender.
      ...((defaultCount ?? 0) === 0 ? { is_default: true } : {}),
    }).eq("id", account.id).select("*").single();
    if (updateError || !data) throw new ApiError(500, "SAVE_FAILED", "保存邮箱账号失败");
    account = data ?? account;
  } else {
    const { data, error } = await admin.from("email_accounts").insert({
      user_id: input.userId, provider: input.provider, email_address: email,
      connection_status: "CONNECTED", is_default: (defaultCount ?? 0) === 0,
      last_verified_at: new Date().toISOString(),
    }).select("*").single();
    if (error || !data) throw new ApiError(500, "SAVE_FAILED", "保存邮箱账号失败");
    account = data;
  }
  const encrypted = encryptSecret(input.credentialJson);
  const { data: cred } = await admin.from("email_credentials").select("id")
    .eq("email_account_id", account.id).maybeSingle();
  // A CONNECTED account without a stored credential can never send;
  // surface the failure instead of reporting a false success.
  const { error: credError } = cred
    ? await admin.from("email_credentials").update({
        credential_type: input.credentialType, encrypted_payload: encrypted,
        encryption_version: "v1", updated_at: new Date().toISOString(),
      }).eq("id", cred.id)
    : await admin.from("email_credentials").insert({
        email_account_id: account.id, credential_type: input.credentialType,
        encrypted_payload: encrypted, encryption_version: "v1",
      });
  if (credError) throw new ApiError(500, "SAVE_FAILED", "保存邮箱凭证失败，请重新连接");
  await writeAudit(input.userId, "EMAIL_ACCOUNT_CONNECTED", "email_account", account.id, { provider: input.provider });
  return account;
}
