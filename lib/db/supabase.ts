import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "@/lib/utils/env";
import { configMissing } from "@/lib/utils/api";

/** Server client bound to the user's session cookies (RLS applies). */
export async function supabaseServer() {
  if (!env.isSupabaseConfigured()) configMissing("Supabase");
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl(), env.supabaseAnonKey(), {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component render; session refresh happens in middleware/actions.
        }
      },
    },
  });
}

/**
 * Service-role client. SERVER ONLY — bypasses RLS, so every caller must first
 * verify the session user and resource ownership. Never expose to the client.
 */
export function supabaseAdmin() {
  if (!env.isServiceRoleConfigured()) configMissing("SUPABASE_SERVICE_ROLE_KEY");
  return createClient(env.supabaseUrl(), env.supabaseServiceRoleKey(), {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
