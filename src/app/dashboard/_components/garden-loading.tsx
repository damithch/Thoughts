// Shown while a dashboard page loads. Each page passes its own scene, so the header band
// you see while waiting is the same one the page opens with.
export function GardenLoading({ scene, label }: { scene?: string; label?: string }) {
  return (
    <main className="min-h-screen px-4 py-6 sm:px-6 sm:py-10" aria-busy="true" aria-live="polite">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        {scene === undefined ? (
          <div className="h-40 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
        ) : (
          <div className={`garden-header ${scene}`}>
            <p className="text-sm font-semibold text-emerald-700">{label}</p>
            <div className="mt-2 h-8 w-64 max-w-full animate-pulse rounded-full bg-white/60 motion-reduce:animate-none" />
          </div>
        )}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
          <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
        </div>
      </div>
    </main>
  );
}

// Inside a page that already has its own header (Tasks), only the content waits.
export function ContentLoading() {
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]" aria-busy="true" aria-live="polite">
      <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
      <div className="h-64 animate-pulse rounded-[1.25rem] bg-white/70 motion-reduce:animate-none" />
    </div>
  );
}
