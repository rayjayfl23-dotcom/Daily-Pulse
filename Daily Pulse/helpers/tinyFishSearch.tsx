import type { SearchResult } from "../endpoints/search_GET.schema";
import { isPaywalledHost } from "./paywallDomains";

const TINYFISH_SEARCH_URL = "https://api.search.tinyfish.ai";

const BLOCKED_HOSTS = /(^|\.)(facebook|instagram|tiktok|youtube|reddit|pinterest|twitter|x)\.com$/i;

type TinyFishRawResult = {
  title?: string;
  url?: string;
  site_name?: string;
  publisher?: string;
  date?: string;
  snippet?: string;
  thumbnail_url?: string;
};

type TinyFishSearchOptions = {
  query: string;
  purpose: string;
  recencyMinutes: number;
  page?: number;
};

/** Turns "16 hours ago", RFC 1123 or ISO dates into an ISO string. */
function parseLooseDate(raw: string | undefined, now: number): string | null {
  if (!raw) return null;
  const rel = raw.match(/^(\d+)\s+(minute|hour|day|week)s?\s+ago$/i);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2].toLowerCase();
    const ms = unit === "minute" ? 60e3 : unit === "hour" ? 3600e3 : unit === "day" ? 86400e3 : 604800e3;
    return new Date(now - n * ms).toISOString();
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

const decodeEntities = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : match;
    }
    return ENTITIES[code.toLowerCase()] ?? match;
  });

const cleanSnippet = (s: string | undefined) =>
  decodeEntities(s ?? "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // markdown links → text
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 240);

/**
 * Server-side: one TinyFish news search. Throws an Error carrying `status` when TinyFish refuses
 * (401 bad key, 429 per-minute limit). Callers check TINYFISH_API_KEY is set before calling.
 */
export async function tinyFishSearch(options: TinyFishSearchOptions): Promise<SearchResult[]> {
  const apiKey = process.env.TINYFISH_API_KEY;
  if (!apiKey) throw Object.assign(new Error("TINYFISH_API_KEY is not set"), { status: 503 });

  const params = new URLSearchParams({
    query: options.query,
    purpose: options.purpose,
    domain_type: "news",
    recency_minutes: String(options.recencyMinutes),
    location: "US",
    language: "en",
    include_thumbnail: "true",
    page: String(options.page ?? 0),
  });
  const response = await fetch(`${TINYFISH_SEARCH_URL}?${params.toString()}`, {
    headers: { "X-API-Key": apiKey, Accept: "application/json" },
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    const body = await response.text();
    throw Object.assign(new Error(`TinyFish search answered ${response.status}: ${body.slice(0, 200)}`), {
      status: response.status,
    });
  }
  const data = (await response.json()) as { results?: TinyFishRawResult[] };

  const now = Date.now();
  const results: SearchResult[] = [];
  for (const r of data.results ?? []) {
    if (!r.title || !r.url || !/^https?:\/\//i.test(r.url)) continue;
    let host: string;
    try {
      host = new URL(r.url).hostname;
    } catch {
      continue;
    }
    if (BLOCKED_HOSTS.test(host) || isPaywalledHost(host)) continue;
    const thumb = r.thumbnail_url && /^https?:\/\//i.test(r.thumbnail_url) ? r.thumbnail_url : null;
    results.push({
      id: r.url,
      title: decodeEntities(r.title).trim(),
      url: r.url,
      publisher: (r.publisher || r.site_name || host).replace(/^www\./, ""),
      publishedAt: parseLooseDate(r.date, now),
      snippet: cleanSnippet(r.snippet),
      imageUrl: thumb,
    });
  }
  return results;
}