import superjson from "superjson";
import { schema, OutputType, SearchRange, SearchResult } from "./search_GET.schema";
import { newsSearch } from "../helpers/newsSearch";

const RANGE_MINUTES: Record<SearchRange, number> = {
  day: 24 * 60,
  week: 7 * 24 * 60,
  month: 30 * 24 * 60,
};

export async function handle(request: Request) {
  let input: { q: string; range: SearchRange };
  try {
    const url = new URL(request.url);
    input = schema.parse({
      q: url.searchParams.get("q") ?? "",
      range: url.searchParams.get("range") ?? undefined,
    });
  } catch (error) {
    const message =
      error && typeof error === "object" && "issues" in error && Array.isArray(error.issues) && error.issues[0]?.message
        ? String(error.issues[0].message)
        : "Invalid search";
    return new Response(superjson.stringify({ error: message }), { status: 400 });
  }

  if (!process.env.TINYFISH_API_KEY) {
    return new Response(superjson.stringify({ error: "Search isn't connected yet." }), { status: 503 });
  }

  const purpose = `Find recent news articles about "${input.q}" for a reader of a news aggregator app`;
  const recencyMinutes = RANGE_MINUTES[input.range];

  // Two pages in parallel gives up to 20 results per search.
  const settled = await Promise.allSettled([
    newsSearch({ query: input.q, purpose, recencyMinutes, page: 0, limit: 20 }),
    newsSearch({ query: input.q, purpose, recencyMinutes, page: 1, limit: 20 }),
  ]);

  const first = settled[0];
  if (first.status === "rejected") {
    const status = (first.reason as { status?: number })?.status;
    console.error("Search failed", first.reason instanceof Error ? first.reason.message : first.reason);
    const busy = status === 429;
    return new Response(
      superjson.stringify({
        error: busy ? "Search is busy right now. Try again in a minute." : "Search is unavailable right now.",
      }),
      { status: busy ? 429 : 502 },
    );
  }

  const seen = new Set<string>();
  const results: SearchResult[] = [];
  for (const s of settled) {
    if (s.status !== "fulfilled") continue;
    for (const r of s.value) {
      const titleKey = r.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (seen.has(r.url) || seen.has(titleKey)) continue;
      seen.add(r.url);
      seen.add(titleKey);
      results.push({ id: r.id, title: r.title, url: r.url, publisher: r.publisher, publishedAt: r.publishedAt, snippet: r.snippet, imageUrl: r.imageUrl });
    }
  }

  const output: OutputType = {
    query: input.q,
    range: input.range,
    results,
    fetchedAt: new Date().toISOString(),
  };
  return new Response(superjson.stringify(output), {
    headers: {
      "Content-Type": "application/json",
      // Same answer for everyone who searches the same words: CDN 15 minutes, browser 5.
      "Cache-Control": "public, max-age=300, s-maxage=900",
    },
  });
}