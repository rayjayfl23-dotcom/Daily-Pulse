import type { FedRates, HousingStat, MarketIndex, OutputType, Treasury } from "../endpoints/markets_GET.schema";
import { fetchFredSeries, type FredObservation } from "./fetchFredSeries";
import { fetchYahooChart } from "./fetchYahooChart";
import { fetchNyFedEffr } from "./fetchNyFedEffr";
import { fetchTreasury10y } from "./fetchTreasury10y";
import { fetchFreddieMacRates } from "./fetchFreddieMacRates";
import { fetchFhfaHpi } from "./fetchFhfaHpi";
import { fetchCensusNewHomeSales } from "./fetchCensusNewHomeSales";

const INDICES = [
  { symbol: "^GSPC", name: "S&P 500" },
  { symbol: "^DJI", name: "Dow" },
  { symbol: "^IXIC", name: "Nasdaq" },
  { symbol: "^RUT", name: "Russell 2000" },
];

/**
 * FOMC meetings, from federalreserve.gov/monetarypolicy/fomccalendars.htm (checked Nov 27, 2026).
 * The rate decision is announced on the second day. Add the next year once the Fed publishes it.
 */
const FOMC_MEETINGS: { start: string; end: string }[] = [
  { start: "2026-12-08", end: "2026-12-09" },
  { start: "2027-01-26", end: "2027-01-27" },
  { start: "2027-03-16", end: "2027-03-17" },
  { start: "2027-04-27", end: "2027-04-28" },
  { start: "2027-06-08", end: "2027-06-09" },
  { start: "2027-07-27", end: "2027-07-28" },
  { start: "2027-09-14", end: "2027-09-15" },
  { start: "2027-10-26", end: "2027-10-27" },
  { start: "2027-11-16", end: "2027-11-17" },
  { start: "2028-01-25", end: "2028-01-26" },
];

const DAY = 864e5;

const isoDaysAgo = (days: number) => new Date(Date.now() - days * DAY).toISOString().slice(0, 10);

const easternToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(),
  );

const last = <T,>(s: T[]) => s[s.length - 1];

/** The observation closest to one year before `date` (within 20 days), or null. */
function yearBefore(series: FredObservation[], date: string): FredObservation | null {
  const target = new Date(`${date}T00:00:00Z`);
  target.setUTCFullYear(target.getUTCFullYear() - 1);
  let best: FredObservation | null = null;
  let bestGap = Infinity;
  for (const o of series) {
    const gap = Math.abs(new Date(`${o.date}T00:00:00Z`).getTime() - target.getTime());
    if (gap < bestGap) {
      bestGap = gap;
      best = o;
    }
  }
  return best && bestGap <= 20 * DAY ? best : null;
}

const pct = (now: number, before: number) => ((now - before) / before) * 100;

async function settle<T>(label: string, work: Promise<T>): Promise<T | null> {
  try {
    return await work;
  } catch (error) {
    console.error(`Markets: ${label} failed`, error instanceof Error ? error.message : error);
    return null;
  }
}

async function loadIndices(): Promise<{ indices: MarketIndex[]; marketOpen: boolean; asOf: string | null }> {
  const charts = await Promise.all(INDICES.map((i) => settle(i.symbol, fetchYahooChart(i.symbol))));
  const indices: MarketIndex[] = [];
  charts.forEach((c, i) => {
    if (!c) return;
    indices.push({
      symbol: INDICES[i].symbol,
      name: INDICES[i].name,
      price: c.price,
      change: c.change,
      changePercent: c.changePercent,
      spark: c.closes.slice(-23),
    });
  });
  const first = charts.find((c) => c) ?? null;
  return { indices, marketOpen: first?.marketOpen ?? false, asOf: first?.asOf ?? null };
}

/** Fed funds target range and effective rate, from the New York Fed's EFFR data (3 years, for the last change). */
async function loadFed(): Promise<FedRates | null> {
  const days = await settle("NY Fed EFFR", fetchNyFedEffr(isoDaysAgo(3 * 365)));
  if (!days) return null;

  let lastChange: FedRates["lastChange"] = null;
  for (let i = days.length - 1; i > 0; i--) {
    if (days[i].targetHigh !== days[i - 1].targetHigh) {
      lastChange = { date: days[i].date, bps: Math.round((days[i].targetHigh - days[i - 1].targetHigh) * 100) };
      break;
    }
  }

  const latest = last(days);
  const today = easternToday();
  return {
    targetLow: latest.targetLow,
    targetHigh: latest.targetHigh,
    effective: latest.rate,
    lastChange,
    nextMeeting: FOMC_MEETINGS.find((m) => m.end >= today) ?? null,
  };
}

