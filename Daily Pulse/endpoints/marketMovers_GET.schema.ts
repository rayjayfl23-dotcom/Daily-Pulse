import { z } from "zod";
import superjson from "superjson";

export const schema = z.object({});

export type InputType = z.infer<typeof schema>;

export type MoverSource = { title: string; publisher: string; url: string };

export type Mover = {
  symbol: string;
  name: string;
  price: number;
  changePercent: number;
  marketCap: number | null;
  /** One AI sentence on what drove the move, from today's coverage; null when no story explains it. */
  reason: string | null;
  source: MoverSource | null;
};

export type MarketFactor = {
  text: string;
  direction: "up" | "down" | "mixed";
  source: MoverSource | null;
};

export type OutputType = {
  gainers: Mover[];
  losers: Mover[];
  /** What moved the overall market today (AI, from the news). */
  factors: MarketFactor[];
  marketOpen: boolean;
  quotesAsOf: string | null;
  generatedAt: string;
};

export const getMarketMovers = async (init?: RequestInit): Promise<OutputType> => {
  const result = await fetch(`/_api/marketMovers`, {
    method: "GET",
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!result.ok) {
    const errorObject = superjson.parse<{ error: string; code?: string }>(await result.text());
    throw Object.assign(new Error(errorObject.error), { code: errorObject.code });
  }
  return superjson.parse<OutputType>(await result.text());
};