import { redirect } from "next/navigation";

import { Toast } from "@/app/components/toast";
import { getCurrentUser } from "@/lib/auth";
import {
  getTaskCompletionStats,
  getRecurringSkipsByUserMonth,
  getRecurringTasksByUser,
  getTasksByUserMonth,
  type RecurringTask,
  type TaskItem,
  type TaskStatus,
} from "@/lib/db";
import { isRoutineScheduledOn } from "@/lib/tasks/recurrence";
import { computeDayStreak } from "@/lib/tasks/stats";
import {
  getCurrentColomboDate,
  getCurrentColomboMonth,
} from "@/lib/time";

type CompletionPageProps = {
  searchParams?: Promise<{
    toast?: string;
    type?: "success" | "error" | "info";
  }>;
};

type MatrixRow = {
  id: string;
  title: string;
  source: "recurring" | "task";
  priority: TaskItem["priority"];
  tags: string[];
  note: string;
  cells: Record<string, TaskStatus | null>;
  closedCount: number;
  totalCount: number;
  currentStreak: number;
  bestStreak: number;
};

function getMonthDays(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  const lastDay = new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();

  return Array.from({ length: lastDay }, (_, index) => {
    const day = String(index + 1).padStart(2, "0");

    return `${month}-${day}`;
  });
}

function isRecurringScheduled(task: RecurringTask, date: string) {
  return isRoutineScheduledOn(task, date);
}

function isDone(status: TaskStatus | null) {
  return status === "done";
}

// A skipped task (or no task) neither completes nor breaks a streak, and is left out of rates.
function isNeutral(status: TaskStatus | null) {
  return status === null || status === "skipped";
}

function getStreakMetrics(cells: Record<string, TaskStatus | null>, days: string[]) {
  let current = 0;
  let best = 0;
  let running = 0;

  for (const day of days) {
    const status = cells[day];

    if (isDone(status)) {
      running += 1;
      best = Math.max(best, running);
    } else if (!isNeutral(status)) {
      running = 0;
    }
  }

  for (let index = days.length - 1; index >= 0; index -= 1) {
    const status = cells[days[index]];

    if (isDone(status)) {
      current += 1;
      continue;
    }

    if (!isNeutral(status)) {
      break;
    }
  }

  return {
    current,
    best,
  };
}

function getDotClasses(status: TaskStatus | null, isFuture: boolean) {
  if (isFuture) {
    return "h-2 w-2 bg-stone-200/70";
  }

  if (status === "done") {
    return "h-3.5 w-3.5 bg-emerald-600 shadow-[0_0_0_2px_rgba(87,179,116,0.25)]";
  }

  if (status === "in_progress") {
    return "h-3.5 w-3.5 bg-[#F7C548]";
  }

  if (status === "skipped") {
    return "h-3 w-3 border-2 border-[#C9B79A] bg-transparent";
  }

  if (status === "todo") {
    return "h-3 w-3 border-2 border-dashed border-[#A07A5C] bg-[#E7DED3]";
  }

  return "h-1.5 w-1.5 bg-stone-300/60";
}

function statusWord(status: TaskStatus | null) {
  if (status === "done") return "grown";
  if (status === "in_progress") return "growing";
  if (status === "skipped") return "skipped";
  if (status === "todo") return "still a seed";
  return "not planted";
}

