import superjson from "superjson";
import { schema, OutputType } from "./videos_GET.schema";
import { fetchCategoryVideos } from "../helpers/fetchCategoryVideos";

export async function handle(request: Request) {
  let category: OutputType["category"];
  try {
    category = schema.parse({ category: new URL(request.url).searchParams.get("category") }).category;
  } catch {
    return new Response(superjson.stringify({ error: "Unknown section." }), { status: 400 });
  }

  try {
    const result = await fetchCategoryVideos(category);
    if (result.sources.every((s) => !s.ok)) {
      return new Response(
        superjson.stringify({ error: "None of the video channels for this section responded. Try again in a minute." }),
        { status: 502 },
      );
    }
    console.log(`Videos ${category}: ${result.shorts.length} shorts, ${result.videos.length} videos`);
    return new Response(superjson.stringify(result satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // Same answer for every visitor: the CDN keeps it 15 minutes, the browser 5.
        "Cache-Control": "public, max-age=300, s-maxage=900, stale-while-revalidate=600",
      },
    });
  } catch (error) {
    console.error("Videos failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Videos are unavailable right now." }), { status: 500 });
  }
}
