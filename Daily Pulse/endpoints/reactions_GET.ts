import superjson from "superjson";
import { schema, OutputType } from "./reactions_GET.schema";
import { reactionCounts } from "../helpers/reactionCounts";

export async function handle(request: Request) {
  let keys: string[];
  try {
    const raw = new URL(request.url).searchParams.get("keys") ?? "";
    keys = schema.parse({ keys: [...new Set(raw.split(",").filter(Boolean))] }).keys;
  } catch {
    return new Response(superjson.stringify({ error: "Invalid story keys." }), { status: 400 });
  }

  try {
    const counts = await reactionCounts(keys);
    return new Response(superjson.stringify({ counts } satisfies OutputType), {
      headers: {
        "Content-Type": "application/json",
        // Counts are the same for everyone; a short CDN cache keeps database load flat.
        "Cache-Control": "public, max-age=15, s-maxage=30",
      },
    });
  } catch (error) {
    console.error("Reactions failed", error instanceof Error ? error.message : error);
    return new Response(superjson.stringify({ error: "Reactions are unavailable right now." }), { status: 502 });
  }
}