// One little plant per day: bare soil, a sprout, a plant or a flower, by how much of the day grew.
function DayPlant({ done, total }: { done: number; total: number }) {
  const rate = total === 0 ? -1 : done / total;

  if (rate < 0) {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <ellipse cx="16" cy="27" rx="10" ry="3" fill="#E7DED3" />
      </svg>
    );
  }

  if (rate === 0) {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <ellipse cx="16" cy="27" rx="10" ry="3" fill="#C9A27A" />
        <circle cx="16" cy="24" r="2" fill="#7A5236" />
      </svg>
    );
  }

  if (rate < 0.5) {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <ellipse cx="16" cy="27" rx="10" ry="3" fill="#C9A27A" />
        <path d="M16 26v-7" stroke="#2F7A4A" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="13" cy="19" rx="3.5" ry="2" fill="#57B374" transform="rotate(-30 13 19)" />
      </svg>
    );
  }

  if (rate < 1) {
    return (
      <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
        <ellipse cx="16" cy="27" rx="10" ry="3" fill="#C9A27A" />
        <path d="M16 26V11" stroke="#2F7A4A" strokeWidth="2" strokeLinecap="round" />
        <ellipse cx="12.5" cy="19" rx="4" ry="2.2" fill="#3E9B5F" transform="rotate(-30 12.5 19)" />
        <ellipse cx="19.5" cy="15" rx="4" ry="2.2" fill="#57B374" transform="rotate(30 19.5 15)" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8" aria-hidden>
      <ellipse cx="16" cy="27" rx="10" ry="3" fill="#C9A27A" />
      <path d="M16 26V12" stroke="#2F7A4A" strokeWidth="2" strokeLinecap="round" />
      <ellipse cx="12.5" cy="20" rx="4" ry="2.2" fill="#3E9B5F" transform="rotate(-30 12.5 20)" />
      {[[0, -4], [-4, 0], [4, 0], [-2.5, 3.5], [2.5, 3.5]].map(([dx, dy]) => (
        <circle key={`${dx}-${dy}`} cx={16 + dx} cy={9 + dy} r="3" fill="#F2786B" />
      ))}
      <circle cx="16" cy="9" r="2.4" fill="#F7C548" />
    </svg>
  );
}

function buildMatrixRows(
  recurringTasks: RecurringTask[],
  monthTasks: TaskItem[],
  monthDays: string[],
  today: string,
  skippedOccurrences: Set<string>,
) {
  const rows = new Map<string, MatrixRow>();

  for (const recurringTask of recurringTasks) {
    const intersectsMonth = monthDays.some((day) => isRecurringScheduled(recurringTask, day));

    if (!intersectsMonth) {
      continue;
    }

    const cells = Object.fromEntries(monthDays.map((day) => [day, null])) as Record<
      string,
      TaskStatus | null
    >;

    rows.set(`recurring-${recurringTask.id}`, {
      id: `recurring-${recurringTask.id}`,
      title: recurringTask.title,
      source: "recurring",
      priority: recurringTask.priority,
      tags: recurringTask.tags,
      note: recurringTask.note,
      cells,
      closedCount: 0,
      totalCount: 0,
      currentStreak: 0,
      bestStreak: 0,
    });
  }

  for (const task of monthTasks) {
    const key =
      task.recurring_task_id !== null ? `recurring-${task.recurring_task_id}` : `task-${task.title}`;

    if (!rows.has(key)) {
      const cells = Object.fromEntries(monthDays.map((day) => [day, null])) as Record<
        string,
        TaskStatus | null
      >;

      rows.set(key, {
        id: key,
        title: task.title,
        source: task.recurring_task_id !== null ? "recurring" : "task",
        priority: task.priority,
        tags: task.tags,
        note: task.note,
        cells,
        closedCount: 0,
        totalCount: 0,
        currentStreak: 0,
        bestStreak: 0,
      });
    }

    const row = rows.get(key);

    if (!row || !task.scheduled_date) {
      continue;
    }

    row.cells[task.scheduled_date] = task.status;
    row.priority = task.priority;

    if (row.tags.length === 0 && task.tags.length > 0) {
      row.tags = task.tags;
    }

    if (!row.note && task.note) {
      row.note = task.note;
    }
  }

  const output = Array.from(rows.values())
    .map((row) => {
      for (const day of monthDays) {
        const status = row.cells[day];

        if (status !== null) {
          if (!isNeutral(status)) {
            row.totalCount += 1;
          }
          if (isDone(status)) {
            row.closedCount += 1;
          }
          continue;
        }

        if (row.source === "recurring") {
          const recurringTask = recurringTasks.find((task) => `recurring-${task.id}` === row.id);

          // A routine day the user deleted on purpose is left empty, not counted as missed.
          if (
            recurringTask &&
            day <= today &&
            isRecurringScheduled(recurringTask, day) &&
            !skippedOccurrences.has(`${recurringTask.id}:${day}`)
          ) {
            row.cells[day] = "todo";
            row.totalCount += 1;
          }
        }
      }

      const streaks = getStreakMetrics(row.cells, monthDays.filter((day) => day <= today));
      row.currentStreak = streaks.current;
      row.bestStreak = streaks.best;

      return row;
    })
    .filter((row) => monthDays.some((day) => row.cells[day] !== null))
    .sort((left, right) => {
      const sourceOrder = { recurring: 0, task: 1 };
      const priorityOrder = { high: 0, medium: 1, low: 2 };

      return (
        sourceOrder[left.source] - sourceOrder[right.source] ||
        priorityOrder[left.priority] - priorityOrder[right.priority] ||
        left.title.localeCompare(right.title)
      );
    });

  return output;
}

