import Link from "next/link";

import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

const workflows = [
  {
    title: "Plant",
    text: "Write a thought or speak it out loud, and it lands in your journal as a flower.",
    colour: "#F2786B",
  },
  {
    title: "Tend",
    text: "Plan the day. Each task you finish grows a plant, and routines come back on their own.",
    colour: "#57B374",
  },
  {
    title: "Watch it grow",
    text: "See your month as a garden bed: moods, full days and the days you skipped.",
    colour: "#F7C548",
  },
  {
    title: "Find",
    text: "Search everything you wrote by meaning, and ask questions grounded in your own words.",
    colour: "#9B7BD8",
  },
];

// A sample fortnight for the preview: 0 = bare soil, 1 = seed, 2 = sprout, 3 = plant, 4 = flower.
const sampleDays: Array<{ day: number; growth: 0 | 1 | 2 | 3 | 4; isToday?: boolean; isFuture?: boolean }> = [
  { day: 1, growth: 4 },
  { day: 2, growth: 3 },
  { day: 3, growth: 2 },
  { day: 4, growth: 0 },
  { day: 5, growth: 3 },
  { day: 6, growth: 4 },
  { day: 7, growth: 4 },
  { day: 8, growth: 3, isToday: true },
  { day: 9, growth: 0, isFuture: true },
  { day: 10, growth: 0, isFuture: true },
  { day: 11, growth: 0, isFuture: true },
  { day: 12, growth: 0, isFuture: true },
  { day: 13, growth: 0, isFuture: true },
  { day: 14, growth: 0, isFuture: true },
];

function Plot({ growth }: { growth: 0 | 1 | 2 | 3 | 4 }) {
  return (
    <svg viewBox="0 0 32 32" className="h-9 w-9" aria-hidden>
      <ellipse cx="16" cy="27" rx="10" ry="3" fill={growth === 0 ? "#E7DED3" : "#C9A27A"} />
      {growth === 1 ? <circle cx="16" cy="24" r="2" fill="#7A5236" /> : null}
      {growth >= 2 ? (
        <path d={`M16 26V${growth === 2 ? 19 : 12}`} stroke="#2F7A4A" strokeWidth="2" strokeLinecap="round" />
      ) : null}
      {growth >= 2 ? (
        <ellipse cx="12.5" cy={growth === 2 ? 19 : 20} rx="4" ry="2.2" fill="#3E9B5F" transform={`rotate(-30 12.5 ${growth === 2 ? 19 : 20})`} />
      ) : null}
      {growth >= 3 ? <ellipse cx="19.5" cy="16" rx="4" ry="2.2" fill="#57B374" transform="rotate(30 19.5 16)" /> : null}
      {growth === 4 ? (
        <g>
          {[[0, -4], [-4, 0], [4, 0], [-2.5, 3.5], [2.5, 3.5]].map(([dx, dy]) => (
            <circle key={`${dx}${dy}`} cx={16 + dx} cy={9 + dy} r="3" fill="#F2786B" />
          ))}
          <circle cx="16" cy="9" r="2.4" fill="#F7C548" />
        </g>
      ) : null}
    </svg>
  );
}

