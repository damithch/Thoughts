import { withMobileUser } from "@/lib/mobile-api";
import { handleVoiceSave } from "@/lib/voice-handlers";

export const dynamic = "force-dynamic";

// POST /api/v1/voice/save {
//   thought: { title, emotions, lifeArea?, trigger?, mood, summary, body, tags?, linkedBookIdeaId?,
//              insightReflection? }   (older builds send `category` instead of the three fields)
//   tasks?: [{ title, date (YYYY-MM-DD | null), priority? }],
//   worries?: [string],
//   sessionNotes?: [string],
//   requestId
// } -> 201 { thought, tasksCreated, worriesParked, sessionNotesAdded }
// Saves the reviewed draft. A retry with the same requestId returns the saved thought without
// adding the tasks or worries twice.
export const POST = withMobileUser((request, user) => handleVoiceSave(request, user));
