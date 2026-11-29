import superjson from "superjson";
import type { OutputType } from "./markets_GET.schema";
import { fetchMarketData } from "../helpers/fetchMarketData";

export async function handle(_request: Request) {
  try {
    const data = await fetchMarketData();
    if (data.indices.length === 0 && !data.fed && data.housing.length === 0) {
      return new Response(superjson.stringify({ error: "Market data is unavailable right now. Try again in a minute." }), {
        status: 502,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(superjson.stringify(data satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // The same numbers for everyone: the CDN keeps them 5 minutes while the market is open, 30 when it's closed.
        "Cache-Control": data.marketOpen
          ? "public, max-age=60, s-maxage=300, stale-while-revalidate=300"
          : "public, max-age=300, s-maxage=1800, stale-while-revalidate=1800",
      },
    });
  } catch (error) {
    console.error("Markets endpoint failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Market data is unavailable right now." }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
