"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type NavItem = { href: string; label: string; icon: string };

// Stroke icons (24px viewBox), drawn with currentColor.
const NAV: NavItem[] = [
  { href: "/dashboard", label: "Today", icon: "M12 21V11M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z" },
  { href: "/dashboard/voice", label: "Speak a thought", icon: "M9 3h6v11H9zM5 11a7 7 0 0 0 14 0M12 18v3" },
  { href: "/dashboard/tasks", label: "Tasks", icon: "M4 12l5 5L20 6" },
  { href: "/dashboard/journal", label: "Journal", icon: "M12 6c-2-1.5-5-2-8-1.5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5v-13c-3-.5-6 0-8 1.5zM12 6v13" },
  { href: "/dashboard/worry-postponement", label: "Worry time", icon: "M12 7v5l3 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0z" },
  { href: "/dashboard/attention", label: "Attention", icon: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z" },
  { href: "/dashboard/insights", label: "Book insights", icon: "M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM5 17a3 3 0 0 1 3-3h11" },
  { href: "/dashboard/completion", label: "Completion", icon: "M4 20V10M10 20V4M16 20v-7M22 20H2" },
  { href: "/dashboard/session", label: "Next session", icon: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" },
  { href: "/dashboard/conversations", label: "Conversations", icon: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" },
  { href: "/dashboard/activation", label: "Activation", icon: "M13 2L4 14h7l-1 8 9-12h-7z" },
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
    <aside className="garden-sidebar shrink-0 lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:flex-col lg:overflow-y-auto">
      <div className="flex items-center justify-between gap-3 px-4 pt-4 lg:px-6 lg:pt-7">
        <Link href="/dashboard" className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10"
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#57B374" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 21V11M12 11c0-4 3-6 7-6 0 4-3 6-7 6zM12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5z" />
            </svg>
          </span>
          <span className="flex flex-col">
            <span className="font-[family:var(--font-display)] text-xl font-bold leading-tight text-[#F2FBF4]">ThoughtNest</span>
            <span className="text-xs text-[#C9DDD0]">{userName}</span>
          </span>
        </Link>
        <form action={logoutAction} className="lg:hidden">
          <button
            type="submit"
            className="rounded-full border border-white/20 px-4 py-2 text-xs font-semibold text-[#F2FBF4] transition hover:bg-white/10"
          >
            Log out
          </button>
        </form>
      </div>

      <nav aria-label="Main" className="mt-3 overflow-x-auto px-2 pb-3 lg:mt-6 lg:flex-1 lg:overflow-visible lg:px-4">
        <ul className="flex gap-1 lg:flex-col">
          {NAV.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <li key={item.href} className="shrink-0">
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`flex h-10 items-center gap-3 whitespace-nowrap rounded-2xl px-3 text-[15px] transition ${
                    active
                      ? "bg-white/15 font-semibold text-[#F2FBF4]"
                      : "text-[#C9DDD0] hover:bg-white/10 hover:text-[#F2FBF4]"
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
        <div className="rounded-2xl bg-white/10 p-4">
          <p className="text-xs font-semibold text-[#9FD9AE]">Anchor streak</p>
          <p className="mt-1 font-[family:var(--font-display)] text-2xl font-bold text-[#F2FBF4]">
            {streak === 1 ? "1 day" : `${streak} days`}
          </p>
          <p className="mt-1 text-xs leading-5 text-[#C9DDD0]">Days in a row your anchor grew a tree.</p>
        </div>
        <form action={logoutAction}>
          <button
            type="submit"
            className="h-11 w-full rounded-full border border-white/20 text-sm font-semibold text-[#F2FBF4] transition hover:bg-white/10"
          >
            Log out
          </button>
        </form>
      </div>
    </aside>
  );
}
