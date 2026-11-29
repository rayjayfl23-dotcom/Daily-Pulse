import type { SearchResult } from "../endpoints/search_GET.schema";
import type { SearchEngine } from "../endpoints/searchLab_GET.schema";
import { tinyFishSearch } from "./tinyFishSearch";
import { exaNewsSearch } from "./exaNewsSearch";
import { firecrawlNewsSearch } from "./firecrawlNewsSearch";
import { activeSearchEngine } from "./activeSearchEngine";

const KEY_OF: Record<SearchEngine, string> = {
  tinyfish: "TINYFISH_API_KEY",
  exa: "EXA_API_KEY",
  firecrawl: "FIRECRAWL_API_KEY",
};

async function run(engine: SearchEngine, o: NewsSearchOptions): Promise<(SearchResult & { text?: string | null })[]> {
  if (engine === "tinyfish") return tinyFishSearch(o);
  // Exa and Firecrawl return up to 20 in one call, so a second "page" adds nothing.
  if ((o.page ?? 0) > 0) return [];
  if (engine === "exa") return exaNewsSearch({ query: o.query, days: o.recencyMinutes / 1440, numResults: o.limit ?? 10 });
  return firecrawlNewsSearch({ query: o.query, recencyMinutes: o.recencyMinutes, limit: o.limit ?? 10 });
}

type NewsSearchOptions = {
  query: string;
  purpose: string;
  recencyMinutes: number;
  page?: number;
  /** Results wanted from Exa or Firecrawl (TinyFish returns its own page size). */
  limit?: number;
  /** Force one engine with no fallback (the Search lab). Otherwise the app-wide setting, falling back to TinyFish. */
  engine?: SearchEngine;
};

/**
 * Server-side: one news search through the app's chosen engine (TinyFish, Exa or Firecrawl).
 * Exa results carry the page text. If the chosen engine has no key or fails, TinyFish answers instead.
 */
export async function newsSearch(options: NewsSearchOptions): Promise<(SearchResult & { text?: string | null })[]> {
  if (options.engine) return run(options.engine, options);
  const engine = await activeSearchEngine();
  const env = process.env as Record<string, string | undefined>;
  if (engine !== "tinyfish" && env[KEY_OF[engine]]) {
    try {
      return await run(engine, options);
    } catch (error) {
      console.error(`${engine} search failed, falling back to TinyFish:`, error instanceof Error ? error.message : error);
    }
  }
  return tinyFishSearch(options);
}