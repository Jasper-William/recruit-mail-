import { TopBar } from "./TopBar";

export function PageShell({ title, description, children }: { title: string; description?: string; children: React.ReactNode }) {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="orb orb-a" aria-hidden />
      <div className="orb orb-b" aria-hidden />
      <TopBar emailStatus="none" />
      <section className="relative z-10 mx-auto max-w-4xl px-6 pb-24 pt-12">
        <h1 className="text-center text-[32px] font-semibold tracking-[0.01em] sm:text-[38px]">{title}</h1>
        {description && <p className="mt-3 text-center text-[16px] text-[#6e6e73]">{description}</p>}
        <div className="mt-10">{children}</div>
      </section>
    </main>
  );
}

export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "bg-red-50/80 text-red-800 border-red-200/70",
    success: "bg-emerald-50/80 text-emerald-800 border-emerald-200/70",
    info: "bg-white/60 text-[#42424a] border-white/80",
  } as const;
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-3xl border px-5 py-4 text-[15px] leading-relaxed ${styles[kind]}`}>{children}</div>;
}
