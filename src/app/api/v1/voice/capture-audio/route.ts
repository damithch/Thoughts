import { withMobileUser } from "@/lib/mobile-api";
import { handleVoiceCaptureAudio } from "@/lib/voice-handlers";

export const dynamic = "force-dynamic";
// A few minutes of audio can take Gemini a while to transcribe.
export const maxDuration = 60;

// POST /api/v1/voice/capture-audio { audio (base64), mimeType, durationMs }
// -> { transcript, draft: { thought, tasks, worries }, worryParking, modelUsed }
export const POST = withMobileUser((request, user) => handleVoiceCaptureAudio(request, user, "phone"));
