import superjson from "superjson";
import type { OutputType } from "./marketMovers_GET.schema";
import { fetchMarketMovers } from "../helpers/fetchMarketMovers";

export async function handle(_request: Request) {
  try {
    const { output, aiOk, creditsUsed } = await fetchMarketMovers();
    console.log(`Movers: ${output.gainers.length + output.losers.length} stocks, ai=${aiOk}, ${creditsUsed} Floot credits`);
    // One answer for everyone. While the market is open it refreshes every 30 minutes, after the close every 3 hours;
    // if the AI step failed, the CDN only keeps the bare movers for 5 minutes so the explanations come back soon.
    const cacheControl = !aiOk
      ? "public, max-age=120, s-maxage=300, stale-while-revalidate=300"
      : output.marketOpen
        ? "public, max-age=600, s-maxage=1800, stale-while-revalidate=900"
        : "public, max-age=1800, s-maxage=10800, stale-while-revalidate=3600";
    return new Response(superjson.stringify(output satisfies OutputType), {
      headers: { "Content-Type": "application/json", "Cache-Control": cacheControl },
    });
  } catch (error) {
    console.error("Movers endpoint failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Today's stock movers are unavailable right now." }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}
