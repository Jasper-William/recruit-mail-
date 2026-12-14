/**
 * Lightweight route-transition skeleton in the existing glass design
 * language. Shown instantly while the server renders the next page
 * (auth + mailbox lookups), so navigation never feels frozen.
 */
export function PageLoading() {
  return (
    <main className="relative min-h-screen overflow-hidden" aria-busy="true" aria-label="正在加载">
      <div className="orb orb-a" aria-hidden />
      <div className="orb orb-b" aria-hidden />
      <section className="relative z-10 mx-auto max-w-4xl px-6 pb-24 pt-24">
        <div className="mx-auto h-9 w-56 animate-pulse rounded-full bg-white/60 dark:bg-white/10" />
        <div className="mx-auto mt-4 h-5 w-80 max-w-full animate-pulse rounded-full bg-white/45 dark:bg-white/10" />
        <div className="glass mt-12 space-y-5 rounded-[36px] px-7 py-9 sm:px-10">
          <div className="h-12 animate-pulse rounded-2xl bg-white/55 dark:bg-white/10" />
          <div className="h-32 animate-pulse rounded-2xl bg-white/45 dark:bg-white/10" />
          <div className="h-12 w-44 animate-pulse rounded-full bg-white/60 dark:bg-white/10" />
        </div>
        <p className="mt-8 text-center text-[14px] text-[#6e6e73] dark:text-[#b8b8c0] dark:text-[#aeaeb6]">正在加载…</p>
      </section>
    </main>
  );
}
