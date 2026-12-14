import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { setOAuthState } from "@/lib/email/oauth-flow";
import { ApiError, fail } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

/** Start Microsoft OAuth (delegated Mail.Send only, plus sign-in claims). */
export async function GET() {
  try {
    await requireUser();
    // Outlook is not configured yet (no Microsoft tenant): show a clean
    // "功能正在开发中..." notice instead of a raw config error page.
    if (!process.env.MICROSOFT_CLIENT_ID || !process.env.MICROSOFT_CLIENT_SECRET)
      return NextResponse.redirect(new URL("/email-accounts?error=outlook_developing", env.appUrl()));
    const { state, codeChallenge } = await setOAuthState("microsoft");
    const tenant = process.env.MICROSOFT_TENANT_ID || "common";
    const params = new URLSearchParams({
      client_id: process.env.MICROSOFT_CLIENT_ID!,
      response_type: "code",
      redirect_uri: process.env.MICROSOFT_REDIRECT_URI || `${env.appUrl()}/api/email-accounts/oauth/microsoft/callback`,
      response_mode: "query",
      scope: "openid profile email offline_access https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/User.Read",
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
      state,
      prompt: "select_account",
    });
    return NextResponse.redirect(`https://login.microsoftonline.com/${tenant}/oauth2/v2.0/authorize?${params}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      return NextResponse.redirect(new URL("/login", env.appUrl()));
    return fail(error);
  }
}
