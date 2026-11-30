import { Suspense } from "react";
import { redirect } from "next/navigation";

import { TaskCommandBar } from "@/app/dashboard/tasks/_components/task-command-bar";
import { TasksTabs } from "@/app/dashboard/tasks/_components/tasks-tabs";
import { SupportCard } from "@/app/components/support-card";
import { getCurrentUser } from "@/lib/auth";
import { ensureTodaysRoutines } from "@/app/dashboard/tasks/_lib/ensure-todays-routines";
import { getInboxOpenTaskCount } from "@/lib/db";
import { getSupportStatus } from "@/lib/support";
import { getCurrentColomboDate } from "@/lib/time";

// One Tasks area: Today, Upcoming, Inbox and Routines share this header, the tabs and the
// agent command bar.
export default async function TasksLayout({ children }: { children: React.ReactNode }) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const today = getCurrentColomboDate();

  // Today's routines are created on the first visit of the day, whichever tab is opened.
  // Idempotent, and occurrences the user deleted stay deleted.
  await ensureTodaysRoutines(currentUser.id, today);

  const [inboxCount, supportStatus] = await Promise.all([
    getInboxOpenTaskCount(currentUser.id),
    getSupportStatus(currentUser.id),
  ]);

  return (
    <main className="min-h-screen thought-network-bg px-4 py-6 text-stone-900 sm:px-6 sm:py-8">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-5">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <h1 className="font-[family:var(--font-display)] text-4xl leading-none sm:text-5xl">Tasks</h1>
        </header>

        <SupportCard status={supportStatus} back="/dashboard/tasks" />

        <TasksTabs inboxCount={inboxCount} />

        <Suspense fallback={null}>
          <TaskCommandBar today={today} />
        </Suspense>

        {children}
      </div>
    </main>
  );
}
