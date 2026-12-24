import { redirect } from "next/navigation";

import { AttentionClient } from "@/app/dashboard/attention/attention-client";
import { ATTENTION_COPY } from "@/lib/attention/copy";
import { getCurrentUser } from "@/lib/auth";
import {
  getAttentionReminder,
  getAttentionSessions,
  getAttentionStats,
  getAttentionTaskIdeas,
  getUserSettings,
} from "@/lib/db";
import { getCurrentColomboDate } from "@/lib/time";

export const dynamic = "force-dynamic";

export default async function AttentionPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const today = getCurrentColomboDate();
  const [sessions, week, month, ideas, settings, reminder] = await Promise.all([
    getAttentionSessions(currentUser.id, { limit: 200 }),
    getAttentionStats(currentUser.id, today, 7),
    getAttentionStats(currentUser.id, today, 30),
    getAttentionTaskIdeas(currentUser.id),
    getUserSettings(currentUser.id),
    getAttentionReminder(currentUser.id),
  ]);

  return (
    <main className="min-h-screen overflow-hidden page-gradient px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 sm:gap-8">
        <header className="garden-header scene-attention">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                What? Me Worry!?! · Module 4
              </p>
              <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
                {ATTENTION_COPY.title}
              </h1>
              <details className="mt-2 max-w-2xl text-sm text-stone-600">
                <summary className="cursor-pointer font-medium text-emerald-800">How this works</summary>
                <p className="mt-1 leading-6">{ATTENTION_COPY.principle}</p>
              </details>
            </div>

          </div>
        </header>

        <AttentionClient
          today={today}
          sessions={JSON.parse(JSON.stringify(sessions))}
          week={week}
          month={month}
          ideas={ideas}
          steps={{
            observe: settings.attention_observe_seconds,
            belly: settings.attention_belly_seconds,
            body: settings.attention_body_seconds,
          }}
          reminderTime={reminder?.time ?? null}
          morningTime={settings.reminders_morning_time}
        />
      </div>
    </main>
  );
}
