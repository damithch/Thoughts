import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { WorryModuleClient } from "@/app/dashboard/worry-postponement/worry-module-client";

export const dynamic = "force-dynamic";

export default async function WorryPostponementPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen overflow-hidden thought-network-bg px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 sm:gap-8">
        <header className="garden-header scene-worry">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Worry time
              </p>
              <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
                Park the worry, give it a time
              </h1>
              <details className="mt-2 max-w-2xl text-sm text-stone-600">
                <summary className="cursor-pointer font-medium text-emerald-800">How this works</summary>
                <p className="mt-1 leading-6">Define a worry, collect evidence for and against, schedule a
                daily thinking-time window, log what actually happens, and
                compare your prediction with reality.</p>
              </details>
            </div>

          </div>
        </header>

        <WorryModuleClient />
      </div>
    </main>
  );
}
