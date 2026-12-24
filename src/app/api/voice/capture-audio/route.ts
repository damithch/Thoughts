import { handleVoiceCaptureAudio } from "@/lib/voice-handlers";
import { withWebVoiceUser } from "@/lib/web-voice-auth";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/voice/capture-audio: the web version of /api/v1/voice/capture-audio (browser session).
export async function POST(request: Request) {
  return withWebVoiceUser(request, (user) => handleVoiceCaptureAudio(request, user, "browser"));
}
