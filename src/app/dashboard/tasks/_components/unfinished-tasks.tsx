import { TaskList } from "@/app/dashboard/tasks/_components/task-list";
import type { TaskItem } from "@/lib/db";

// One-off tasks left open on earlier days. They stay on the day they were planned, marked
// unfinished; each one can be brought to today on its own.
export function UnfinishedTasks({ tasks, today }: { tasks: TaskItem[]; today: string }) {
  if (tasks.length === 0) {
    return null;
  }

  return (
    <section className="rounded-[1.5rem] border border-stone-900/10 bg-white p-4 shadow-sm sm:p-5">
      <details>
        <summary className="cursor-pointer text-sm text-stone-700">
          <span className="font-semibold">{tasks.length} unfinished</span> from earlier days
        </summary>
        <p className="mt-2 text-xs text-stone-500">
          These stay on the day they were planned. Tap Do today on one if you still want to do it.
        </p>
        <div className="mt-3">
          <TaskList tasks={tasks} showDate today={today} />
        </div>
      </details>
    </section>
  );
}
