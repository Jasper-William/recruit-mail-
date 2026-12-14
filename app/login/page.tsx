import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ disabled?: string }>;
}) {
  const profile = await getSessionProfile();
  if (profile?.status === "ACTIVE") redirect("/");
  if (profile?.status === "INVITED") redirect("/auth/set-password");
  const { disabled } = await searchParams;
  // Guards send DISABLED accounts here as /login?disabled=1; explain why
  // instead of silently landing on a bare login form.
  const showDisabled = disabled === "1" || profile?.status === "DISABLED";
  return <LoginForm disabledNotice={showDisabled} />;
}
