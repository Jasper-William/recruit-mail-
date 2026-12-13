export const env = {
  appUrl: () => process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
  supabaseUrl: () => process.env.NEXT_PUBLIC_SUPABASE_URL || "",
  supabaseAnonKey: () => process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "",
  supabaseServiceRoleKey: () => process.env.SUPABASE_SERVICE_ROLE_KEY || "",
  isSupabaseConfigured: () =>
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
  isServiceRoleConfigured: () =>
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
};