export default async function Home() {
  const currentUser = await getCurrentUser();
  const primaryButton =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-[#1F3A2A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#2F7A4A]";
  const secondaryButton =
    "inline-flex min-h-12 items-center justify-center rounded-full bg-white/85 px-6 py-3 text-sm font-semibold text-[#1F3A2A] transition hover:bg-white";

  const actions = currentUser ? (
    <Link href="/dashboard" className={primaryButton}>
      Open your garden
    </Link>
  ) : (
    <>
      <Link href="/register" className={primaryButton}>
        Plant your first seed
      </Link>
      <Link href="/login" className={secondaryButton}>
        Sign in
      </Link>
    </>
  );

  return (
    <main className="min-h-screen bg-[var(--background)] px-4 pb-12 pt-5 text-stone-900 sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10 sm:gap-14">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="inline-flex items-center gap-2 text-[#1F3A2A]">
            <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden>
              <path d="M12 21V11" stroke="#2F7A4A" strokeWidth="2" strokeLinecap="round" />
              <path d="M12 12C12 7 15 4 20 4c0 5-3 8-8 8Z" fill="#57B374" />
              <path d="M12 14C12 10 9.5 8 5 8c0 4 2.5 6 7 6Z" fill="#2F7A4A" />
            </svg>
            <span className="font-[family:var(--font-display)] text-xl font-bold">ThoughtNest</span>
          </Link>
          <nav aria-label="Account" className="flex items-center gap-2">
            {currentUser ? (
              <Link href="/dashboard" className="rounded-full bg-[#1F3A2A] px-4 py-2 text-sm font-semibold text-white">
                Open your garden
              </Link>
            ) : (
              <>
                <Link href="/login" className="rounded-full px-4 py-2 text-sm font-semibold text-emerald-950 hover:bg-white">
                  Sign in
                </Link>
                <Link href="/register" className="rounded-full bg-[#1F3A2A] px-4 py-2 text-sm font-semibold text-white">
                  Create account
                </Link>
              </>
            )}
          </nav>
        </header>

        <section className="garden-header landing-hero">
          <div className="grid items-center gap-8 md:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-sm font-semibold text-emerald-700">A private journal and day planner</p>
              <h1 className="mt-2 font-[family:var(--font-display)] text-4xl font-bold leading-[1.05] text-stone-900 sm:text-5xl lg:text-6xl">
                Grow your days, one small thing at a time.
              </h1>
              <p className="mt-4 max-w-xl text-base leading-7 text-stone-700">
                Write what happened, tend what is next, and watch your days turn into a garden. No feed and no
                followers, just you and your own record.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">{actions}</div>
            </div>

            <div className="rounded-[1.5rem] bg-white p-5 shadow-xl">
              <div className="flex items-baseline justify-between">
                <p className="font-[family:var(--font-display)] text-lg font-semibold text-stone-900">Today</p>
                <p className="text-sm font-semibold text-emerald-700">3 of 5 grown</p>
              </div>
              <div className="mt-3 flex items-end justify-between rounded-2xl bg-[#E4EFE5] px-3 pt-2">
                {([4, 3, 3, 1, 1] as const).map((growth, index) => (
                  <Plot key={index} growth={growth} />
                ))}
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                {[
                  ["Morning walk", true],
                  ["Finish the client demo", true],
                  ["Read for 30 minutes", true],
                  ["Call home", false],
                ].map(([label, done]) => (
                  <li key={String(label)} className="flex items-center gap-2.5">
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded-full border-2 ${
                        done ? "border-[#2F7A4A] bg-[#2F7A4A] text-white" : "border-[#C9B79A]"
                      }`}
                    >
                      {done ? "✓" : ""}
                    </span>
                    <span className={done ? "text-stone-500 line-through" : "text-stone-800"}>{label}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section>
          <h2 className="font-[family:var(--font-display)] text-2xl font-bold text-stone-900">How it works</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {workflows.map((item) => (
              <div key={item.title} className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-5">
                <span className="block h-3 w-3 rounded-full" style={{ background: item.colour }} />
                <h3 className="mt-3 font-[family:var(--font-display)] text-xl font-semibold text-stone-900">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-stone-600">{item.text}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-[1.5rem] bg-[#1F3A2A] p-6 text-[#F2FBF4] sm:p-8">
          <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr] lg:items-center">
            <div>
              <p className="text-sm font-semibold text-[#9FD9AE]">Your month at a glance</p>
              <h2 className="mt-2 font-[family:var(--font-display)] text-3xl font-bold leading-tight sm:text-4xl">
                See the habit, not just the entries.
              </h2>
              <p className="mt-3 text-[15px] leading-7 text-[#CFE3D5]">
                Full days bloom, busy days sprout, and a skipped day is just bare soil, waiting. Nothing scolds you.
              </p>
            </div>
            <div className="grid grid-cols-7 gap-1.5 rounded-[1.25rem] bg-white p-3" aria-hidden>
              {sampleDays.map((item) => (
                <div
                  key={item.day}
                  className={`flex flex-col items-center rounded-xl py-1 ${item.isToday ? "bg-emerald-50 ring-2 ring-emerald-300" : ""} ${
                    item.isFuture ? "opacity-35" : ""
                  }`}
                >
                  <Plot growth={item.growth} />
                  <span className="text-[11px] font-medium text-stone-600">{item.day}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="py-2 text-center">
          <h2 className="font-[family:var(--font-display)] text-3xl font-bold text-stone-900 sm:text-4xl">
            Start with one true sentence.
          </h2>
          <p className="mx-auto mt-3 max-w-md text-base leading-7 text-stone-600">It takes a minute, and it is yours.</p>
          <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">{actions}</div>
        </section>

        <footer className="flex flex-wrap justify-between gap-3 border-t border-stone-900/10 pt-5 text-xs text-stone-500">
          <span>ThoughtNest</span>
          <span>A private journal and day planner</span>
        </footer>
      </div>
    </main>
  );
}
