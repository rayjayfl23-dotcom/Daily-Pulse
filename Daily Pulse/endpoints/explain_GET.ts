import superjson from "superjson";
import { schema, OutputType } from "./explain_GET.schema";
import { explainStory } from "../helpers/explainStory";
import { aiErrorResponse } from "../helpers/aiErrorResponse";

export async function handle(request: Request) {
  let input: { url: string; title: string; source: string; snippet: string };
  try {
    const url = new URL(request.url);
    input = schema.parse({
      url: url.searchParams.get("url") ?? "",
      title: url.searchParams.get("title") ?? "",
      source: url.searchParams.get("source") ?? undefined,
      snippet: url.searchParams.get("snippet") ?? undefined,
    });
  } catch {
    return new Response(superjson.stringify({ error: "This story can't be explained." }), { status: 400 });
  }

  try {
    const { creditsUsed, ...result } = await explainStory(input);
    console.log(`Explained (${result.basedOn}) ${input.url}: ${creditsUsed} Floot credits`);
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // A story's explainer is the same for everyone: the CDN keeps it a day.
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=43200",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "Couldn't explain this story right now.");
  }
}