import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth/session";
import { changePasswordRedirectFor } from "@/lib/auth/status";
import { ChangePasswordForm } from "./ChangePasswordForm";

export const dynamic = "force-dynamic";

/**
 * Forced first-login password change. Unauthenticated users go to login;
 * accounts not flagged must_change_password change their password in
 * personal settings instead (where the current password is verified).
 */
export default async function Page() {
  const profile = await getSessionProfile();
  const target = changePasswordRedirectFor(profile);
  if (target) redirect(target);
  return <ChangePasswordForm />;
}
