import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import { getCurrentColomboDate } from "@/lib/time";
import { ActivationWorksheetClient } from "@/app/dashboard/activation/worksheet-client";

export const dynamic = "force-dynamic";

const ratingScale = [
  { value: 0, label: "Absolutely None" },
  { value: 1, label: "Minimal" },
  { value: 2, label: "Slight" },
  { value: 3, label: "Mild" },
  { value: 4, label: "Moderate" },
  { value: 5, label: "Much" },
  { value: 6, label: "Higher" },
  { value: 7, label: "Very High" },
  { value: 8, label: "Extreme" },
] as const;

export default async function ActivationPage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen overflow-hidden page-gradient px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 sm:gap-8">
        <header>
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Behavioural Activation
              </p>
              <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
                Worksheet
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">
                Track activities alongside before-and-after ratings for depression,
                pleasure, and achievement, then save the sheet directly to your journal.
              </p>
            </div>

          </div>
        </header>

        <section className="grid gap-4 md:grid-cols-3">
          <div className="rounded-[1.75rem] border border-emerald-950/10 bg-white p-5 shadow-[0_20px_50px_rgba(31,58,42,0.10)] backdrop-blur">
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-800/70">
              Default date
            </p>
            <p className="mt-3 font-[family:var(--font-display)] text-4xl leading-none text-stone-900">
              {getCurrentColomboDate()}
            </p>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              New rows start on today&apos;s Colombo date unless you change them.
            </p>
          </div>
          <div className="rounded-[1.75rem] border border-emerald-950/10 bg-white p-5 shadow-[0_20px_50px_rgba(31,58,42,0.10)] backdrop-blur">
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-800/70">
              Workflow
            </p>
            <p className="mt-3 font-[family:var(--font-display)] text-4xl leading-none text-stone-900">
              Before / After
            </p>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              Save an activity with the three before ratings, then return later to complete the after section.
            </p>
          </div>
          <div className="rounded-[1.75rem] border border-emerald-950/10 bg-white p-5 shadow-[0_20px_50px_rgba(31,58,42,0.10)] backdrop-blur">
            <p className="text-xs uppercase tracking-[0.18em] text-emerald-800/70">
              Scale
            </p>
            <p className="mt-3 font-[family:var(--font-display)] text-4xl leading-none text-stone-900">
              0-8
            </p>
            <p className="mt-3 text-sm leading-7 text-stone-700">
              Use the same rating scale across depression, pleasure, and achievement.
            </p>
          </div>
        </section>

        <section className="rounded-[2rem] border border-emerald-950/10 bg-white p-5 shadow-[0_26px_80px_rgba(31,58,42,0.10)] backdrop-blur sm:rounded-[2.5rem] sm:p-6 md:p-8">
          <div className="mx-auto max-w-5xl">
            <header className="text-center">
              <p className="text-xs uppercase tracking-[0.18em] text-emerald-800/70">
                Guided worksheet
              </p>
              <h2 className="mt-3 font-[family:var(--font-display)] text-[2.3rem] font-semibold uppercase leading-none tracking-[0.04em] text-stone-900 sm:text-[3.2rem] md:text-[4rem]">
                Behavioural Activation Worksheet
              </h2>
              <p className="mt-3 font-[family:var(--font-display)] text-[2rem] font-semibold uppercase leading-none tracking-[0.18em] text-emerald-950 sm:text-[2.7rem] md:text-[3.4rem]">
                Fun &amp; Achievement
              </p>
            </header>

            <div className="mt-10">
              <div className="space-y-6 text-[1.02rem] leading-[1.75] text-stone-700 sm:text-[1.12rem]">
                <p>
                  One simple way of combating depression is to prescribe some fun for
                  yourself. By engaging in some simple, pleasant activities, you can
                  actually improve your mood and your energy level. Try it and see!
                </p>
                <p>
                  You may also want to engage in some simple tasks or responsibilities
                  that you have neglected for some time. Often, accomplishing tasks can
                  improve your motivation and give you a sense of achievement. Start
                  with tasks that are simple and achievable. BUT remember that it is
                  important to BALANCE both responsibilities and pleasurable
                  activities. Try not to go overboard on one and leave out the other.
                </p>
                <p>
                  Use the following rating scale to rate your depression, pleasant
                  feelings, and sense of achievement BEFORE and AFTER the activity.
                </p>
              </div>
            </div>

            <section className="mt-10 rounded-[1.75rem] border border-emerald-950/10 bg-linear-to-b from-emerald-50/95 to-emerald-100/80 px-4 py-4 shadow-[0_16px_36px_rgba(31,58,42,0.08)] sm:px-5 sm:py-5">
              <div className="overflow-x-auto">
                <div className="grid min-w-[760px] grid-cols-9 gap-3 text-center">
                  {ratingScale.map((item) => (
                    <div key={item.value} className="flex flex-col items-center gap-1">
                      <span className="text-[1.45rem] text-emerald-950 sm:text-[1.7rem]">{item.value}</span>
                      <span className="max-w-[6rem] text-sm leading-5 text-stone-700 sm:text-base">
                        {item.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <ActivationWorksheetClient defaultDate={getCurrentColomboDate()} />

            <footer className="mt-10 text-center">
              <p className="font-[family:var(--font-display)] text-[2rem] font-semibold text-stone-900 sm:text-[2.5rem]">
                What did you notice about yourself?
              </p>
            </footer>
          </div>
        </section>
      </div>
    </main>
  );
}
