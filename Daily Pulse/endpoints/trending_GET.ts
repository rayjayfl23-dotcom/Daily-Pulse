import superjson from "superjson";
import { schema, OutputType, TrendingCategoryId } from "./trending_GET.schema";
import { fetchTrending } from "../helpers/fetchTrending";

export async function handle(request: Request) {
  let category: TrendingCategoryId;
  try {
    const url = new URL(request.url);
    category = schema.parse({ category: url.searchParams.get("category") }).category;
  } catch (error) {
    return new Response(
      superjson.stringify({ error: error instanceof Error ? error.message : "Invalid request" }),
      { status: 400 },
    );
  }

  try {
    const result = await fetchTrending(category);
    if (!result.ok) {
      console.error(`Trending search failed (${result.reason}): ${result.message}`);
      return new Response(
        superjson.stringify({
          error:
            result.reason === "not_connected"
              ? "TinyFish isn't connected yet."
              : "Trending stories are unavailable right now.",
        }),
        { status: result.reason === "not_connected" ? 503 : 502 },
      );
    }
    const output: OutputType = { category, items: result.items, fetchedAt: new Date().toISOString() };
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // Same answer for everyone: the CDN keeps it an hour, so TinyFish is called rarely.
        "Cache-Control": "public, max-age=600, s-maxage=3600, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    console.error("Trending endpoint error", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Trending stories are unavailable right now." }), {
      status: 500,
    });
  }
}