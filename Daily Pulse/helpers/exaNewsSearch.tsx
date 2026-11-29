import type { SearchResult } from "../endpoints/search_GET.schema";
import { isPaywalledHost } from "./paywallDomains";

const BLOCKED_HOSTS = /(^|\.)(facebook|instagram|tiktok|youtube|reddit|pinterest|twitter|x|msn)\.com$/i;

type ExaResult = {
  title?: string | null;
  url?: string;
  publishedDate?: string | null;
  author?: string | null;
  text?: string | null;
  image?: string | null;
};

function publisherOf(host: string): string {
  return host.replace(/^www\./, "");
}

/**
 * Server-side: one Exa news search (recent reports on a story), with each page's text for the Pulse Brief.
 * Paywalled and social sites are dropped. Throws when Exa refuses; callers check EXA_API_KEY first.
 */
export async function exaNewsSearch(options: {
  query: string;
  days: number;
  numResults?: number;
  maxChars?: number;
}): Promise<(SearchResult & { text: string | null })[]> {
  // Read loosely: the key exists only once the owner connects Exa.
  const apiKey = (process.env as Record<string, string | undefined>).EXA_API_KEY;
  if (!apiKey) throw Object.assign(new Error("EXA_API_KEY is not set"), { status: 503 });

  const response = await fetch("https://api.exa.ai/search", {
    method: "POST",
    headers: { "x-api-key": apiKey, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      query: options.query,
      type: "auto",
      category: "news",
      numResults: options.numResults ?? 10,
      startPublishedDate: new Date(Date.now() - options.days * 864e5).toISOString(),
      userLocation: "US",
      contents: { text: { maxCharacters: options.maxChars ?? 4000 } },
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) {
    const body = await response.text();
    throw Object.assign(new Error(`Exa answered ${response.status}: ${body.slice(0, 200)}`), { status: response.status });
  }
  const data = (await response.json()) as { results?: ExaResult[] };

  const out: (SearchResult & { text: string | null })[] = [];
  for (const r of data.results ?? []) {
    if (!r.url || !r.title || !/^https?:\/\//i.test(r.url)) continue;
    let host: string;
    try {
      host = new URL(r.url).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (BLOCKED_HOSTS.test(host) || isPaywalledHost(host)) continue;
    const text = r.text ? r.text.replace(/\s+\n/g, "\n").trim() : null;
    out.push({
      id: r.url,
      title: r.title.trim(),
      url: r.url,
      publisher: publisherOf(host),
      publishedAt: r.publishedDate ? new Date(r.publishedDate).toISOString() : null,
      snippet: (text ?? "").replace(/\s+/g, " ").slice(0, 240),
      imageUrl: r.image && /^https?:\/\//i.test(r.image) ? r.image : null,
      text: text && text.length >= 300 ? text : null,
    });
  }
  return out;
}