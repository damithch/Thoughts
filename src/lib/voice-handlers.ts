import "server-only";

import { randomUUID } from "node:crypto";

import { revalidatePath } from "next/cache";

import {
  createPostponedItem,
  createSessionNote,
  createTask,
  createThought,
  getActiveWorryModule,
  getThoughtByIdForUser,
  getThoughtIdByRequestId,
} from "@/lib/db";
import {
  apiError,
  readJsonObject,
  readMood,
  readOwnedBookIdeaId,
  readString,
  readTags,
} from "@/lib/mobile-api";
import { isValidTaskDate, normalizeTaskTitle, parseTaskPriorityValue } from "@/lib/tasks/validation";
import { getCurrentColomboDate } from "@/lib/time";
import { normalizeSessionNoteList } from "@/lib/session-notes";
import { resolveThoughtFields } from "@/lib/thought-fields";
import { normalizeAudioCapture, validateVoiceAudio, VOICE_LIMITS } from "@/lib/voice-capture";
import { loadVoiceCaptureContext, runVoiceCapturePrompt } from "@/lib/voice-capture-server";

// Voice capture handlers shared by the phone app's routes (/api/v1/voice/*, bearer token) and the
// web dashboard's routes (/api/voice/*, browser session). Only the sign-in differs.

type VoiceUser = { id: number };

const VOICE_TASK_TAG = "voice";

// Audio capture: { audio (base64), mimeType, durationMs }
// -> { transcript, draft: { thought, tasks, worries }, worryParking, modelUsed }
// Gemini hears the recording and returns a verbatim transcript plus the draft in one call. The
// audio only passes through memory on its way to Gemini; it is never written anywhere.
export async function handleVoiceCaptureAudio(request: Request, user: VoiceUser, device: "phone" | "browser") {
  const checked = validateVoiceAudio(await readJsonObject(request));

  if (!checked.ok) return apiError(checked.error, 400);

  const context = await loadVoiceCaptureContext(user.id);
  const result = await runVoiceCapturePrompt(
    context,
    "audio",
    [
      { inlineData: { mimeType: checked.value.mimeType, data: checked.value.audio } },
      "Transcribe this journal entry and turn it into the JSON described.",
    ],
    device === "phone" ? "Your recording is kept on your phone." : "Your recording is kept in your browser.",
  );

  if (result instanceof Response) return result;

  const capture = result.parsed
    ? normalizeAudioCapture(result.parsed, { today: context.today, bookIdeaIds: context.bookIdeaIds })
    : null;

  if (!capture) {
    const heardNothing = result.parsed && typeof result.parsed.transcript === "string" && !result.parsed.transcript.trim();
    return apiError(
      heardNothing
        ? `Couldn't make out any words in that recording. Try again a little closer to the ${device === "phone" ? "phone" : "microphone"}.`
        : `The AI's answer didn't make sense. Your recording is kept ${device === "phone" ? "on your phone" : "in your browser"}, so try again.`,
      heardNothing ? 422 : 502,
    );
  }

  return Response.json({
    transcript: capture.transcript,
    draft: capture.draft,
    worryParking: context.worryParking,
    modelUsed: result.modelUsed,
  });
}

