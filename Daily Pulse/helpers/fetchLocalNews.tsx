import { newsSearch } from "./newsSearch";
import { tinyFishSearch } from "./tinyFishSearch";
import { fetchAppleReverseGeocode } from "./fetchAppleReverseGeocode";
import type { OutputType } from "../endpoints/localNews_GET.schema";

const RECENCY_MINUTES = 7 * 24 * 60;
const LIMIT = 6;

/**
 * Server-side: local headlines for a place ("Delray Beach, FL"), or for a point (named by Apple Maps), from a live web
 * search of free outlets (paywalled publishers are filtered out), through the app's chosen engine and then TinyFish
 * when that finds nothing. Stories naming the town come first.
 */
export async function fetchLocalNews(input: { place?: string; lat?: number; lon?: number }): Promise<OutputType> {
  const fetchedAt = new Date().toISOString();
  let place = input.place?.replace(/\s+/g, " ").trim() || null;
  if (!place && input.lat != null && input.lon != null) {
    try {
      place = await fetchAppleReverseGeocode(input.lat, input.lon);
    } catch (error) {
      console.error("Local news: reverse geocode failed", error instanceof Error ? error.message : error);
    }
  }
  if (!place) return { place: null, results: [], fetchedAt };

  const town = place.split(",")[0].trim().toLowerCase();
  const options = {
    query: `${place.replace(/,/g, "")} news`,
    purpose: `Local news for people who live in ${place}, shown in the "Near you" part of a news app's weather card`,
    recencyMinutes: RECENCY_MINUTES,
    limit: 10,
  };
  let found = await newsSearch(options);
  if (found.length === 0 && process.env.TINYFISH_API_KEY) {
    try {
      found = await tinyFishSearch(options);
    } catch (error) {
      console.error("Local news: TinyFish fallback failed", error instanceof Error ? error.message : error);
    }
  }
  const names = (r: { title: string; snippet: string }) => `${r.title} ${r.snippet}`.toLowerCase().includes(town);
  const seen = new Set<string>();
  const results = [...found.filter(names), ...found.filter((r) => !names(r))]
    .filter((r) => {
      const key = r.title.toLowerCase().replace(/[^a-z0-9]+/g, "");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, LIMIT)
    .map(({ id, title, url, publisher, publishedAt, snippet, imageUrl }) => ({ id, title, url, publisher, publishedAt, snippet, imageUrl }));
  return { place, results, fetchedAt };
}