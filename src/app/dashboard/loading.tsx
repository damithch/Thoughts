// Shown while a dashboard page loads, so a slow first load never looks like a blank page.
export default function DashboardLoading() {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 sm:py-10" aria-busy="true" aria-live="polite">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        <div className="garden-header garden-loading">
          <p className="text-sm font-semibold text-emerald-700">One moment</p>
          <p className="mt-1 font-[family:var(--font-display)] text-3xl font-bold text-stone-900">Tending the garden…</p>
        </div>
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
          <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
        </div>
      </div>
    </main>
  );
}
