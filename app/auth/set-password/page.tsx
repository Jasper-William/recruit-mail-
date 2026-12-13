import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth/session";
import { SetPasswordForm } from "./SetPasswordForm";

export const dynamic = "force-dynamic";

/**
 * Formal invite-accept page: only INVITED profiles may stay here.
 * The invited email comes from the server-side profile, never from
 * client-supplied parameters.
 */
export default async function SetPasswordPage() {
  const profile = await getSessionProfile();
  if (!profile) redirect("/auth/invite-invalid");
  if (profile.status === "ACTIVE") redirect("/");
  if (profile.status === "DISABLED") redirect("/login?disabled=1");
  return <SetPasswordForm email={profile.email} />;
}
