import type { CategoryId, OutputType, Story } from "../endpoints/news_GET.schema";
import { newsCategories } from "./newsCategories";
import { parseRssFeed } from "./parseRssFeed";
import { isPaywalledUrl } from "./paywallDomains";

const PER_FEED_LIMIT = 15;
const CATEGORY_LIMIT = 40;

const normalizeTitle = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, "");

/** Server-side: fetches every feed in a section, merges, de-duplicates and sorts newest first. */
export async function fetchCategoryNews(categoryId: CategoryId): Promise<OutputType> {
  const category = newsCategories.find((c) => c.id === categoryId);
  if (!category) throw new Error(`Unknown category: ${categoryId}`);

  const results = await Promise.all(
    category.feeds.map(async (feed) => {
      try {
        const response = await fetch(feed.url, {
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; DailyPulse/1.0; +news aggregator prototype)",
            Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8",
          },
          signal: AbortSignal.timeout(8000),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const xml = await response.text();
        const stories = parseRssFeed(xml, feed.name).slice(0, PER_FEED_LIMIT);
        return { name: feed.name, ok: stories.length > 0, stories };
      } catch (error) {
        console.error(`Feed failed: ${feed.name} (${feed.url})`, error instanceof Error ? error.message : error);
        return { name: feed.name, ok: false, stories: [] as Story[] };
      }
    }),
  );

  const seenLinks = new Set<string>();
  const seenTitles = new Set<string>();
  const merged: Story[] = [];
  for (const story of results.flatMap((r) => r.stories)) {
    if (isPaywalledUrl(story.link)) continue;
    const titleKey = normalizeTitle(story.title);
    if (seenLinks.has(story.link) || seenTitles.has(titleKey)) continue;
    seenLinks.add(story.link);
    seenTitles.add(titleKey);
    merged.push(story);
  }

  const now = Date.now() + 5 * 60 * 1000;
  merged.sort((a, b) => {
    const ta = a.publishedAt ? Math.min(new Date(a.publishedAt).getTime(), now) : 0;
    const tb = b.publishedAt ? Math.min(new Date(b.publishedAt).getTime(), now) : 0;
    return tb - ta;
  });

  return {
    category: categoryId,
    stories: merged.slice(0, CATEGORY_LIMIT),
    sources: results.map((r) => ({ name: r.name, ok: r.ok })),
    fetchedAt: new Date().toISOString(),
  };
}