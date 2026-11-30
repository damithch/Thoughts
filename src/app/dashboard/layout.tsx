import { logoutAction } from "@/app/actions";
import { AppSidebar } from "@/app/dashboard/_components/app-sidebar";
import { getCurrentUser } from "@/lib/auth";
import { getAnchorStreak } from "@/lib/db";
import { getCurrentColomboDate } from "@/lib/time";

// The app shell: a sidebar for every dashboard page, content on the right.
// Each page still checks the session and redirects on its own.
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    return <>{children}</>;
  }

  let streak = 0;
  try {
    streak = (await getAnchorStreak(currentUser.id, getCurrentColomboDate())).currentStreak;
  } catch {
    streak = 0;
  }

  return (
    <div className="app-shell flex min-h-screen flex-col bg-background lg:flex-row">
      <AppSidebar userName={currentUser.name} streak={streak} logoutAction={logoutAction} />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