export default async function TaskCompletionPage(props: CompletionPageProps) {
  const params = await props.searchParams;
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const currentDate = getCurrentColomboDate();
  const currentMonth = getCurrentColomboMonth();
  const monthDays = getMonthDays(currentMonth);
  const [recurringTasks, monthTasks, recurringSkips, completionHistory] = await Promise.all([
    getRecurringTasksByUser(currentUser.id),
    getTasksByUserMonth(currentUser.id, currentMonth),
    getRecurringSkipsByUserMonth(currentUser.id, currentMonth),
    getTaskCompletionStats(currentUser.id, 120),
  ]);
  // Same source and rules as the weekly review: empty days don't break the streak.
  const dayStreak = computeDayStreak(
    completionHistory.map((day) => ({ date: day.date, total: day.total_tasks, done: day.completed_tasks })),
    currentDate,
  );

  const skippedOccurrences = new Set(
    recurringSkips.map((skip) => `${skip.recurring_task_id}:${skip.skip_date}`),
  );
  const matrixRows = buildMatrixRows(
    recurringTasks,
    monthTasks,
    monthDays,
    currentDate,
    skippedOccurrences,
  );
  const activeDays = monthDays.filter((day) => day <= currentDate);
  const monthDayStats = activeDays.map((day) => {
    const statuses = matrixRows
      .map((row) => row.cells[day])
      .filter((status): status is TaskStatus => !isNeutral(status));

    return {
      date: day,
      total_tasks: statuses.length,
      completed_tasks: statuses.filter((status) => isDone(status)).length,
    };
  });
  const totalTasks = monthDayStats.reduce((sum, day) => sum + day.total_tasks, 0);
  const closedTasks = monthDayStats.reduce((sum, day) => sum + day.completed_tasks, 0);
  const overallRate = totalTasks === 0 ? 0 : Math.round((closedTasks / totalTasks) * 100);
  const todayStats = monthDayStats.find((day) => day.date === currentDate) ?? null;
  const bestRowStreak = matrixRows.length > 0 ? Math.max(...matrixRows.map((row) => row.bestStreak)) : 0;
  const perfectDays = monthDayStats.filter(
    (day) => day.total_tasks > 0 && day.completed_tasks === day.total_tasks,
  ).length;
  const currentMonthLabel = new Date(`${currentMonth}-01T00:00:00Z`).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const daysLeft = monthDays.length - activeDays.length;
  const sortedRows = [...matrixRows].sort((left, right) => {
    const leftRate = left.totalCount === 0 ? 0 : left.closedCount / left.totalCount;
    const rightRate = right.totalCount === 0 ? 0 : right.closedCount / right.totalCount;

    return rightRate - leftRate || right.currentStreak - left.currentStreak;
  });
  const routineRows = sortedRows.filter((row) => row.source === "recurring");
  const oneOffRows = sortedRows.filter((row) => row.source === "task");

  const renderRow = (row: MatrixRow) => {
    const progress = row.totalCount === 0 ? 0 : Math.round((row.closedCount / row.totalCount) * 100);

    return (
      <article
        key={row.id}
        className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold text-stone-900">{row.title}</h3>
            <p className="mt-0.5 text-xs text-stone-500">
              {row.closedCount} of {row.totalCount} grown
              {row.bestStreak > 1 ? ` · best run ${row.bestStreak} days` : ""}
            </p>
          </div>
          {row.currentStreak >= 2 ? (
            <span className="shrink-0 rounded-full bg-[#FDF1CF] px-2.5 py-1 text-xs font-semibold text-[#8A6414]">
              {row.currentStreak} days in a row
            </span>
          ) : (
            <span className="shrink-0 text-sm font-semibold text-emerald-700">{progress}%</span>
          )}
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-[5px]">
          {monthDays.map((day) => {
            const status = row.cells[day];
            const isFuture = day > currentDate;

            return (
              <span
                key={`${row.id}-${day}`}
                className={`flex h-4 w-4 items-center justify-center ${
                  day === currentDate ? "rounded-full ring-2 ring-emerald-300 ring-offset-1" : ""
                }`}
                title={`${Number(day.slice(-2))} · ${statusWord(isFuture ? null : status)}`}
              >
                <span className={`block rounded-full ${getDotClasses(status, isFuture)}`} />
              </span>
            );
          })}
        </div>

        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[#EFE7DC]">
          <div className="h-full rounded-full bg-emerald-600" style={{ width: `${progress}%` }} />
        </div>
      </article>
    );
  };

  return (
    <div className="min-h-screen px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      {params?.toast ? <Toast message="View task completion" tone={params?.type} /> : null}

      <div className="mx-auto max-w-6xl">
        <header className="garden-header scene-completion mb-6">
          <p className="text-sm font-semibold text-emerald-700">Completion · {currentMonthLabel}</p>
          <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
            Your harvest this month
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">
            {closedTasks} of {totalTasks} tasks grown so far, with {daysLeft} {daysLeft === 1 ? "day" : "days"} left in the month.
          </p>
        </header>

        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { label: "Grown this month", value: `${overallRate}%`, note: `${closedTasks} of ${totalTasks} tasks` },
            { label: "Today", value: todayStats ? `${todayStats.completed_tasks} of ${todayStats.total_tasks}` : "0 of 0", note: "tasks grown" },
            { label: "Full days in a row", value: `${dayStreak.current}`, note: `best ${dayStreak.best}` },
            { label: "Days in full bloom", value: `${perfectDays}`, note: `best routine run ${bestRowStreak} days` },
          ].map((item) => (
            <div key={item.label} className="rounded-[1.25rem] border border-emerald-950/10 bg-white px-4 py-3">
              <p className="text-xs font-medium text-stone-500">{item.label}</p>
              <p className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-none text-stone-900">
                {item.value}
              </p>
              <p className="mt-1 text-xs text-stone-500">{item.note}</p>
            </div>
          ))}
        </section>

        <section className="mt-5 rounded-[1.25rem] border border-emerald-950/10 bg-white p-4 sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-[family:var(--font-display)] text-lg font-semibold text-stone-900">
              The month as a garden bed
            </h2>
            <p className="text-xs text-stone-500">Each plot is a day. Fuller plants mean more of that day grew.</p>
          </div>
          <div className="mt-3 grid grid-cols-7 gap-1 sm:grid-cols-[repeat(16,minmax(0,1fr))]">
            {monthDays.map((day) => {
              const stats = monthDayStats.find((item) => item.date === day);
              const isFuture = day > currentDate;

              return (
                <div
                  key={day}
                  className={`flex flex-col items-center rounded-xl py-1 ${
                    day === currentDate ? "bg-emerald-50 ring-1 ring-emerald-200" : ""
                  } ${isFuture ? "opacity-35" : ""}`}
                  title={stats ? `${Number(day.slice(-2))}: ${stats.completed_tasks} of ${stats.total_tasks} grown` : `${Number(day.slice(-2))}`}
                >
                  <DayPlant done={stats?.completed_tasks ?? 0} total={isFuture ? 0 : stats?.total_tasks ?? 0} />
                  <span className={`text-[10px] ${day === currentDate ? "font-semibold text-emerald-800" : "text-stone-500"}`}>
                    {Number(day.slice(-2))}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {matrixRows.length === 0 ? (
          <p className="mt-6 rounded-[1.25rem] border border-dashed border-[#C9B79A] bg-white/60 px-5 py-8 text-center text-sm text-stone-500">
            Nothing planted this month yet. Tasks you add will show up here as they grow.
          </p>
        ) : null}

        {routineRows.length > 0 ? (
          <section className="mt-6">
            <h2 className="font-[family:var(--font-display)] text-lg font-semibold text-stone-900">Routines</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-2">{routineRows.map(renderRow)}</div>
          </section>
        ) : null}

        {oneOffRows.length > 0 ? (
          <section className="mt-6">
            <h2 className="font-[family:var(--font-display)] text-lg font-semibold text-stone-900">One-off tasks</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-2">{oneOffRows.map(renderRow)}</div>
          </section>
        ) : null}

        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-stone-500">
          {[
            ["done", "Grown"],
            ["in_progress", "Growing"],
            ["skipped", "Skipped"],
            ["todo", "Still a seed"],
          ].map(([status, label]) => (
            <span key={status} className="inline-flex items-center gap-1.5">
              <span className={`block rounded-full ${getDotClasses(status as TaskStatus, false)}`} />
              {label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
