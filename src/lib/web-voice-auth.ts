import "server-only";

import { getCurrentUser } from "@/lib/auth";
import { apiError } from "@/lib/mobile-api";

// The web dashboard's voice routes use the browser session. They only accept requests from this
// site's own pages (same Origin), so another site can't post to them with the user's cookie.
export async function withWebVoiceUser(request: Request, handler: (user: { id: number }) => Promise<Response>) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");

  if (!origin || !host || new URL(origin).host !== host) {
    return apiError("This request must come from the ThoughtNest website.", 403);
  }

  const user = await getCurrentUser();
  if (!user) return apiError("Sign in again to continue.", 401);

  try {
    return await handler(user);
  } catch (error) {
    console.error(`Web voice ${new URL(request.url).pathname} failed.`, error);
    return apiError("Something went wrong on the server.", 500);
  }
}
