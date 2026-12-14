export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "bg-red-50/80 text-red-800 border-red-200/70 dark:bg-red-400/10 dark:text-red-200 dark:border-red-300/20",
    success: "bg-emerald-50/80 text-emerald-800 border-emerald-200/70 dark:bg-emerald-400/10 dark:text-emerald-200 dark:border-emerald-300/20",
    info: "bg-white/60 dark:bg-white/10 text-[#42424a] dark:text-[#e8e8ec] border-white/80 dark:border-white/15",
  } as const;
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-3xl border px-5 py-4 text-[15px] leading-relaxed ${styles[kind]}`}>{children}</div>;
}
