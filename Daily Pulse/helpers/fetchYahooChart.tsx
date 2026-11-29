const UA = "Mozilla/5.0 (compatible; DailyPulse/1.0; +news app)";

export type YahooChart = {
  symbol: string;
  price: number;
  change: number;
  changePercent: number;
  /** Daily closes for about a month, oldest first; the last one is set to the latest price. */
  closes: number[];
  asOf: string | null;
  /** True during the regular US session (early closes included). */
  marketOpen: boolean;
};

/** Server-side: latest price, day change and a month of daily closes for one Yahoo Finance symbol (^GSPC, ^TNX, AAPL). */
export async function fetchYahooChart(symbol: string): Promise<YahooChart> {
  const response = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=1mo&interval=1d`,
    { headers: { "User-Agent": UA, Accept: "application/json" }, signal: AbortSignal.timeout(8000) },
  );
  if (!response.ok) throw new Error(`Yahoo chart ${symbol} answered ${response.status}`);
  const json = (await response.json()) as any;
  const result = json?.chart?.result?.[0];
  const meta = result?.meta ?? {};
  const price = Number(meta.regularMarketPrice);
  if (!Number.isFinite(price)) throw new Error(`Yahoo chart ${symbol}: no price`);

  const closes = ((result?.indicators?.quote?.[0]?.close ?? []) as unknown[]).filter(
    (c): c is number => typeof c === "number" && Number.isFinite(c),
  );
  if (closes.length > 0) closes[closes.length - 1] = price;

  let changePercent = Number(meta.regularMarketChangePercent);
  if (!Number.isFinite(changePercent)) {
    const prev = closes.length >= 2 ? closes[closes.length - 2] : NaN;
    changePercent = Number.isFinite(prev) && prev !== 0 ? ((price - prev) / prev) * 100 : 0;
  }
  const previousClose = price / (1 + changePercent / 100);

  const regular = meta.currentTradingPeriod?.regular;
  const nowSec = Date.now() / 1000;
  const marketOpen = Boolean(regular && nowSec >= Number(regular.start) && nowSec < Number(regular.end));

  return {
    symbol,
    price,
    change: price - previousClose,
    changePercent,
    closes,
    asOf: meta.regularMarketTime ? new Date(Number(meta.regularMarketTime) * 1000).toISOString() : null,
    marketOpen,
  };
}