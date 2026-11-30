"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; icon: string };

// Stroke icons (24px viewBox), drawn with currentColor.
const NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "M12 3v2M12 19v2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M3 12h2M19 12h2M5.6 18.4L7 17M17 7l1.4-1.4M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0z" },
  { href: "/dashboard/tasks", label: "Tasks", icon: "M4 12l5 5L20 6" },
  { href: "/dashboard/worry-postponement", label: "Worry time", icon: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" },
  { href: "/dashboard/activation", label: "Activation", icon: "M13 2L4 14h7l-1 8 9-12h-7z" },
  { href: "/dashboard/attention", label: "Attention", icon: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
  { href: "/dashboard/insights", label: "Book insights", icon: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" },
  { href: "/dashboard/completion", label: "Completion", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/dashboard/session", label: "Next session", icon: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" },
  { href: "/dashboard/conversations", label: "Conversations", icon: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" },
  { href: "/dashboard/support", label: "Support", icon: "M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21.2l8.8-8.8a5.5 5.5 0 0 0 0-7.8z" },
  { href: "/dashboard/settings", label: "Settings", icon: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" },
];

function isActive(pathname: string, href: string) {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function AppSidebar({
  userName,
  streak,
  logoutAction,
}: {
  userName: string;
  streak: number;
  logoutAction: () => Promise<void>;
}) {
  const pathname = usePathname() ?? "/dashboard";

  return (
    <aside className="shrink-0 border-b border-emerald-950/10 bg-white backdrop-blur lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:border-b-0 lg:border-r lg:bg-transparent">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 lg:px-6 lg:pt-7">
        <Link href="/dashboard" className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-950 font-[family:var(--font-display)] text-lg text-white"
          >
            T
          </span>
          <span className="flex flex-col">
            <span className="font-[family:var(--font-display)] text-xl leading-tight text-stone-900">Thoughts</span>
            <span className="text-[11px] uppercase tracking-[0.16em] text-stone-500">{userName}</span>
          </span>
        </Link>
        <form action={logoutAction} className="lg:hidden">
          <button
            type="submit"
            className="rounded-full border border-emerald-950/10 px-4 py-2 text-xs uppercase tracking-[0.14em] text-stone-700 transition hover:bg-white"
          >
            Log out
          </button>
        </form>
      </div>

      <nav aria-label="Main" className="mt-3 overflow-x-auto px-2 pb-3 lg:mt-7 lg:flex-1 lg:overflow-y-auto lg:px-4">
        <ul className="flex gap-1 lg:flex-col">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-11 items-center gap-3 whitespace-nowrap rounded-2xl px-3 text-[15px] transition ${
                    active
                      ? "bg-emerald-100 font-semibold text-emerald-950"
                      : "text-stone-600 hover:bg-white hover:text-stone-900"
                  }`}
                >
                  <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                    <path d={item.icon} />
                  </svg>
                  <span>{item.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="hidden flex-col gap-3 px-4 pb-6 lg:flex">
        <div className="rounded-2xl bg-emerald-50 p-4">
          <p className="text-[11px] uppercase tracking-[0.16em] text-stone-500">Streak</p>
          <p className="mt-1 font-[family:var(--font-display)] text-2xl text-stone-900">
            {streak === 1 ? "1 day" : `${streak} days`}
          </p>
          <p className="mt-1 text-xs leading-5 text-stone-600">Days in a row you dropped a daily anchor.</p>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="h-11 w-full rounded-full border border-emerald-950/10 text-xs uppercase tracking-[0.16em] text-stone-700 transition hover:bg-white"
          >
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
