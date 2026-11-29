import type { TrendingCategoryId, TrendingItem } from "../endpoints/trending_GET.schema";
import { newsSearch } from "./newsSearch";

const ITEM_LIMIT = 6;
const RECENCY_MINUTES = 7 * 24 * 60;

const QUERIES: Record<TrendingCategoryId, { queries: string[]; purpose: string }> = {
  travel: {
    queries: ["trending travel destinations", "travel trends"],
    purpose: "Show what is trending in travel right now in the Travel section of a news app",
  },
  food: {
    queries: ["food trends", "restaurant trends"],
    purpose: "Show what is trending in food and dining right now in the Food section of a news app",
  },
};

type FetchTrendingResult =
  | { ok: true; items: TrendingItem[] }
  | { ok: false; reason: "not_connected" | "failed"; message: string };

/** Server-side: what's trending in a section right now, via TinyFish Search (news, last 7 days). */
export async function fetchTrending(category: TrendingCategoryId): Promise<FetchTrendingResult> {
  if (!process.env.TINYFISH_API_KEY) {
    return { ok: false, reason: "not_connected", message: "TINYFISH_API_KEY is not set" };
  }

  const config = QUERIES[category];
  const settled = await Promise.allSettled(
    config.queries.map((query) =>
      newsSearch({ query, purpose: config.purpose, recencyMinutes: RECENCY_MINUTES }),
    ),
  );
  const lists = settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  if (lists.length === 0) {
    const reason = settled[0]?.status === "rejected" ? settled[0].reason : null;
    return {
      ok: false,
      reason: "failed",
      message: reason instanceof Error ? reason.message : "TinyFish search failed",
    };
  }

  // Interleave the queries' results by rank so both angles show up near the top.
  const seenUrls = new Set<string>();
  const seenTitles = new Set<string>();
  const items: TrendingItem[] = [];
  const longest = Math.max(...lists.map((l) => l.length));
  for (let i = 0; i < longest && items.length < ITEM_LIMIT; i++) {
    for (const list of lists) {
      const r = list[i];
      if (!r) continue;
      const titleKey = r.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (seenUrls.has(r.url) || seenTitles.has(titleKey)) continue;
      seenUrls.add(r.url);
      seenTitles.add(titleKey);
      items.push({ id: r.id, title: r.title, url: r.url, publisher: r.publisher, publishedAt: r.publishedAt });
      if (items.length >= ITEM_LIMIT) break;
    }
  }
  return { ok: true, items };
}