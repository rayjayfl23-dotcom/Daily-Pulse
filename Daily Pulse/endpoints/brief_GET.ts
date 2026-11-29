import superjson from "superjson";
import { schema, OutputType } from "./brief_GET.schema";
import { buildBrief } from "../helpers/buildBrief";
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
    return new Response(superjson.stringify({ error: "This story can't be briefed." }), { status: 400 });
  }

  try {
    const { creditsUsed, coverageSearched, ...result } = await buildBrief(input);
    console.log(
      `Brief (${result.basedOn}, ${result.sources.length} sources) ${input.url}: ${creditsUsed} Floot credits`,
    );
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // A story's brief is the same for everyone: the CDN keeps it a day, or an hour
        // when the search for other coverage failed, so a fuller brief replaces it soon.
        "Cache-Control": coverageSearched
          ? "public, max-age=3600, s-maxage=86400, stale-while-revalidate=43200"
          : "public, max-age=600, s-maxage=3600",
      },
    });
  } catch (error) {
    return aiErrorResponse(error, "Couldn't build a brief for this story right now.");
  }
}
