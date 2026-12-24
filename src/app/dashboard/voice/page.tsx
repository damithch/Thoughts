import { redirect } from "next/navigation";

import { VoiceClient } from "@/app/dashboard/voice/voice-client";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function VoicePage() {
  const currentUser = await getCurrentUser();

  if (!currentUser) {
    redirect("/login");
  }

  return (
    <main className="min-h-screen px-4 py-6 text-stone-900 sm:px-6 sm:py-10">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
        <header className="garden-header scene-voice">
          <p className="text-sm text-stone-600">Speak a thought</p>
          <h1 className="mt-1 font-[family:var(--font-display)] text-3xl font-bold leading-tight sm:text-4xl">Say it out loud</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-stone-600">
            Talk in any language for up to 10 minutes. Gemini hears it and drafts a journal card, tasks and worries.
            Nothing is saved until you check it and press Save.
          </p>
        </header>
        <VoiceClient />
      </div>
    </main>
  );
}
