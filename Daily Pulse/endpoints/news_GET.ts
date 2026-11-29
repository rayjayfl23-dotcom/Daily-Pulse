import superjson from "superjson";
import { schema, OutputType } from "./news_GET.schema";
import { fetchCategoryNews } from "../helpers/fetchCategoryNews";

export async function handle(request: Request) {
  try {
    const url = new URL(request.url);
    const input = schema.parse({ category: url.searchParams.get("category") });
    const result = await fetchCategoryNews(input.category);

    if (result.sources.every((s) => !s.ok)) {
      return new Response(
        superjson.stringify({ error: "None of the news sources for this section responded. Try again in a minute." }),
        { status: 502 },
      );
    }

    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // Same answer for every visitor: CDN keeps it 10 minutes, browser 2.
        "Cache-Control": "public, max-age=120, s-maxage=600, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    return new Response(
      superjson.stringify({ error: error instanceof Error ? error.message : "Unknown error" }),
      { status: 400 },
    );
  }
}