async function loadHousing(): Promise<HousingStat[]> {
  const since = isoDaysAgo(430);
  const [mortgage, listPrice, hpi, newSales, inventory] = await Promise.all([
    settle("Freddie Mac PMMS", fetchFreddieMacRates(12)),
    settle("MEDLISPRIUS", fetchFredSeries("MEDLISPRIUS", since)),
    settle("FHFA HPI", fetchFhfaHpi()),
    settle("Census new-home sales", fetchCensusNewHomeSales()),
    settle("ACTLISCOUUS", fetchFredSeries("ACTLISCOUUS", since)),
  ]);

  const stats: HousingStat[] = [];

  const weeklyRate = (key: "rate30" | "rate15", id: "mortgage30" | "mortgage15", label: string) => {
    const weeks = (mortgage ?? []).filter((w) => w[key] != null);
    if (weeks.length === 0) return;
    const latest = last(weeks);
    const prev = weeks.length >= 2 ? weeks[weeks.length - 2] : null;
    const value = latest[key] as number;
    stats.push({
      id,
      label,
      value,
      format: "rate",
      date: latest.date,
      frequency: "week",
      change: prev ? { amount: value - (prev[key] as number), format: "pts", period: "week" } : null,
      source: "Freddie Mac",
    });
  };
  weeklyRate("rate30", "mortgage30", "30-yr mortgage");
  weeklyRate("rate15", "mortgage15", "15-yr mortgage");

  if (listPrice) {
    const latest = last(listPrice);
    const ago = yearBefore(listPrice, latest.date);
    stats.push({
      id: "listPrice",
      label: "Median list price",
      value: latest.value,
      format: "usd",
      date: latest.date,
      frequency: "month",
      change: ago ? { amount: pct(latest.value, ago.value), format: "pct", period: "year" } : null,
      source: "Realtor.com",
    });
  }

  if (hpi) {
    // Year-over-year change on the unadjusted index; month-over-month on the seasonally adjusted one.
    const latest = last(hpi);
    const yearAgoDate = `${Number(latest.date.slice(0, 4)) - 1}${latest.date.slice(4)}`;
    const ago = hpi.find((m) => m.date === yearAgoDate);
    const prev = hpi.length >= 2 ? hpi[hpi.length - 2] : null;
    if (ago) {
      stats.push({
        id: "homePrices",
        label: "Home prices, 1 yr",
        value: pct(latest.nsa, ago.nsa),
        format: "changePct",
        date: latest.date,
        frequency: "month",
        change: prev && latest.sa != null && prev.sa != null ? { amount: pct(latest.sa, prev.sa), format: "pct", period: "month" } : null,
        source: "FHFA",
      });
    }
  }

  if (newSales) {
    stats.push({
      id: "newSales",
      label: "New-home sales",
      value: newSales.value,
      format: "units",
      date: newSales.date,
      frequency: "month",
      change: newSales.changePct != null ? { amount: newSales.changePct, format: "pct", period: "month" } : null,
      source: "Census, annual pace",
    });
  }

  if (inventory) {
    const latest = last(inventory);
    const ago = yearBefore(inventory, latest.date);
    stats.push({
      id: "inventory",
      label: "Homes for sale",
      value: latest.value,
      format: "units",
      date: latest.date,
      frequency: "month",
      change: ago ? { amount: pct(latest.value, ago.value), format: "pct", period: "year" } : null,
      source: "Realtor.com",
    });
  }

  return stats;
}

/**
 * Server-side: the Markets dashboard. Index quotes from Yahoo Finance; Fed funds from the New York Fed; the 10-year
 * yield from the U.S. Treasury; mortgage rates from Freddie Mac; home prices from FHFA; new-home sales from the
 * Census Bureau; listings from Realtor.com via FRED.
 */
export async function fetchMarketData(): Promise<OutputType> {
  const [quotes, fed, housing, treasury10y] = await Promise.all([
    loadIndices(),
    loadFed(),
    loadHousing(),
    settle<Treasury>("Treasury 10-year", fetchTreasury10y()),
  ]);
  return {
    indices: quotes.indices,
    marketOpen: quotes.marketOpen,
    quotesAsOf: quotes.asOf,
    treasury10y,
    fed,
    housing,
    fetchedAt: new Date().toISOString(),
  };
}
