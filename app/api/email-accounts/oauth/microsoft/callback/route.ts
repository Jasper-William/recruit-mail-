import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { saveConnectedAccount, verifyOAuthState } from "@/lib/email/oauth-flow";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

function decodeJwtPayload(jwt: string): Record<string, string> {
  try {
    return JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString("utf8"));
  } catch { return {}; }
}

export async function GET(request: NextRequest) {
  const failUrl = new URL("/email-accounts?error=oauth", env.appUrl());
  try {
    const user = await requireUser();
    const code = request.nextUrl.searchParams.get("code");
    await verifyOAuthState("microsoft", request.nextUrl.searchParams.get("state"));
    if (!code) return NextResponse.redirect(failUrl);
    const tenant = process.env.MICROSOFT_TENANT_ID || "common";
    const res = await fetch(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.MICROSOFT_CLIENT_ID || "",
        client_secret: process.env.MICROSOFT_CLIENT_SECRET || "",
        grant_type: "authorization_code",
        code,
        redirect_uri: process.env.MICROSOFT_REDIRECT_URI || `${env.appUrl()}/api/email-accounts/oauth/microsoft/callback`,
        scope: "openid profile email offline_access https://graph.microsoft.com/Mail.Send",
      }),
    });
    if (!res.ok) return NextResponse.redirect(failUrl);
    const token = (await res.json()) as {
      access_token: string; refresh_token?: string; expires_in?: number; id_token?: string;
    };
    if (!token.refresh_token) return NextResponse.redirect(failUrl);
    const claims = token.id_token ? decodeJwtPayload(token.id_token) : {};
    const email = claims.email || claims.preferred_username;
    if (!email) return NextResponse.redirect(failUrl);
    await saveConnectedAccount({
      userId: user.id, provider: "OUTLOOK", emailAddress: email,
      credentialType: "OAUTH",
      credentialJson: JSON.stringify({
        refreshToken: token.refresh_token, accessToken: token.access_token,
        expiresAt: new Date(Date.now() + (token.expires_in ?? 3600) * 1000).toISOString(),
      }),
    });
    return NextResponse.redirect(new URL("/email-accounts?connected=outlook", env.appUrl()));
  } catch {
    return NextResponse.redirect(failUrl);
  }
}
