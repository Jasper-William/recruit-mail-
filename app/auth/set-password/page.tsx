import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth/session";
import { SetPasswordForm } from "./SetPasswordForm";

export const dynamic = "force-dynamic";

/** First-login activation page: only INVITED profiles may stay here. */
export default async function SetPasswordPage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/login");
  if (profile.status === "ACTIVE") redirect("/");
  if (profile.status === "DISABLED") redirect("/login?disabled=1");
  return <SetPasswordForm />;
}
