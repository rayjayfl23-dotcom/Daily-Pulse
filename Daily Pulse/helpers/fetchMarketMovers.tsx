import type { MarketFactor, Mover, MoverSource, OutputType } from "../endpoints/marketMovers_GET.schema";
import type { SearchResult } from "../endpoints/search_GET.schema";
import { fetchCategoryNews } from "./fetchCategoryNews";
import { fetchYahooChart } from "./fetchYahooChart";
import { flootAiJson } from "./flootAiJson";
import { newsSearch } from "./newsSearch";

const UA = "Mozilla/5.0 (compatible; DailyPulse/1.0; +news app)";
const PER_SIDE = 3;
/** Prefer well-known companies: $10B+ market value, falling back to the screener's own $2B floor. */
const BIG_CAP = 10e9;

type ScreenerQuote = {
  symbol?: string;
  shortName?: string;
  longName?: string;
  quoteType?: string;
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  marketCap?: number;
};

type Evidence = { title: string; publisher: string; url: string; snippet: string; about: string };

async function screener(id: "day_gainers" | "day_losers"): Promise<ScreenerQuote[]> {
  const response = await fetch(
    `https://query1.finance.yahoo.com/v1/finance/screener/predefined/saved?scrIds=${id}&count=25`,
    { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw new Error(`Yahoo screener ${id} answered ${response.status}`);
  const json = (await response.json()) as any;
  return (json?.finance?.result?.[0]?.quotes ?? []) as ScreenerQuote[];
}

/** "Vertex Pharmaceuticals Incorporated" -> "Vertex Pharmaceuticals" (legal suffixes only; "Holding" and "Group" stay). */
function companyName(q: ScreenerQuote): string {
  let name = (q.longName || q.shortName || q.symbol || "").trim();
  const suffix =
    /[,\s]+(incorporated|inc\.?|corporation|corp\.?|company|co\.?|limited|ltd\.?|plc|n\.?v\.?|s\.?a\.?|s\.p\.a\.?|ag|se|pbc|\(the\))$/i;
  for (let i = 0; i < 3 && suffix.test(name); i++) name = name.replace(suffix, "").trim();
  return name || q.symbol || "";
}

function pick(quotes: ScreenerQuote[], side: "up" | "down"): Mover[] {
  const valid = quotes.filter(
    (q) =>
      q.symbol &&
      q.quoteType === "EQUITY" &&
      Number.isFinite(q.regularMarketPrice) &&
      Number.isFinite(q.regularMarketChangePercent) &&
      (side === "up" ? q.regularMarketChangePercent! > 0 : q.regularMarketChangePercent! < 0),
  );
  const big = valid.filter((q) => (q.marketCap ?? 0) >= BIG_CAP);
  const chosen = [...big, ...valid.filter((q) => !big.includes(q))].slice(0, PER_SIDE);
  chosen.sort((a, b) =>
    side === "up"
      ? b.regularMarketChangePercent! - a.regularMarketChangePercent!
      : a.regularMarketChangePercent! - b.regularMarketChangePercent!,
  );
  return chosen.map((q) => ({
    symbol: q.symbol!,
    name: companyName(q),
    price: q.regularMarketPrice!,
    changePercent: q.regularMarketChangePercent!,
    marketCap: q.marketCap ?? null,
    reason: null,
    source: null,
  }));
}

const fmtPct = (v: number) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`;

const SCHEMA = {
  type: "object",
  properties: {
    factors: {
      type: "array",
      items: {
        type: "object",
        properties: {
          text: { type: "string" },
          direction: { type: "string", enum: ["up", "down", "mixed"] },
          index: { type: "integer" },
        },
        required: ["text", "direction", "index"],
        additionalProperties: false,
      },
    },
    movers: {
      type: "array",
      items: {
        type: "object",
        properties: {
          symbol: { type: "string" },
          reason: { type: "string" },
          index: { type: "integer" },
        },
        required: ["symbol", "reason", "index"],
        additionalProperties: false,
      },
    },
  },
  required: ["factors", "movers"],
  additionalProperties: false,
};

const INSTRUCTIONS = `You explain stock moves in the Markets section of an AI news app. You get today's biggest US stock movers with their % change, today's index moves, and numbered news evidence.

For EACH mover write "reason": ONE plain sentence of at most 22 words on what drove that stock's move, using only facts stated in the evidence, in your own words (quote at most 5 words). "index" is the number of the evidence item it comes from. Only use evidence that is clearly about that company. If no evidence explains the move, set reason to "" and index to -1. Never guess or invent a cause.

Also write "factors": 2 or 3 sentences (at most 22 words each) on what moved the overall US stock market today, such as earnings, economic data, interest rates, the Fed, or a sector swing, each based on one evidence item ("index"). "direction" is how the market reacted: "up", "down" or "mixed". Leave out anything the evidence does not support.

Be neutral and factual: no investment advice, no recommendations, no price targets or predictions, no hype or loaded language.`;

/**
 * Server-side: today's biggest gainers and losers (Yahoo Finance screener) with an AI line on why each
 * moved, plus 2-3 market-wide factors. Evidence comes from TinyFish news search per stock and the
 * Markets section's free RSS feeds; gpt-6-luna only explains what that coverage says.
 */
export async function fetchMarketMovers(): Promise<{ output: OutputType; aiOk: boolean; creditsUsed: number }> {
  const [gainerQuotes, loserQuotes, spx, nasdaq, dow] = await Promise.all([
    screener("day_gainers"),
    screener("day_losers"),
    fetchYahooChart("^GSPC").catch(() => null),
    fetchYahooChart("^IXIC").catch(() => null),
    fetchYahooChart("^DJI").catch(() => null),
  ]);
  const gainers = pick(gainerQuotes, "up");
  const losers = pick(loserQuotes, "down");
  const movers = [...gainers, ...losers];
  if (movers.length === 0) throw new Error("The stock screener returned no movers");

  // Evidence: per-stock news search (when TinyFish is connected) plus the Markets feeds.
  const [searches, feed] = await Promise.all([
    process.env.TINYFISH_API_KEY
      ? Promise.allSettled(
          movers.map((m) =>
            newsSearch({
              query: `${m.name} stock`,
              purpose: `Find today's news explaining why ${m.name} (${m.symbol}) shares ${m.changePercent > 0 ? "rose" : "fell"} ${fmtPct(m.changePercent)}`,
              recencyMinutes: 2 * 24 * 60,
            }),
          ),
        )
      : Promise.resolve([] as PromiseSettledResult<SearchResult[]>[]),
    fetchCategoryNews("markets")
      .then((r) => r.stories.slice(0, 30))
      .catch(() => []),
  ]);

  const evidence: Evidence[] = [];
  const seen = new Set<string>();
  const add = (e: Evidence) => {
    if (seen.has(e.url)) return;
    seen.add(e.url);
    evidence.push(e);
  };
  searches.forEach((s, i) => {
    if (s.status !== "fulfilled") {
      console.error(`Movers: search for ${movers[i].symbol} failed`, s.reason instanceof Error ? s.reason.message : s.reason);
      return;
    }
    for (const r of s.value.slice(0, 4)) {
      add({ title: r.title, publisher: r.publisher, url: r.url, snippet: r.snippet, about: movers[i].symbol });
    }
  });
  for (const story of feed) {
    add({ title: story.title, publisher: story.source, url: story.link, snippet: story.snippet, about: "market news" });
  }

  const quotesAsOf = spx?.asOf ?? null;
  const output: OutputType = {
    gainers,
    losers,
    factors: [],
    marketOpen: spx?.marketOpen ?? false,
    quotesAsOf,
    generatedAt: new Date().toISOString(),
  };
  if (evidence.length === 0) return { output, aiOk: false, creditsUsed: 0 };

  const sessionDay = new Date(quotesAsOf ?? Date.now()).toLocaleDateString("en-US", {
    timeZone: "America/New_York",
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const indexLine = [
    spx && `S&P 500 ${fmtPct(spx.changePercent)}`,
    nasdaq && `Nasdaq ${fmtPct(nasdaq.changePercent)}`,
    dow && `Dow ${fmtPct(dow.changePercent)}`,
  ]
    .filter(Boolean)
    .join(", ");

  const input = [
    `Trading session: ${sessionDay}. Index moves: ${indexLine || "unknown"}.`,
    "",
    "Movers:",
    ...movers.map((m) => `${m.symbol} | ${m.name} | ${fmtPct(m.changePercent)}`),
    "",
    "Evidence:",
    ...evidence.map(
      (e, i) => `[${i}] (${e.about}) ${e.publisher} | ${e.title}${e.snippet ? ` — ${e.snippet.slice(0, 220)}` : ""}`,
    ),
  ].join("\n");

  try {
    const { data, creditsUsed } = await flootAiJson<{
      factors?: { text?: unknown; direction?: unknown; index?: unknown }[];
      movers?: { symbol?: unknown; reason?: unknown; index?: unknown }[];
    }>({ name: "market_movers", instructions: INSTRUCTIONS, input, schema: SCHEMA, maxOutputTokens: 2500 });

    const sourceAt = (raw: unknown): MoverSource | null => {
      const i = Number(raw);
      if (!Number.isInteger(i) || i < 0 || i >= evidence.length) return null;
      const e = evidence[i];
      return { title: e.title, publisher: e.publisher, url: e.url };
    };

    for (const m of movers) {
      const answer = (data.movers ?? []).find((a) => String(a.symbol).toUpperCase() === m.symbol.toUpperCase());
      const reason = typeof answer?.reason === "string" ? answer.reason.trim() : "";
      const source = sourceAt(answer?.index);
      if (reason && source) {
        m.reason = reason;
        m.source = source;
      }
    }

    const factors: MarketFactor[] = [];
    for (const f of data.factors ?? []) {
      const text = typeof f.text === "string" ? f.text.trim() : "";
      const direction = f.direction === "up" || f.direction === "down" || f.direction === "mixed" ? f.direction : "mixed";
      const source = sourceAt(f.index);
      if (!text || !source) continue;
      factors.push({ text, direction, source });
      if (factors.length === 3) break;
    }
    output.factors = factors;
    return { output, aiOk: true, creditsUsed };
  } catch (error) {
    console.error("Movers: AI explanation failed", error instanceof Error ? error.message : error);
    return { output, aiOk: false, creditsUsed: 0 };
  }
}
