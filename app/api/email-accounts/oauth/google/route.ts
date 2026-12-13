import { NextResponse } from "next/server";
import { requireUser } from "@/lib/auth/session";
import { setOAuthState } from "@/lib/email/oauth-flow";
import { ApiError, configMissing, fail } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export const runtime = "nodejs";

/** Start Google OAuth (gmail.send only, plus sign-in claims). */
export async function GET() {
  try {
    await requireUser();
    if (!process.env.GOOGLE_CLIENT_ID) configMissing("GOOGLE_CLIENT_ID");
    const { state, codeChallenge } = await setOAuthState("google");
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      response_type: "code",
      redirect_uri: process.env.GOOGLE_REDIRECT_URI || `${env.appUrl()}/api/email-accounts/oauth/google/callback`,
      scope: "openid email profile https://www.googleapis.com/auth/gmail.send",
      access_type: "offline",
      prompt: "consent",
      state,
      code_challenge: codeChallenge,
      code_challenge_method: "S256",
    });
    return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401)
      return NextResponse.redirect(new URL("/login", env.appUrl()));
    return fail(error);
  }
}
