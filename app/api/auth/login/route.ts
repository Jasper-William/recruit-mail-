import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin, supabaseServer } from "@/lib/db/supabase";
import { env } from "@/lib/utils/env";
import { ApiError, fail, ok } from "@/lib/utils/api";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  MAX_USERNAME_LOGIN_CANDIDATES,
  chooseUsernameLoginCandidate,
  isValidUsername,
  normalizeUsername,
  usernameToAuthEmail,
  type UsernameLoginCandidate,
} from "@/lib/v2/accounts";

export const runtime = "nodejs";

const schema = z.object({
  identifier: z.string().trim().min(1).max(254),
  password: z.string().min(1).max(128),
});

const GENERIC_ERROR = "用户名/邮箱或密码不正确，或账号已被停用。";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "unknown";
}

/**
 * Username/email + password login.
 *
 * Usernames may repeat, so a username login resolves every profile with
 * that username (bounded) and verifies the password against each
 * account's own synthetic auth email on a throwaway client. The matching
 * account is then signed in on the cookie-bound server client, which
 * sets the session cookies. Email identifiers (V1 compatibility) sign
 * in directly. All failures return one generic message.
 */
export async function POST(request: Request) {
  try {
    const parsed = schema.safeParse(await request.json().catch(() => null));
    if (!parsed.success) throw new ApiError(400, "VALIDATION_ERROR", GENERIC_ERROR);
    const identifier = parsed.data.identifier.trim().toLowerCase();
    const { password } = parsed.data;

    if (!checkRateLimit(`login:${clientIp(request)}:${identifier}`, 30, 15 * 60 * 1000))
      throw new ApiError(429, "RATE_LIMITED", "登录尝试过于频繁，请 15 分钟后再试");

    const supabase = await supabaseServer();

    // Email identifier: direct sign-in (V1 accounts / synthetic emails).
    if (identifier.includes("@")) {
      const { error } = await supabase.auth.signInWithPassword({ email: identifier, password });
      if (error) throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_ERROR);
      return ok({ signedIn: true });
    }

    if (!isValidUsername(identifier))
      throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_ERROR);
    const username = normalizeUsername(identifier);

    let candidates: UsernameLoginCandidate[] = [];
    if (env.isServiceRoleConfigured()) {
      const { data, error } = await supabaseAdmin()
        .from("profiles")
        .select("id,email,status,created_at")
        .eq("username", username)
        .order("created_at", { ascending: true })
        .limit(MAX_USERNAME_LOGIN_CANDIDATES);
      if (!error && data) candidates = data as UsernameLoginCandidate[];
    }
    // No profile rows (pre-0007 database, or legacy account without a
    // username on its profile): fall back to the legacy synthetic email.
    if (candidates.length === 0) {
      const { error } = await supabase.auth.signInWithPassword({
        email: usernameToAuthEmail(username), password,
      });
      if (error) throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_ERROR);
      return ok({ signedIn: true });
    }

    // Verify the password against each same-name account. Sequential on
    // purpose: bounded work, no parallel auth hammering.
    const verifier = createClient(env.supabaseUrl(), env.supabaseAnonKey(), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const matches: UsernameLoginCandidate[] = [];
    const seenEmails = new Set<string>();
    for (const candidate of candidates) {
      const email = String(candidate.email || "").toLowerCase();
      if (!email || seenEmails.has(email)) continue;
      seenEmails.add(email);
      const { data, error } = await verifier.auth.signInWithPassword({ email, password });
      // The verified auth user must be this profile, not some other
      // account that happens to share the synthetic email.
      if (!error && data.user && data.user.id === candidate.id) matches.push(candidate);
    }

    const chosen = chooseUsernameLoginCandidate(matches);
    if (!chosen) throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_ERROR);

    const { error } = await supabase.auth.signInWithPassword({
      email: String(chosen.email).toLowerCase(), password,
    });
    if (error) throw new ApiError(401, "INVALID_CREDENTIALS", GENERIC_ERROR);
    return ok({ signedIn: true });
  } catch (error) { return fail(error); }
}
