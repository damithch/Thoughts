import { handleVoiceSave } from "@/lib/voice-handlers";
import { withWebVoiceUser } from "@/lib/web-voice-auth";

export const dynamic = "force-dynamic";

// POST /api/voice/save: the web version of /api/v1/voice/save (browser session).
export async function POST(request: Request) {
  return withWebVoiceUser(request, (user) => handleVoiceSave(request, user));
}
