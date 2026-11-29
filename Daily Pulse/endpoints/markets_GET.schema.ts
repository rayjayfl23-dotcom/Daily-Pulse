import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({});

export type InputType = z.infer<typeof schema>;

export type MarketIndex = {
  symbol: string;
  name: string;
  price: number;
  /** Points versus the previous close. */
  change: number;
  changePercent: number;
  /** About a month of daily closes, oldest first; the last one is the latest price. */
  spark: number[];
};

export type Treasury = {
  /** Yield in percent, e.g. 4.93 */
  value: number;
  /** Change versus the previous close, in basis points. */
  changeBps: number | null;
  asOf: string | null;
};

export type FedRates = {
  targetLow: number;
  targetHigh: number;
  effective: number | null;
  /** The most recent change of the target range: its first day and size in basis points (negative = cut). */
  lastChange: { date: string; bps: number } | null;
  /** Next FOMC meeting (YYYY-MM-DD); the rate decision comes on `end`. */
  nextMeeting: { start: string; end: string } | null;
};

export type HousingStat = {
  /** "existingSales" is no longer sent (NAR data was swapped for Census new-home sales, "newSales"). */
  id: "mortgage30" | "mortgage15" | "listPrice" | "homePrices" | "existingSales" | "newSales" | "inventory";
  label: string;
  value: number;
  format: "rate" | "usd" | "changePct" | "units";
  /** Observation date (YYYY-MM-DD). */
  date: string;
  frequency: "week" | "month";
  change: { amount: number; format: "pts" | "pct"; period: "week" | "month" | "year" } | null;
  source: string;
};

export type OutputType = {
  indices: MarketIndex[];
  marketOpen: boolean;
  quotesAsOf: string | null;
  treasury10y: Treasury | null;
  fed: FedRates | null;
  housing: HousingStat[];
  fetchedAt: string;
};

export const getMarkets = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/markets`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string }>(await result.text());
    throw new Error(errorObject.error);
  }
  return superjson.parse<OutputType>(await result.text());
};
