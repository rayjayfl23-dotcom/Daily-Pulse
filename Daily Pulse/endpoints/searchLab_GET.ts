import superjson from "superjson";
import { schema, OutputType, EngineRun, searchEngines, SearchEngine } from "./searchLab_GET.schema";
import { newsSearch } from "../helpers/newsSearch";
import { activeSearchEngine } from "../helpers/activeSearchEngine";

const RANGE_MINUTES = { day: 24 * 60, week: 7 * 24 * 60, month: 30 * 24 * 60 } as const;
const KEY_OF: Record<SearchEngine, string> = { tinyfish: "TINYFISH_API_KEY", exa: "EXA_API_KEY", firecrawl: "FIRECRAWL_API_KEY" };

/** Owner tool, preview only: the same news search through TinyFish, Exa and Firecrawl side by side. */
export async function handle(request: Request) {
  const url = new URL(request.url);
  // Each run costs search credits, so the published app never answers this.
  if (!url.hostname.endsWith(".sandbox.floot.app")) {
    return new Response(superjson.stringify({ error: "Not found." }), { status: 404 });
  }
  let input: { q: string; range: "day" | "week" | "month" };
  try {
    input = schema.parse({ q: url.searchParams.get("q") ?? "", range: url.searchParams.get("range") ?? undefined });
  } catch {
    return new Response(superjson.stringify({ error: "Type at least 2 characters." }), { status: 400 });
  }
  const env = process.env as Record<string, string | undefined>;
  const purpose = `Find recent news articles about "${input.q}" for a reader of a news aggregator app`;

  const runs: EngineRun[] = await Promise.all(
    searchEngines.map(async (engine): Promise<EngineRun> => {
      if (!env[KEY_OF[engine]]) return { engine, connected: false, ms: 0, error: "Not connected", withText: 0, results: [] };
      const t0 = Date.now();
      try {
        const results = await newsSearch({ query: input.q, purpose, recencyMinutes: RANGE_MINUTES[input.range], engine, limit: 10 });
        return {
          engine,
          connected: true,
          ms: Date.now() - t0,
          error: null,
          withText: results.filter((r) => !!r.text).length,
          results: results.slice(0, 10).map(({ text: _text, ...r }) => r),
        };
      } catch (error) {
        return { engine, connected: true, ms: Date.now() - t0, error: error instanceof Error ? error.message.slice(0, 160) : "Failed", withText: 0, results: [] };
      }
    }),
  );

  const output: OutputType = { query: input.q, active: await activeSearchEngine(true), runs };
  return new Response(superjson.stringify(output), {
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}