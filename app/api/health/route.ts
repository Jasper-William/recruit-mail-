import { ok } from "@/lib/utils/api";
import { env } from "@/lib/utils/env";

export async function GET() {
  return ok({
    status: "ok",
    supabaseConfigured: env.isSupabaseConfigured(),
    deepseekConfigured: Boolean(process.env.DEEPSEEK_API_KEY),
    microsoftConfigured: Boolean(process.env.MICROSOFT_CLIENT_ID),
    googleConfigured: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
}
