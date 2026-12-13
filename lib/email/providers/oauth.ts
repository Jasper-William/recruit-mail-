import { ProviderError, type EmailProvider, type SendEmailInput } from "./types";

/**
 * Outlook (Microsoft Graph, delegated Mail.Send) and Gmail
 * (gmail.send scope) adapters. Refresh tokens are decrypted server-side
 * by the caller and never reach the browser.
 */
export interface OAuthCredential {
  refreshToken: string;
  accessToken?: string;
  expiresAt?: string;
}

/** Called with the updated credential after a token refresh (rotation-safe). */
export type CredentialRefreshHandler = (cred: OAuthCredential) => Promise<void>;

async function microsoftAccessToken(cred: OAuthCredential, onRefresh?: CredentialRefreshHandler): Promise<string> {
  if (cred.accessToken && cred.expiresAt && new Date(cred.expiresAt).getTime() > Date.now() + 60_000)
    return cred.accessToken;
  const tenant = process.env.MICROSOFT_TENANT_ID || "common";
  const res = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.MICROSOFT_CLIENT_ID || "",
      client_secret: process.env.MICROSOFT_CLIENT_SECRET || "",
      grant_type: "refresh_token",
      refresh_token: cred.refreshToken,
      scope: "openid profile email offline_access https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read",
    }),
  });
  if (!res.ok) throw new ProviderError("OAUTH_REAUTH_REQUIRED", "邮箱授权已过期，请重新连接", false);
  const json = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
  if (onRefresh) {
    await onRefresh({
      refreshToken: json.refresh_token ?? cred.refreshToken,
      accessToken: json.access_token,
      expiresAt: new Date(Date.now() + (json.expires_in ?? 3600) * 1000).toISOString(),
    }).catch(() => console.error("credential_refresh_persist_failed"));
  }
  return json.access_token;
}

async function googleAccessToken(cred: OAuthCredential, onRefresh?: CredentialRefreshHandler): Promise<string> {
  if (cred.accessToken && cred.expiresAt && new Date(cred.expiresAt).getTime() > Date.now() + 60_000)
    return cred.accessToken;
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || "",
      client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
      grant_type: "refresh_token",
      refresh_token: cred.refreshToken,
    }),
  });
  if (!res.ok) throw new ProviderError("OAUTH_REAUTH_REQUIRED", "邮箱授权已过期，请重新连接", false);
  const json = (await res.json()) as { access_token: string; refresh_token?: string; expires_in?: number };
  if (onRefresh) {
    await onRefresh({
      refreshToken: json.refresh_token ?? cred.refreshToken,
      accessToken: json.access_token,
      expiresAt: new Date(Date.now() + (json.expires_in ?? 3600) * 1000).toISOString(),
    }).catch(() => console.error("credential_refresh_persist_failed"));
  }
  return json.access_token;
}

export function createOutlookProvider(cred: OAuthCredential, onRefresh?: CredentialRefreshHandler): EmailProvider {
  return {
    async testConnection() { await microsoftAccessToken(cred, onRefresh); return { ok: true as const }; },
    async sendEmail(input) {
      const token = await microsoftAccessToken(cred, onRefresh);
      let res: Response;
      try {
        res = await fetch("https://graph.microsoft.com/v1.0/me/sendMail", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            message: {
              subject: input.subject,
              body: input.html
                ? { contentType: "HTML", content: input.html }
                : { contentType: "Text", content: input.body },
              toRecipients: [{ emailAddress: { address: input.toEmail } }],
            },
            saveToSentItems: true,
          }),
        });
      } catch {
        throw new ProviderError("PROVIDER_UNKNOWN", "暂时无法确认邮件是否提交成功", false, true);
      }
      if (res.status === 202) return { status: "ACCEPTED", providerMessageId: null };
      if (res.status === 401 || res.status === 403)
        throw new ProviderError("OAUTH_REAUTH_REQUIRED", "邮箱授权已过期，请重新连接", false);
      if (res.status === 429) throw new ProviderError("PROVIDER_RATE_LIMITED", "当前邮箱已达到发送限制", true);
      throw new ProviderError("PROVIDER_REJECTED", "邮箱服务商拒绝了本次发送", res.status >= 500);
    },
  };
}

function encodeHeader(value: string): string {
  return /[^\x20-\x7e]/.test(value) ? `=?UTF-8?B?${Buffer.from(value, "utf8").toString("base64")} ?=` .replace(" ?=", "?=") : value;
}


function base64Lines(value: string): string {
  return (Buffer.from(value, "utf8").toString("base64").match(/.{1,76}/g) ?? []).join("\r\n");
}

/** Build the Gmail RFC 5322 message. Plain text unless input.html is set. */
export function buildGmailMime(input: SendEmailInput): string {
  const headers = [
    `From: ${input.fromEmail}`,
    `To: ${input.toEmail}`,
    `Subject: ${encodeHeader(input.subject)}`,
    "MIME-Version: 1.0",
  ];
  if (!input.html) {
    return [...headers, 'Content-Type: text/plain; charset="UTF-8"', "", input.body].join("\r\n");
  }
  const boundary = `----=_RecruitMail_${crypto.randomUUID()}`;
  return [
    ...headers,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(input.body),
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    base64Lines(input.html),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

export function createGmailProvider(cred: OAuthCredential, onRefresh?: CredentialRefreshHandler): EmailProvider {
  return {
    async testConnection() { await googleAccessToken(cred, onRefresh); return { ok: true as const }; },
    async sendEmail(input) {
      const token = await googleAccessToken(cred, onRefresh);
      const mime = buildGmailMime(input);
      const raw = Buffer.from(mime, "utf8").toString("base64url");
      let res: Response;
      try {
        res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
          method: "POST",
          headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ raw }),
        });
      } catch {
        throw new ProviderError("PROVIDER_UNKNOWN", "暂时无法确认邮件是否提交成功", false, true);
      }
      if (res.ok) {
        const json = (await res.json().catch(() => ({}))) as { id?: string };
        return { status: "ACCEPTED", providerMessageId: json.id ?? null };
      }
      if (res.status === 401 || res.status === 403)
        throw new ProviderError("OAUTH_REAUTH_REQUIRED", "邮箱授权已过期，请重新连接", false);
      if (res.status === 429) throw new ProviderError("PROVIDER_RATE_LIMITED", "当前邮箱已达到发送限制", true);
      throw new ProviderError("PROVIDER_REJECTED", "邮箱服务商拒绝了本次发送", res.status >= 500);
    },
  };
}
