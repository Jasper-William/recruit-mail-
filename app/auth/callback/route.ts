import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/db/supabase";
import { env } from "@/lib/utils/env";

/**
 * Supabase Auth invite / magic-link callback: exchange code for a session,
 * then route by profile status. INVITED users must set a password first;
 * they never land directly on the homepage with business access.
 * Invalid/expired links go to a formal explanation page instead of
 * silently landing on the login page; the page reveals nothing about
 * whether an account exists. Tokens are never logged.
 */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  if (!code || !env.isSupabaseConfigured() || !env.isServiceRoleConfigured()) {
    return NextResponse.redirect(new URL("/auth/invite-invalid", request.url));
  }
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error || !data.user) return NextResponse.redirect(new URL("/auth/invite-invalid", request.url));
  const { data: profile } = await supabaseAdmin()
    .from("profiles").select("status").eq("id", data.user.id).single();
  if (!profile) return NextResponse.redirect(new URL("/auth/invite-invalid", request.url));
  if (profile.status === "INVITED")
    return NextResponse.redirect(new URL("/auth/set-password", request.url));
  if (profile.status === "DISABLED")
    return NextResponse.redirect(new URL("/login?disabled=1", request.url));
  return NextResponse.redirect(new URL("/", request.url));
}
