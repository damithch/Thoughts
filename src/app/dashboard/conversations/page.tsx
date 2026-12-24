import { redirect } from "next/navigation";

import { deleteConversationSummaryAction } from "@/app/actions";
import { Toast } from "@/app/components/toast";
import { getCurrentUser } from "@/lib/auth";
import { getConversationSummariesByUser } from "@/lib/db";
import { toColomboDateTime } from "@/lib/time";

export const dynamic = "force-dynamic";

type ConversationsPageProps = {
  searchParams?: Promise<{
    toast?: string;
    type?: "success" | "error" | "info";
  }>;
};

const conversationToastMessages: Record<string, string> = {
  deleted: "Conversation log deleted.",
  delete_failed: "That conversation log could not be deleted.",
};

export default async function ConversationsPage({ searchParams }: ConversationsPageProps) {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  const params = await searchParams;
  const toastMessage = params?.toast ? conversationToastMessages[params.toast] : undefined;
  const conversationSummaries = await getConversationSummariesByUser(currentUser.id, 24);

  const months = new Map<string, typeof conversationSummaries>();

  for (const summary of conversationSummaries) {
    const key = summary.conversation_date.slice(0, 7);
    months.set(key, [...(months.get(key) ?? []), summary]);
  }

  const monthLabel = (key: string) =>
    new Date(`${key}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
  const moodColour = (mood: number) => (mood >= 7 ? "#2F7A4A" : mood >= 5 ? "#57B374" : mood >= 3 ? "#F7C548" : "#F2786B");

  return (
    <main className="min-h-screen px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      {toastMessage ? <Toast message={toastMessage} tone={params?.type} /> : null}
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
        <header className="garden-header scene-conversations">
          <p className="text-sm font-semibold text-emerald-700">Conversations</p>
          <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight text-stone-900 sm:text-4xl">
            Talks we had, kept as notes
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-stone-600">
            {conversationSummaries.length === 0
              ? "Nothing here yet."
              : `${conversationSummaries.length} ${conversationSummaries.length === 1 ? "talk" : "talks"} so far, the latest on ${conversationSummaries[0].conversation_date}.`}
          </p>
          <details className="mt-2 max-w-2xl text-sm text-stone-600">
            <summary className="cursor-pointer font-medium text-emerald-800">What goes here</summary>
            <p className="mt-1">
              Summaries Claude saves after a conversation with you: the topics, what came out of it,
              anything to do next and how you felt. They are kept apart from your journal.
            </p>
          </details>
        </header>

        {conversationSummaries.length === 0 ? (
          <div className="rounded-[1.25rem] border border-dashed border-[#C9B79A] bg-white/70 p-8 text-center text-sm text-stone-600">
            When Claude saves a conversation for you, it will show up here.
          </div>
        ) : null}

        {[...months.entries()].map(([key, summaries]) => (
          <section key={key}>
            <h2 className="mb-3 font-[family:var(--font-display)] text-lg font-semibold text-stone-900">
              {monthLabel(key)}
            </h2>
            <ol className="relative space-y-3 border-l-2 border-dashed border-[#C9B79A] pl-5 sm:pl-6">
              {summaries.map((summary) => (
                <li key={summary.id} className="relative">
                  <span
                    className="absolute -left-[31px] top-5 h-4 w-4 rounded-full border-[3px] border-[#F6F3EA] sm:-left-[35px]"
                    style={{ background: summary.mood_context ? moodColour(summary.mood_context) : "#C9B79A" }}
                    aria-hidden
                  />
                  <article className="rounded-[1.25rem] border border-emerald-950/10 bg-white p-4 sm:p-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-stone-500">
                      <span className="font-medium text-stone-700">
                        {new Date(`${summary.conversation_date}T00:00:00Z`).toLocaleDateString("en-US", {
                          weekday: "short",
                          day: "numeric",
                          month: "short",
                          timeZone: "UTC",
                        })}
                      </span>
                      {summary.mood_context ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-800">
                          Mood {summary.mood_context} of 10
                        </span>
                      ) : null}
                    </div>

                    <h3 className="mt-1.5 font-[family:var(--font-display)] text-xl font-semibold leading-snug text-stone-900">
                      {summary.title}
                    </h3>

                    {summary.key_topics.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {summary.key_topics.map((topic) => (
                          <span
                            key={`${summary.id}-${topic}`}
                            className="rounded-full bg-[#F1ECE2] px-2.5 py-0.5 text-xs text-stone-700"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    ) : null}

                    <p className="mt-3 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-stone-700">
                      {summary.insights}
                    </p>

                    <details className="group mt-2">
                      <summary className="cursor-pointer text-sm font-medium text-emerald-800">
                        Read the full notes
                        {summary.action_items.length > 0
                          ? ` and ${summary.action_items.length} next ${summary.action_items.length === 1 ? "step" : "steps"}`
                          : ""}
                      </summary>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-stone-700">{summary.insights}</p>
                      {summary.action_items.length > 0 ? (
                        <ul className="mt-3 space-y-1.5 rounded-2xl bg-[#FDF6E3] p-3 text-sm text-stone-700">
                          {summary.action_items.map((item) => (
                            <li key={`${summary.id}-action-${item}`} className="flex gap-2">
                              <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#F7C548]" aria-hidden />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      <div className="mt-3 flex items-center justify-between gap-3 text-xs text-stone-400">
                        <span>Saved {toColomboDateTime(summary.created_at)}</span>
                        <form action={deleteConversationSummaryAction}>
                          <input type="hidden" name="conversationId" value={summary.id} />
                          <button
                            type="submit"
                            className="rounded-full px-3 py-1.5 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
                          >
                            Delete
                          </button>
                        </form>
                      </div>
                    </details>
                  </article>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </main>
  );
}
