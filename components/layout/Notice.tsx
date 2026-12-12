export function Notice({ kind, children }: { kind: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = {
    error: "bg-red-50/80 text-red-800 border-red-200/70",
    success: "bg-emerald-50/80 text-emerald-800 border-emerald-200/70",
    info: "bg-white/60 text-[#42424a] border-white/80",
  } as const;
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-3xl border px-5 py-4 text-[15px] leading-relaxed ${styles[kind]}`}>{children}</div>;
}
