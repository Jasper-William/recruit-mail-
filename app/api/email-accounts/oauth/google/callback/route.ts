import { NextResponse, type NextRequest } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { saveConnectedAccount, verifyOAuthState } from "@/lib/email/oauth-flow";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const failUrl = new URL("/email-accounts?error=oauth", env.appUrl());
  try {
    const user = await requireUser();
    const code = request.nextUrl.searchParams.get("code");
    const codeVerifier = await verifyOAuthState("google", request.nextUrl.searchParams.get("state"));
    if (!code) return NextResponse.redirect(failUrl);
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID || "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET || "",
        grant_type: "authorization_code",
        code,
        code_verifier: codeVerifier,
        redirect_uri: process.env.GOOGLE_REDIRECT_URI || `${env.appUrl()}/api/email-accounts/oauth/google/callback`,
      }),
    });
    if (!res.ok) return NextResponse.redirect(failUrl);
    const token = (await res.json()) as {
      access_token: string; refresh_token?: string; expires_in?: number;
    };
    if (!token.refresh_token) return NextResponse.redirect(failUrl);
    const userinfoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (!userinfoRes.ok) return NextResponse.redirect(failUrl);
    const userinfo = (await userinfoRes.json()) as { email?: string; email_verified?: boolean };
    if (!userinfo.email || userinfo.email_verified === false) return NextResponse.redirect(failUrl);
    await saveConnectedAccount({
      userId: user.id, provider: "GMAIL", emailAddress: userinfo.email,
      credentialType: "OAUTH",
      credentialJson: JSON.stringify({
        refreshToken: token.refresh_token, accessToken: token.access_token,
        expiresAt: new Date(Date.now() + (token.expires_in ?? 3600) * 1000).toISOString(),
      }),
    });
    return NextResponse.redirect(new URL("/email-accounts?connected=gmail", env.appUrl()));
  } catch {
    return NextResponse.redirect(failUrl);
  }
}