// Save: {
//   thought: { title, emotions, lifeArea?, trigger?, mood, summary, body, tags?, linkedBookIdeaId?,
//              insightReflection? }   (older builds send `category` instead of the three fields)
//   tasks?: [{ title, date (YYYY-MM-DD | null), priority? }],
//   worries?: [string],
//   sessionNotes?: [string],
//   requestId
// } -> 201 { thought, tasksCreated, worriesParked, sessionNotesAdded }
// Saves the reviewed draft. A retry with the same requestId returns the saved thought without
// adding the tasks or worries twice.
export async function handleVoiceSave(request: Request, user: VoiceUser) {
  const body = await readJsonObject(request);
  const raw = body?.thought && typeof body.thought === "object" ? (body.thought as Record<string, unknown>) : null;

  if (!body || !raw) return apiError("Send the reviewed thought as a JSON object.", 400);

  const title = readString(raw.title, 200);
  const tags = readTags(raw.tags);
  const fields = resolveThoughtFields(raw, tags);
  const mood = readMood(raw.mood);
  const summary = readString(raw.summary, 2000);

  if (!title || !fields || !mood || !summary) {
    return apiError("The thought needs a title, at least one emotion, mood (1-10) and summary.", 400);
  }

  const sessionNotes = normalizeSessionNoteList(body.sessionNotes);

  // Validate everything before writing anything.
  const rawTasks = Array.isArray(body.tasks) ? body.tasks : [];
  if (rawTasks.length > VOICE_LIMITS.tasks) return apiError(`Add up to ${VOICE_LIMITS.tasks} tasks at once.`, 400);

  const tasks: { title: string; date: string | null; priority: "low" | "medium" | "high" }[] = [];
  for (const item of rawTasks) {
    const record = (item && typeof item === "object" ? item : {}) as Record<string, unknown>;
    const taskTitle = normalizeTaskTitle(record.title);
    const priority = parseTaskPriorityValue(record.priority ?? "medium");
    const date = record.date === null || record.date === undefined || record.date === "" ? null : record.date;

    if (!taskTitle) return apiError("Each task needs a title.", 400);
    if (!priority) return apiError("Task priority must be low, medium or high.", 400);
    if (date !== null && !isValidTaskDate(date)) return apiError(`Check the date for "${taskTitle}".`, 400);

    tasks.push({ title: taskTitle, date, priority });
  }

  const rawWorries = Array.isArray(body.worries) ? body.worries : [];
  const worries = rawWorries.map((worry) => readString(worry, VOICE_LIMITS.worryLength)).filter(Boolean);
  if (worries.length > VOICE_LIMITS.worries) return apiError(`Park up to ${VOICE_LIMITS.worries} worries at once.`, 400);

  const worryModule = worries.length > 0 ? await getActiveWorryModule(user.id) : null;
  if (worries.length > 0 && !worryModule) {
    return apiError("Worries can be parked once a worry postponement is running.", 409);
  }

  const linkedBookIdeaId = await readOwnedBookIdeaId(raw.linkedBookIdeaId, user.id);
  if (linkedBookIdeaId === false) return apiError("That insight idea isn't in your library.", 400);

  const requestId = readString(body.requestId, 100) || randomUUID();
  const alreadySaved = await getThoughtIdByRequestId(user.id, requestId);

  if (alreadySaved) {
    return Response.json(
      {
        thought: await getThoughtByIdForUser(alreadySaved, user.id),
        tasksCreated: 0,
        worriesParked: 0,
        sessionNotesAdded: 0,
        repeated: true,
      },
      { status: 200 },
    );
  }

  const thoughtId = await createThought({
    title,
    category: fields.category,
    emotions: fields.emotions,
    lifeArea: fields.lifeArea,
    trigger: fields.trigger,
    mood,
    summary,
    body: readString(raw.body),
    tags,
    conceptTags: [],
    linkedBookIdeaId: linkedBookIdeaId ?? null,
    insightReflection: readString(raw.insightReflection, 4000),
    userId: user.id,
    requestId,
  });

  for (const task of tasks) {
    await createTask({
      title: task.title,
      priority: task.priority,
      tags: [VOICE_TASK_TAG],
      note: "",
      scheduledDate: task.date,
      userId: user.id,
    });
  }

  if (worryModule) {
    const today = getCurrentColomboDate();
    for (const worry of worries) {
      await createPostponedItem(worryModule.id, today, worry);
    }
  }

  let sessionNotesAdded = 0;
  for (const content of sessionNotes) {
    const result = await createSessionNote({ userId: user.id, content, source: "voice", thoughtId: thoughtId ?? null });
    if (result?.created) sessionNotesAdded += 1;
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/session");
  revalidatePath("/dashboard/tasks", "layout");
  revalidatePath("/");

  const thought = thoughtId ? await getThoughtByIdForUser(thoughtId, user.id) : null;

  return Response.json(
    { thought, tasksCreated: tasks.length, worriesParked: worryModule ? worries.length : 0, sessionNotesAdded },
    { status: 201 },
  );
}
