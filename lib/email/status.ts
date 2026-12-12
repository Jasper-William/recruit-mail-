import { supabaseAdmin } from "@/lib/db/supabase";

export interface MailboxStatus {
  status: "none" | "connected" | "reauth";
  label?: string;
}

/** Real mailbox connection state for the header, from the database. */
export async function mailboxStatusFor(userId: string): Promise<MailboxStatus> {
  const { data } = await supabaseAdmin()
    .from("email_accounts")
    .select("email_address,connection_status,is_default")
    .eq("user_id", userId)
    .order("is_default", { ascending: false });
  if (!data || data.length === 0) return { status: "none" };
  const connected = data.find(
    (a: { connection_status: string }) => a.connection_status === "CONNECTED",
  );
  if (connected) return { status: "connected", label: connected.email_address as string };
  return { status: "reauth" };
}
