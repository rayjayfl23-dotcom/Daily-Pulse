import superjson from "superjson";
import { FlootAiOutOfCreditsError, FlootAiRateLimitError } from "@floot/ai";

/** Server-side: maps an AI failure to the response the app's frontend expects (OUT_OF_CREDITS is shown quietly). */
export function aiErrorResponse(error: unknown, fallbackMessage: string): Response {
  if (error instanceof FlootAiOutOfCreditsError) {
    return new Response(
      superjson.stringify({
        error: "AI features are temporarily unavailable. Please contact the app owner.",
        code: "OUT_OF_CREDITS",
      }),
      { status: 503, headers: { "Content-Type": "application/json" } },
    );
  }
  if (error instanceof FlootAiRateLimitError) {
    return new Response(
      superjson.stringify({ error: "Pulse AI is busy right now. Try again in a minute.", code: "RATE_LIMITED" }),
      { status: 429, headers: { "Content-Type": "application/json" } },
    );
  }
  console.error(fallbackMessage, error instanceof Error ? error.message : error);
  return new Response(superjson.stringify({ error: fallbackMessage }), {
    status: 502,
    headers: { "Content-Type": "application/json" },
  });
}