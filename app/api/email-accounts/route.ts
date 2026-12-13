import { requireUser } from "@/lib/auth/session";
import { supabaseAdmin } from "@/lib/db/supabase";
import { saveConnectedAccount } from "@/lib/email/oauth-flow";
import { createSmtpProvider } from "@/lib/email/providers/smtp";
import { ProviderError } from "@/lib/email/providers/types";
import { smtpAccountSchema } from "@/lib/validation/schemas";
import { ApiError, fail, ok } from "@/lib/utils/api";

export const runtime = "nodejs";

export async function GET() {
  try {
    const user = await requireUser();
    const { data, error } = await supabaseAdmin()
      .from("email_accounts")
      .select("id,provider,email_address,connection_status,is_default,last_verified_at,created_at")
      .eq("user_id", user.id)
      .neq("connection_status", "DISCONNECTED")
      .order("created_at");
    if (error) throw error;
    return ok(data ?? []);
  } catch (error) {
    return fail(error);
  }
}

/** Connect an SMTP account: test first, encrypt, never echo the password. */
export async function POST(request: Request) {
  try {
    const user = await requireUser();
    const json = await request.json().catch(() => null);
    if (json?.provider !== "SMTP")
      throw new ApiError(400, "VALIDATION_ERROR", "Outlook / Gmail 请使用授权连接");
    const parsed = smtpAccountSchema.safeParse(json);
    if (!parsed.success)
      throw new ApiError(400, "VALIDATION_ERROR", parsed.error.issues[0]?.message || "请检查 SMTP 配置");
    const config = {
      host: parsed.data.host, port: parsed.data.port, secure: parsed.data.secure,
      username: parsed.data.username, password: parsed.data.password,
    };
    try {
      await createSmtpProvider(config).testConnection();
    } catch (err) {
      if (err instanceof ProviderError) throw new ApiError(400, err.code, err.message);
      throw err;
    }
    const account = await saveConnectedAccount({
      userId: user.id, provider: "SMTP", emailAddress: parsed.data.emailAddress,
      credentialJson: JSON.stringify(config), credentialType: "SMTP",
    });
    return ok({ id: account.id, email_address: account.email_address, provider: "SMTP" }, 201);
  } catch (error) {
    return fail(error);
  }
}
