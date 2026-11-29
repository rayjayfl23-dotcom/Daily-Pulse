import type { SearchResult } from "../endpoints/search_GET.schema";
import { isPaywalledHost } from "./paywallDomains";

const BLOCKED_HOSTS = /(^|\.)(facebook|instagram|tiktok|youtube|reddit|pinterest|twitter|x|msn)\.com$/i;

type FirecrawlNews = { title?: string; snippet?: string; url?: string; date?: string; imageUrl?: string };

/** "3 hours ago", "Nov 27, 2026" or ISO → ISO string. */
function looseDate(raw: string | undefined, now: number): string | null {
  if (!raw) return null;
  const rel = raw.match(/^(\d+)\s+(min(?:ute)?|hour|day|week|month)s?\s+ago$/i);
  if (rel) {
    const n = Number(rel[1]);
    const unit = rel[2].toLowerCase();
    const ms = unit.startsWith("min") ? 60e3 : unit === "hour" ? 3600e3 : unit === "day" ? 864e5 : unit === "week" ? 6048e5 : 2592e6;
    return new Date(now - n * ms).toISOString();
  }
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/**
 * Server-side: one Firecrawl news search. Firecrawl's time filter applies to web results only, so news
 * results are filtered by their date here. Throws when Firecrawl refuses; callers check the key first.
 */
export async function firecrawlNewsSearch(options: {
  query: string;
  recencyMinutes: number;
  limit?: number;
}): Promise<SearchResult[]> {
  const apiKey = (process.env as Record<string, string | undefined>).FIRECRAWL_API_KEY;
  if (!apiKey) throw Object.assign(new Error("FIRECRAWL_API_KEY is not set"), { status: 503 });

  const response = await fetch("https://api.firecrawl.dev/v2/search", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      query: options.query,
      limit: options.limit ?? 10,
      sources: [{ type: "news" }],
      country: "US",
      timeout: 15000,
    }),
    signal: AbortSignal.timeout(17000),
  });
  if (!response.ok) {
    const body = await response.text();
    throw Object.assign(new Error(`Firecrawl search answered ${response.status}: ${body.slice(0, 200)}`), {
      status: response.status,
    });
  }
  const data = (await response.json()) as { data?: { news?: FirecrawlNews[] } };

  const now = Date.now();
  const oldest = now - options.recencyMinutes * 60e3;
  const out: SearchResult[] = [];
  for (const r of data.data?.news ?? []) {
    if (!r.url || !r.title || !/^https?:\/\//i.test(r.url)) continue;
    let host: string;
    try {
      host = new URL(r.url).hostname.toLowerCase();
    } catch {
      continue;
    }
    if (BLOCKED_HOSTS.test(host) || isPaywalledHost(host)) continue;
    const publishedAt = looseDate(r.date, now);
    if (publishedAt && Date.parse(publishedAt) < oldest) continue;
    out.push({
      id: r.url,
      title: r.title.trim(),
      url: r.url,
      publisher: host.replace(/^www\./, ""),
      publishedAt,
      snippet: (r.snippet ?? "").replace(/\s+/g, " ").trim().slice(0, 240),
      imageUrl: r.imageUrl && /^https?:\/\//i.test(r.imageUrl) ? r.imageUrl : null,
    });
  }
  return out;
}