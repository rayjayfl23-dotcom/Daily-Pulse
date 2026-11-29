import superjson from "superjson";
import { schema, OutputType } from "./topic_GET.schema";
import { newsSearch } from "../helpers/newsSearch";
import { summarizeTopic } from "../helpers/summarizeTopic";

export async function handle(request: Request) {
  let topic: string;
  try {
    topic = schema.parse({ q: new URL(request.url).searchParams.get("q") ?? "" }).q.replace(/\s+/g, " ");
  } catch {
    return new Response(superjson.stringify({ error: "Enter a topic of at least 2 characters." }), { status: 400 });
  }

  if (!process.env.TINYFISH_API_KEY) {
    return new Response(superjson.stringify({ error: "Topic tracking isn't connected yet." }), { status: 503 });
  }

  let results;
  try {
    results = (await newsSearch({
      query: topic,
      purpose: `Find this week's news about "${topic}" for a reader who follows it in a news app`,
      recencyMinutes: 7 * 24 * 60,
    })).map(({ text: _text, ...r }) => r);
  } catch (error) {
    const status = (error as { status?: number })?.status;
    console.error("Topic search failed", error instanceof Error ? error.message : error);
    return new Response(
      superjson.stringify({
        error: status === 429 ? "Too many lookups right now. Try again in a minute." : "Couldn’t load this topic right now.",
      }),
      { status: status === 429 ? 429 : 502 },
    );
  }

  // The stories still show if the AI summary fails (out of credits, model hiccup).
  let summary: string | null = null;
  if (results.length >= 2) {
    try {
      const r = await summarizeTopic(topic, results);
      summary = r.summary;
      console.log(`Topic "${topic}": ${results.length} results, summary ${r.creditsUsed} Floot credits`);
    } catch (error) {
      console.error("Topic summary failed", error instanceof Error ? error.message : error);
    }
  }

  const output: OutputType = { topic, summary, results, fetchedAt: new Date().toISOString() };
  return new Response(superjson.stringify(output), {
    headers: {
      "Content-Type": "application/json",
      // Same topic, same answer for every follower: CDN 30 minutes, browser 10.
      "Cache-Control": summary
        ? "public, max-age=600, s-maxage=1800, stale-while-revalidate=900"
        : "public, max-age=120, s-maxage=300",
    },
  });
}