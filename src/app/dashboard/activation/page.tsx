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
        <header className="garden-header scene-activation">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div>
              <p className="text-sm font-semibold text-emerald-700">
                Activation
              </p>
              <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
                Plant small, pleasant steps
              </h1>
              <p className="mt-2 max-w-3xl text-sm leading-6 text-stone-600">
                Track activities alongside before-and-after ratings for depression,
                pleasure, and achievement, then save the sheet directly to your journal.
              </p>
            </div>

          </div>
        </header>

        <section className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5 sm:p-6">
          <div className="mx-auto max-w-5xl">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-emerald-700">Guided worksheet</p>
                <h2 className="mt-1 font-[family:var(--font-display)] text-2xl font-semibold text-stone-900 sm:text-3xl">Fun and achievement</h2>
                <p className="mt-1 text-sm text-stone-600">Plan a pleasant or useful activity, rate how you feel before, then come back to rate after.</p>
              </div>
            </div>

            <details className="mt-4 rounded-2xl bg-emerald-50 px-4 py-3">
              <summary className="cursor-pointer text-sm font-semibold text-emerald-900">How this works</summary>
              <div className="mt-3 space-y-3 text-sm leading-6 text-stone-700">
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
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">
                <li>New rows start on today&apos;s date ({getCurrentColomboDate()}) unless you change them.</li>
                <li>Save an activity with the three before ratings, then return later to complete the after section.</li>
                <li>Use the same 0 to 8 scale for depression, pleasure and achievement.</li>
              </ul>
            </details>

            <section className="mt-4 rounded-2xl border border-emerald-950/10 bg-white px-4 py-3" aria-label="Rating scale">
              <p className="text-xs font-semibold text-emerald-700">Rating scale</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {ratingScale.map((item) => (
                  <span key={item.value} className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs text-stone-700">
                    <span className="font-bold text-emerald-900">{item.value}</span>
                    {item.label}
                  </span>
                ))}
              </div>
            </section>

            <ActivationWorksheetClient defaultDate={getCurrentColomboDate()} />

            <p className="mt-8 text-center font-[family:var(--font-display)] text-xl font-semibold text-stone-900">
              What did you notice about yourself?
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}
