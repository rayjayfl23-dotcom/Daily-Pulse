import superjson from "superjson";
import type { OutputType } from "./scores_GET.schema";
import { fetchScores } from "../helpers/fetchScores";

export async function handle(request: Request) {
  const key = (process.env as Record<string, string | undefined>).THESPORTSDB_API_KEY?.trim();
  // TheSportsDB's shared free key is for development only: the preview may use it, the published app never does.
  const isPreview = new URL(request.url).hostname.endsWith(".sandbox.floot.app");
  const apiKey = key || (isPreview ? "123" : null);
  if (!apiKey) {
    const output: OutputType = { configured: false, games: [], updatedAt: new Date().toISOString() };
    return new Response(superjson.stringify(output), {
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300, s-maxage=300" },
    });
  }
  try {
    const games = await fetchScores(apiKey, !!key);
    const output: OutputType = { configured: true, games, updatedAt: new Date().toISOString() };
    return new Response(superjson.stringify(output), {
      headers: {
        "Content-Type": "application/json",
        // One fetch a minute for everyone, whatever the number of readers.
        "Cache-Control": "public, max-age=30, s-maxage=60, stale-while-revalidate=60",
      },
    });
  } catch (error) {
    console.error("Scores failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Scores are unavailable right now." }), { status: 502 });
  }
}