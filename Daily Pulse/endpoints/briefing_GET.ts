import superjson from "superjson";
import type { OutputType } from "./briefing_GET.schema";
import { generateBriefing } from "../helpers/generateBriefing";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(_request: Request) {
  try {
    const { items, headline, creditsUsed } = await generateBriefing();
    console.log(`Briefing generated: ${items.length} bullets, ${creditsUsed} Floot credits`);
    const output: OutputType = { items, generatedAt: new Date().toISOString(), ...(headline ? { headline } : {}) };
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // One briefing an hour for everyone, so AI cost doesn't grow with visitors.
        "Cache-Control": "public, max-age=900, s-maxage=3600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "Today's briefing is unavailable right now.");
  }
}