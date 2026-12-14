import { requirePageUserWithMailbox } from "@/lib/auth/session";
import { TopBar } from "./TopBar";

export { Notice } from "./Notice";

/**
 * Protected business-page shell (server component).
 * Enforces page-level login protection and loads the real user + mailbox
 * state for the header. Client page bodies are passed as children.
 */
export async function PageShell({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  const { user, mailbox: email } = await requirePageUserWithMailbox();
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="orb orb-a" aria-hidden />
      <div className="orb orb-b" aria-hidden />
      <TopBar
        emailStatus={email.status}
        emailLabel={email.label}
        userEmail={user.username || user.email}
        userName={user.display_name || undefined}
        userAvatar={user.avatar_url}
        userInitial={((user.display_name || user.username || user.email)[0] || "M").toUpperCase()}
        isAdmin={user.role === "ADMIN"}
        isLoggedIn
      />
      <section className="relative z-10 mx-auto max-w-4xl px-6 pb-24 pt-12">
        <h1 className="text-center text-[32px] font-semibold tracking-[0.01em] sm:text-[38px]">{title}</h1>
        {description && <p className="mt-3 text-center text-[16px] text-[#6e6e73] dark:text-[#b8b8c0]">{description}</p>}
        <div className="mt-10">{children}</div>
      </section>
    </main>
  );
}
