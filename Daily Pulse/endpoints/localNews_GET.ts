import superjson from "superjson";
import { schema, OutputType } from "./localNews_GET.schema";
import { fetchLocalNews } from "../helpers/fetchLocalNews";

/** Local headlines for the weather card's place. Same place, same answer: the CDN keeps it 30 minutes. */
export async function handle(request: Request) {
  const params = new URL(request.url).searchParams;
  const parsed = schema.safeParse({
    place: params.get("place") ?? undefined,
    lat: params.get("lat") ?? undefined,
    lon: params.get("lon") ?? undefined,
  });
  if (!parsed.success) {
    return new Response(superjson.stringify({ error: "Pick a city for local news." }), { status: 400 });
  }
  try {
    const output: OutputType = await fetchLocalNews(parsed.data);
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // An empty answer (search hiccup) is retried soon instead of sticking for half an hour.
        "Cache-Control": output.results.length
          ? "public, max-age=600, s-maxage=1800, stale-while-revalidate=900"
          : "public, max-age=60, s-maxage=60",
      },
    });
  } catch (error) {
    console.error("Local news failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Local news is unavailable right now." }), { status: 502 });
  }
}