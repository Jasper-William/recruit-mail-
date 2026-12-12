import { redirect } from "next/navigation";
import { getSessionProfile } from "@/lib/auth/session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const profile = await getSessionProfile();
  if (profile?.status === "ACTIVE") redirect("/");
  if (profile?.status === "INVITED") redirect("/auth/set-password");
  return <LoginForm />;
}
